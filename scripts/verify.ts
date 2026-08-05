import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("=== Row counts ===");
  const [consultants, engagements, issues, links, changelog, worklogs, opportunities, deps, capacity, ledger, audit, connectors] =
    await Promise.all([
      prisma.consultant.count(),
      prisma.engagement.count(),
      prisma.jiraIssue.count(),
      prisma.jiraIssueLink.count(),
      prisma.jiraChangelogEntry.count(),
      prisma.tempoWorklog.count(),
      prisma.salesforceOpportunity.count(),
      prisma.dependencyRegisterItem.count(),
      prisma.capacityAllocation.count(),
      prisma.ledgerSnapshot.count(),
      prisma.auditLogEntry.count(),
      prisma.connectorState.count(),
    ]);
  console.log({ consultants, engagements, issues, links, changelog, worklogs, opportunities, deps, capacity, ledger, audit, connectors });

  console.log("\n=== Connector states ===");
  const states = await prisma.connectorState.findMany();
  console.log(states.map((s) => ({ source: s.sourceName, status: s.status, counts: s.recordCounts })));

  console.log("\n=== Mess 1: third-party dep aging (Meridian, Pelican) — real Jira keys now ===");
  const thirdPartyDeps = await prisma.dependencyRegisterItem.findMany({
    where: { owner: "THIRD_PARTY_DATA_SUPPLIER" },
    include: { engagement: { select: { jiraProjectKey: true, clientName: true } } },
  });
  for (const d of thirdPartyDeps) {
    console.log(`  ${d.engagement.jiraProjectKey}: raised ${d.raisedDate.toISOString().slice(0, 10)}, status ${d.status}, blocking ${d.blockingIssueKey}`);
  }

  console.log("\n=== Mess 2: SF start-date drift (Vantage) — from real Opportunity ===");
  const van = await prisma.salesforceOpportunity.findFirst({ where: { engagement: { jiraProjectKey: "VAN" } } });
  console.log({
    opportunityId: van?.opportunityId,
    expectedStartDate: van?.expectedStartDate,
    expectedStartDateOriginal: van?.expectedStartDateOriginal,
    driftDays: van ? Math.round((van.expectedStartDate.getTime() - van.expectedStartDateOriginal.getTime()) / 86400000) : null,
  });

  console.log("\n=== Mess 3: unapproved time > 1 week (Meridian, Marrow, Skyline) ===");
  const unapproved = await prisma.tempoWorklog.findMany({
    where: { approvalStatus: "PENDING_APPROVAL" },
    include: { issue: { include: { engagement: { select: { jiraProjectKey: true } } } } },
  });
  for (const w of unapproved) {
    console.log(`  ${w.issue.engagement.jiraProjectKey} / ${w.issue.key} (real key): ${(w.timeSpentSeconds / 3600).toFixed(1)}h pending`);
  }

  console.log("\n=== Mess 4: over sold scope, no CR (Cascade) — real Jira issue ===");
  const overScopeIssue = await prisma.jiraIssue.findFirst({ where: { labels: { has: "mess-over-scope" } } });
  console.log({ key: overScopeIssue?.key, timeSpentHours: overScopeIssue ? overScopeIssue.timeSpentSeconds / 3600 : null });

  console.log("\n=== Mess 5: double-allocated consultant in October (Rory, VAN+CAS) ===");
  const rory = await prisma.consultant.findFirst({ where: { displayName: "Rory Williams" } });
  const octAllocations = await prisma.capacityAllocation.findMany({
    where: { consultantId: rory?.id, weekStartDate: new Date(Date.UTC(2026, 9, 5)) },
    include: { engagement: { select: { jiraProjectKey: true } } },
  });
  const totalPlanned = octAllocations.reduce((s, a) => s + a.plannedSeconds, 0);
  console.log(octAllocations.map((a) => ({ engagement: a.engagement?.jiraProjectKey, plannedHours: a.plannedSeconds / 3600 })));
  console.log(`  total planned ${totalPlanned / 3600}h`);

  console.log("\n=== Mess 6: stalled UAT (Meridian) ===");
  const mer = await prisma.engagement.findFirst({ where: { jiraProjectKey: "MER" } });
  const stalledDays = mer ? Math.round((Date.now() - mer.stageEnteredDate.getTime()) / 86400000) : null;
  console.log({ stage: mer?.currentStage, daysInStage: stalledDays });

  console.log("\n=== Mess 7: rate-card version change mid-engagement ===");
  const psRates = await prisma.rateCardVersion.findMany({ where: { roleCode: "PS_CONSULTANT" }, orderBy: { effectiveFrom: "asc" } });
  console.log(psRates.map((r) => ({ billRateGbp: r.billRateGbp.toString(), effectiveFrom: r.effectiveFrom.toISOString().slice(0, 10), effectiveTo: r.effectiveTo?.toISOString().slice(0, 10) ?? null })));

  console.log("\n=== Sample real Jira issue keys (should look like MER-1, MER-2, not MER-101) ===");
  const sampleIssues = await prisma.jiraIssue.findMany({ where: { engagement: { jiraProjectKey: "MER" } }, select: { key: true, statusName: true, labels: true }, take: 15 });
  console.log(sampleIssues);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
