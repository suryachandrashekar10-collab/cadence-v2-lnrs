import { PrismaClient } from "@prisma/client";
import { AS_OF_DATE } from "@/domain/constants";
import { EngagementMess } from "@/domain/mess-types";

const WORKING_DAY_SECONDS = 7.5 * 3600;

// A first-pass ledger snapshot, enough to prove the vendor-neutral commercial
// layer exists end to end. The full forecast-at-completion / margin formulas
// from v2 PRD section 6.4 are Phase 4 scope — this just needs real, traceable
// numbers, not the final financial engine.
export async function seedLedgerSnapshots(
  prisma: PrismaClient,
  engagementIdByKey: Record<string, string>,
  messByKey: Record<string, EngagementMess>
): Promise<number> {
  let count = 0;

  for (const [key, engagementId] of Object.entries(engagementIdByKey)) {
    const issues = await prisma.jiraIssue.findMany({ where: { engagementId } });
    const billableIssues = issues.filter((i) => i.billabilityCategory === "Billable delivery");
    const loggedSeconds = billableIssues.reduce((sum, i) => sum + i.timeSpentSeconds, 0);

    const worklogs = await prisma.tempoWorklog.findMany({
      where: { issue: { engagementId } },
    });
    const approvedSeconds = worklogs.filter((w) => w.approvalStatus === "APPROVED").reduce((s, w) => s + w.billableSeconds, 0);

    const mess = messByKey[key] ?? {};
    let varianceReasonCode: string = "None";
    if (mess.overSoldScopeNoCR) varianceReasonCode = "Scope change";
    else if (mess.thirdPartyDepAgeDays !== undefined) varianceReasonCode = "Delay";
    else if (mess.rateCardVersionChangeMidEngagement) varianceReasonCode = "Discount applied";

    let forecastGmPct = 42;
    if (mess.overSoldScopeNoCR) forecastGmPct = 19;
    else if (mess.thirdPartyDepAgeDays !== undefined) forecastGmPct = 26;
    else if (mess.unapprovedTimeAgeDays !== undefined) forecastGmPct = 33;

    await prisma.ledgerSnapshot.create({
      data: {
        engagementId,
        loggedDaysToDate: round2(loggedSeconds / WORKING_DAY_SECONDS),
        approvedDaysToDate: round2(approvedSeconds / WORKING_DAY_SECONDS),
        billedDaysToDate: round2(approvedSeconds / WORKING_DAY_SECONDS),
        writeOffDays: 0,
        forecastGmPct,
        varianceReasonCode,
        asOf: AS_OF_DATE,
      },
    });
    count += 1;
  }

  return count;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
