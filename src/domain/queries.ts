import { prisma } from "@/lib/prisma";
import { AS_OF_DATE } from "./constants";
import { scoreEngagement, buildScoringContext, EngagementScore, ENGAGEMENT_SCORING_INCLUDE } from "./scoring";

export interface QueueRow {
  engagementId: string;
  jiraProjectKey: string;
  clientName: string;
  journeyTier: string;
  currentStage: string;
  status: string;
  pmName: string;
  daysToGoLive: number;
  forecastGmPct: number | null;
  soldValueGbp: number | null;
  score: EngagementScore;
}

export interface QueueSummary {
  openCount: number;
  criticalCount: number;
  attentionCount: number; // Watch + Elevated
  healthyCount: number;
  valueAtRiskGbp: number; // sold value across Critical + Elevated engagements
}

export async function getQueueRows(): Promise<QueueRow[]> {
  // One query for every open engagement's full data, shared scoring context
  // built once — see scoring.ts for why this replaced a per-engagement
  // fetch-and-rescore loop that was taking 10-20s against the remote DB.
  const [engagements, context] = await Promise.all([
    prisma.engagement.findMany({ where: { status: { not: "CLOSED" } }, include: ENGAGEMENT_SCORING_INCLUDE }),
    buildScoringContext(prisma),
  ]);

  const rows = await Promise.all(
    engagements.map(async (e) => {
      const score = await scoreEngagement(prisma, e.id, AS_OF_DATE, context, e);
      return {
        engagementId: e.id,
        jiraProjectKey: e.jiraProjectKey,
        clientName: e.clientName,
        journeyTier: e.journeyTier,
        currentStage: e.currentStage,
        status: e.status,
        pmName: e.owningConsultant.displayName,
        daysToGoLive: Math.round((e.goLiveTarget.getTime() - AS_OF_DATE.getTime()) / 86400000),
        forecastGmPct: e.ledgerSnapshot?.forecastGmPct != null ? Number(e.ledgerSnapshot.forecastGmPct) : null,
        soldValueGbp: e.salesforceOpportunity?.soldValueGbp != null ? Number(e.salesforceOpportunity.soldValueGbp) : null,
        score,
      };
    })
  );

  return rows.sort((a, b) => b.score.score - a.score.score);
}

export function summarizeQueue(rows: QueueRow[]): QueueSummary {
  const criticalRows = rows.filter((r) => r.score.band === "Critical");
  const attentionRows = rows.filter((r) => r.score.band === "Watch" || r.score.band === "Elevated");
  return {
    openCount: rows.length,
    criticalCount: criticalRows.length,
    attentionCount: attentionRows.length,
    healthyCount: rows.filter((r) => r.score.band === "Healthy").length,
    valueAtRiskGbp: [...criticalRows, ...attentionRows].reduce((s, r) => s + (r.soldValueGbp ?? 0), 0),
  };
}

export async function getConnectorStatuses() {
  const states = await prisma.connectorState.findMany();
  return states.map((s) => s.status);
}

export async function getConnectorSummary() {
  const states = await prisma.connectorState.findMany();
  const live = states.filter((s) => s.status === "CONNECTED").length;
  return { live, total: states.length, statuses: states.map((s) => s.status) };
}
