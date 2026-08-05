import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { AS_OF_DATE } from "@/domain/constants";
import { seedConsultants, seedUtilizationTargets, seedRateCard, seedJourneySetupFees } from "./reference-data";
import { seedEngagements } from "./engagements";
import { JiraLiveAdapter } from "@/sync/adapters/jira-live-adapter";
import { SalesforceLiveAdapter } from "@/sync/adapters/salesforce-live-adapter";
import { writeConnectorState } from "@/sync/types";
import { seedTempoWorklogs } from "./tempo";
import { seedDependencyRegister } from "./dependencies";
import { seedCapacityAllocations } from "./capacity";
import { seedLedgerSnapshots } from "./ledger";
import { seedIllustrativeAuditLog } from "./audit";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

// Deletion order respects foreign keys — children before parents.
async function wipe() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.rawEnvelope.deleteMany();
  await prisma.syncCursor.deleteMany();
  await prisma.connectorState.deleteMany();
  await prisma.changeRequest.deleteMany();
  await prisma.ledgerSnapshot.deleteMany();
  await prisma.capacityAllocation.deleteMany();
  await prisma.dependencyRegisterItem.deleteMany();
  await prisma.tempoWorklog.deleteMany();
  await prisma.jiraCustomFieldValue.deleteMany();
  await prisma.jiraCustomFieldDefinition.deleteMany();
  await prisma.jiraIssueLink.deleteMany();
  await prisma.jiraChangelogEntry.deleteMany();
  await prisma.jiraIssue.deleteMany();
  await prisma.salesforceOpportunity.deleteMany();
  await prisma.engagement.deleteMany();
  await prisma.rateCardVersion.deleteMany();
  await prisma.journeySetupFee.deleteMany();
  await prisma.utilizationTarget.deleteMany();
  await prisma.consultant.deleteMany();
}

async function main() {
  console.log("Wiping existing data...");
  await wipe();

  console.log("Seeding reference data...");
  const consultantIdByKey = await seedConsultants(prisma);
  await seedUtilizationTargets(prisma);
  await seedRateCard(prisma);
  await seedJourneySetupFees(prisma);

  console.log("Seeding engagements...");
  const { idByKey: engagementIdByKey, messByKey, soldDaysByKey } = await seedEngagements(prisma, consultantIdByKey);

  console.log("Running Jira LIVE sync (real Jira Cloud site)...");
  const jiraAdapter = new JiraLiveAdapter();
  const jiraResult = await jiraAdapter.sync({
    prisma,
    asOf: AS_OF_DATE,
    meta: { messByEngagementKey: messByKey, soldDaysByEngagementKey: soldDaysByKey },
  });
  await writeConnectorState(prisma, jiraResult);
  console.log("  ", jiraResult);

  console.log("Running Salesforce LIVE sync (real Salesforce org)...");
  const sfAdapter = new SalesforceLiveAdapter();
  const sfResult = await sfAdapter.sync({
    prisma,
    asOf: AS_OF_DATE,
    meta: { messByEngagementKey: messByKey, soldDaysByEngagementKey: soldDaysByKey },
  });
  await writeConnectorState(prisma, sfResult);
  console.log("  ", sfResult);

  console.log("Seeding Tempo worklogs (always simulated)...");
  const tempoCount = await seedTempoWorklogs(prisma, messByKey);
  await writeConnectorState(prisma, {
    sourceName: "Tempo",
    status: "SIMULATED",
    recordCounts: { worklogs: tempoCount },
  });
  console.log("  worklogs:", tempoCount);

  console.log("Seeding dependency register...");
  const depCount = await seedDependencyRegister(prisma, engagementIdByKey, messByKey);
  console.log("  dependencies:", depCount);

  console.log("Seeding capacity allocations (16-week forward window)...");
  const capCount = await seedCapacityAllocations(prisma, consultantIdByKey, engagementIdByKey);
  console.log("  allocations:", capCount);

  console.log("Seeding commercial ledger snapshots...");
  const ledgerCount = await seedLedgerSnapshots(prisma, engagementIdByKey, messByKey);
  await writeConnectorState(prisma, {
    sourceName: "CommercialLedger",
    status: "SIMULATED",
    recordCounts: { snapshots: ledgerCount },
  });
  console.log("  snapshots:", ledgerCount);

  console.log("Seeding illustrative audit log entries...");
  const auditCount = await seedIllustrativeAuditLog(prisma, engagementIdByKey, consultantIdByKey);
  console.log("  audit entries:", auditCount);

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
