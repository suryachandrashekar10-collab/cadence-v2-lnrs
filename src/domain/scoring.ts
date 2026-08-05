import { PrismaClient, CapacityAllocation, Consultant, Engagement, TempoWorklog, JiraIssue } from "@prisma/client";
import { stageGuidelineDays } from "./constants";

type CapacityRow = CapacityAllocation & { consultant: Consultant; engagement: Engagement | null };
type WorklogRow = TempoWorklog & { issue: JiraIssue };

// Batched once per request instead of re-queried per engagement/consultant —
// the naive per-consultant capacity lookup was N+1ing against a remote
// Postgres instance and turning the queue page into a 20-second load.
export interface ScoringContext {
  capacityByConsultant: Map<string, CapacityRow[]>;
  unapprovedByEngagement: Map<string, WorklogRow[]>;
}

export async function buildScoringContext(prisma: PrismaClient): Promise<ScoringContext> {
  const [allCapacity, allUnapproved] = await Promise.all([
    prisma.capacityAllocation.findMany({ include: { consultant: true, engagement: true } }),
    prisma.tempoWorklog.findMany({ where: { approvalStatus: "PENDING_APPROVAL" }, include: { issue: true } }),
  ]);

  const capacityByConsultant = new Map<string, CapacityRow[]>();
  for (const row of allCapacity) {
    const arr = capacityByConsultant.get(row.consultantId) ?? [];
    arr.push(row);
    capacityByConsultant.set(row.consultantId, arr);
  }

  const unapprovedByEngagement = new Map<string, WorklogRow[]>();
  for (const row of allUnapproved) {
    const arr = unapprovedByEngagement.get(row.issue.engagementId) ?? [];
    arr.push(row);
    unapprovedByEngagement.set(row.issue.engagementId, arr);
  }

  return { capacityByConsultant, unapprovedByEngagement };
}

// Deterministic component scoring per v2 PRD section 5:
// score = Σ (component weight × severity multiplier). No model sets this
// number — every point traces to a named rule and the source records that
// produced it, which is what the evidence drawer surfaces.

export type ScoreBand = "Healthy" | "Watch" | "Elevated" | "Critical";
export type FactSeverity = "info" | "watch" | "risk";

export interface ScoreFact {
  component: string;
  label: string;
  detail: string;
  points: number;
  severity: FactSeverity;
  evidence: EvidenceRef[];
}

export interface EvidenceRef {
  kind: "jira-issue" | "jira-dependency" | "tempo-worklog" | "salesforce-opportunity" | "ledger-snapshot" | "capacity-allocation";
  label: string;
  detail: string;
  externalUrl?: string;
}

export interface EngagementScore {
  engagementId: string;
  score: number;
  band: ScoreBand;
  facts: ScoreFact[];
}

function bandFor(score: number): ScoreBand {
  if (score >= 70) return "Critical";
  if (score >= 40) return "Elevated";
  if (score >= 10) return "Watch";
  return "Healthy";
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

function clampMultiplier(x: number, max = 2): number {
  return Math.max(1, Math.min(max, x));
}

function jiraUrl(key: string): string {
  return `${process.env.JIRA_SITE_URL}/browse/${key}`;
}

function salesforceUrl(opportunityId: string): string {
  return `${process.env.SALESFORCE_LOGIN_URL}/${opportunityId}`;
}

// Exported so callers that need the engagement anyway (the queue list, the
// detail API route) can do ONE query with this same include instead of
// fetching the engagement once for their own purposes and a second time
// inside scoring — that duplication was part of the original slow-page bug.
export const ENGAGEMENT_SCORING_INCLUDE = {
  owningConsultant: true,
  dependencyRegisterItems: true,
  jiraIssues: true,
  salesforceOpportunity: true,
  ledgerSnapshot: true,
  capacityAllocations: { include: { consultant: true } },
} as const;

type EngagementForScoring = Awaited<ReturnType<typeof loadOneEngagement>>;

async function loadOneEngagement(prisma: PrismaClient, engagementId: string) {
  return prisma.engagement.findUniqueOrThrow({
    where: { id: engagementId },
    include: ENGAGEMENT_SCORING_INCLUDE,
  });
}

export async function scoreEngagement(
  prisma: PrismaClient,
  engagementId: string,
  asOf: Date,
  ctx?: ScoringContext,
  preloaded?: EngagementForScoring
): Promise<EngagementScore> {
  const context = ctx ?? (await buildScoringContext(prisma));
  const engagement = preloaded ?? (await loadOneEngagement(prisma, engagementId));

  const facts: ScoreFact[] = [];

  // 1-3: dependency ageing, by owner
  const depConfig = [
    { owner: "THIRD_PARTY_DATA_SUPPLIER" as const, thresholdDays: 10, weight: 40, component: "Third-party supplier dependency ageing" },
    { owner: "CUSTOMER" as const, thresholdDays: 5, weight: 20, component: "Customer dependency ageing" },
    { owner: "LNRS_PROFESSIONAL_SERVICES" as const, thresholdDays: 5, weight: 15, component: "Internal dependency ageing" },
  ];
  for (const cfg of depConfig) {
    const items = engagement.dependencyRegisterItems.filter((d) => d.owner === cfg.owner && d.status !== "RESOLVED");
    for (const dep of items) {
      const ageDays = daysBetween(dep.raisedDate, asOf);
      if (ageDays <= cfg.thresholdDays) continue;
      const multiplier = clampMultiplier(1 + (ageDays - cfg.thresholdDays) / (cfg.thresholdDays * 2));
      facts.push({
        component: cfg.component,
        label: `${cfg.owner === "THIRD_PARTY_DATA_SUPPLIER" ? "Third-party supplier" : cfg.owner === "CUSTOMER" ? "Customer" : "Internal"} dependency open ${ageDays} days`,
        detail: `${dep.description} — owned by ${dep.ownerName}${dep.blockingIssueKey ? `, blocking ${dep.blockingIssueKey}` : ""}`,
        points: Math.round(cfg.weight * multiplier),
        severity: ageDays > cfg.thresholdDays * 2 ? "risk" : "watch",
        evidence: [
          {
            kind: "jira-dependency",
            label: dep.blockingIssueKey ?? dep.id,
            detail: `Raised ${dep.raisedDate.toISOString().slice(0, 10)}, status ${dep.status}`,
            externalUrl: dep.blockingIssueKey ? jiraUrl(dep.blockingIssueKey) : undefined,
          },
        ],
      });
    }
  }

  // 4: sold scope consumed with work still open
  const billableIssues = engagement.jiraIssues.filter((i) => i.billabilityCategory === "Billable delivery" && i.soldScopeSeconds !== null);
  const soldSeconds = billableIssues.reduce((s, i) => s + (i.soldScopeSeconds ?? 0), 0);
  const spentSeconds = billableIssues.reduce((s, i) => s + i.timeSpentSeconds, 0);
  const hasOpenBillableWork = billableIssues.some((i) => i.statusName !== "Done");
  if (soldSeconds > 0 && hasOpenBillableWork) {
    const burn = spentSeconds / soldSeconds;
    if (burn >= 0.9) {
      const multiplier = clampMultiplier(1 + Math.max(0, burn - 0.9) * 3);
      facts.push({
        component: "Sold scope consumed with work open",
        label: `Sold scope ${Math.round(burn * 100)}% consumed with billable work still open`,
        detail: `${(spentSeconds / 3600).toFixed(1)}h logged against ${(soldSeconds / 3600).toFixed(1)}h sold scope`,
        points: Math.round(15 * multiplier),
        severity: burn > 1.1 ? "risk" : "watch",
        evidence: billableIssues
          .filter((i) => i.statusName !== "Done")
          .map((i) => ({ kind: "jira-issue" as const, label: i.key, detail: `${i.summary} — ${i.statusName}`, externalUrl: jiraUrl(i.key) })),
      });
    }
  }

  // 5: stage duration exceeded
  const guideline = stageGuidelineDays(engagement.journeyTier, engagement.currentStage);
  const daysInStage = daysBetween(engagement.stageEnteredDate, asOf);
  if (engagement.status !== "CLOSED" && daysInStage > guideline) {
    const multiplier = clampMultiplier(1 + (daysInStage - guideline) / guideline);
    facts.push({
      component: "Stage duration exceeded",
      label: `${daysInStage} days in "${formatStage(engagement.currentStage)}" stage`,
      detail: `Exceeds the ${guideline}-day guideline for this stage at ${formatTier(engagement.journeyTier)} tier.`,
      points: Math.round(15 * multiplier),
      severity: daysInStage > guideline * 1.5 ? "risk" : "watch",
      evidence: [{ kind: "jira-issue", label: engagement.jiraProjectKey, detail: `Entered stage ${engagement.stageEnteredDate.toISOString().slice(0, 10)}`, externalUrl: jiraUrl(engagement.jiraProjectKey) }],
    });
  }

  // 6: unapproved billable time
  const worklogs = context.unapprovedByEngagement.get(engagementId) ?? [];
  const unapprovedOld = worklogs.filter((w) => daysBetween(w.approvalStatusSince, asOf) > 5);
  const unapprovedHours = unapprovedOld.reduce((s, w) => s + w.timeSpentSeconds, 0) / 3600;
  if (unapprovedHours > 4) {
    const oldestAge = Math.max(...unapprovedOld.map((w) => daysBetween(w.approvalStatusSince, asOf)));
    const multiplier = clampMultiplier(1 + (oldestAge - 5) / 10);
    facts.push({
      component: "Unapproved billable time",
      label: `${unapprovedHours.toFixed(1)}h pending timesheet approval, oldest ${oldestAge} days`,
      detail: `Not safe to invoice or count as delivered utilisation until approved.`,
      points: Math.round(15 * multiplier),
      severity: "watch",
      evidence: unapprovedOld.map((w) => ({ kind: "tempo-worklog" as const, label: `${w.issue.key} · worklog #${w.tempoWorklogId}`, detail: `${(w.timeSpentSeconds / 3600).toFixed(1)}h, pending since ${w.approvalStatusSince.toISOString().slice(0, 10)}`, externalUrl: jiraUrl(w.issue.key) })),
    });
  }

  // 7: start-date drift
  const opp = engagement.salesforceOpportunity;
  if (opp && opp.expectedStartDate.getTime() !== opp.expectedStartDateOriginal.getTime()) {
    const driftDays = Math.abs(daysBetween(opp.expectedStartDateOriginal, opp.expectedStartDate));
    facts.push({
      component: "Start-date drift",
      label: `CRM expected start moved ${driftDays} days, allocations unchanged`,
      detail: `Original ${opp.expectedStartDateOriginal.toISOString().slice(0, 10)} → now ${opp.expectedStartDate.toISOString().slice(0, 10)}.`,
      points: 20,
      severity: "watch",
      evidence: [{ kind: "salesforce-opportunity", label: opp.opportunityId, detail: `Last modified ${opp.lastModifiedDate.toISOString().slice(0, 10)}`, externalUrl: salesforceUrl(opp.opportunityId) }],
    });
  }

  // 8: forecast margin erosion
  const ledger = engagement.ledgerSnapshot;
  if (ledger?.forecastGmPct != null && Number(ledger.forecastGmPct) < 30) {
    const gm = Number(ledger.forecastGmPct);
    const multiplier = clampMultiplier(1 + (30 - gm) / 20);
    facts.push({
      component: "Forecast margin erosion",
      label: `Forecast gross margin ${gm.toFixed(0)}%, below the 30% threshold`,
      detail: `Variance reason: ${ledger.varianceReasonCode}.`,
      points: Math.round(25 * multiplier),
      severity: gm < 20 ? "risk" : "watch",
      evidence: [{ kind: "ledger-snapshot", label: `Snapshot ${ledger.asOf.toISOString().slice(0, 10)}`, detail: `Logged ${ledger.loggedDaysToDate}d, billed ${ledger.billedDaysToDate}d` }],
    });
  }

  // 9: capacity conflict — any assigned consultant over-allocated in a future week
  const consultantIds = new Set(engagement.capacityAllocations.map((c) => c.consultantId));
  for (const consultantId of consultantIds) {
    const allWeeks = context.capacityByConsultant.get(consultantId) ?? [];
    const byWeek = new Map<string, typeof allWeeks>();
    for (const row of allWeeks) {
      const key = row.weekStartDate.toISOString();
      byWeek.set(key, [...(byWeek.get(key) ?? []), row]);
    }
    for (const [week, rows] of byWeek) {
      const planned = rows.reduce((s, r) => s + r.plannedSeconds, 0);
      const available = rows[0].availableSeconds;
      if (planned > available && rows.some((r) => r.engagementId === engagementId)) {
        const pct = Math.round((planned / available) * 100);
        facts.push({
          component: "Capacity conflict",
          label: `${rows[0].consultant.displayName} planned at ${pct}% capacity week of ${week.slice(0, 10)}`,
          detail: `Allocated across ${new Set(rows.map((r) => r.engagement?.jiraProjectKey ?? "internal")).size} engagements simultaneously.`,
          points: 20,
          severity: pct > 130 ? "risk" : "watch",
          evidence: rows.map((r) => ({
            kind: "capacity-allocation" as const,
            label: r.engagement?.jiraProjectKey ?? "Internal",
            detail: `${(r.plannedSeconds / 3600).toFixed(1)}h planned`,
            externalUrl: r.engagement ? jiraUrl(r.engagement.jiraProjectKey) : undefined,
          })),
        });
      }
    }
  }

  const score = Math.min(100, facts.reduce((s, f) => s + f.points, 0));
  return { engagementId, score, band: bandFor(score), facts: facts.sort((a, b) => b.points - a.points) };
}

export async function scoreAllEngagements(prisma: PrismaClient, asOf: Date): Promise<EngagementScore[]> {
  // One query for every open engagement's full scoring data, not one query
  // per engagement — the previous version issued 15+ sequential round trips
  // to a remote Postgres instance and turned this page into a 10-20s load.
  const [engagements, context] = await Promise.all([
    prisma.engagement.findMany({ where: { status: { not: "CLOSED" } }, include: ENGAGEMENT_SCORING_INCLUDE }),
    buildScoringContext(prisma),
  ]);
  const scores = await Promise.all(engagements.map((e) => scoreEngagement(prisma, e.id, asOf, context, e)));
  return scores.sort((a, b) => b.score - a.score);
}

export function formatStage(stage: string): string {
  return stage
    .toLowerCase()
    .split("_")
    .map((w) => (w === "and" ? "&" : w === "uat" ? "UAT" : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

export function formatTier(tier: string): string {
  return tier
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}
