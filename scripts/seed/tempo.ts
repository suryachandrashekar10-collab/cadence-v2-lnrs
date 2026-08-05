import { PrismaClient } from "@prisma/client";
import { AS_OF_DATE } from "@/domain/constants";
import { EngagementMess } from "@/domain/mess-types";

let worklogCounter = 900000;
function nextWorklogId(): number {
  worklogCounter += 1;
  return worklogCounter;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

// Tempo is simulated in every phase of the v2 plan — no live Tempo sync is
// ever planned, so unlike Jira/Salesforce this has no adapter/live counterpart.
//
// approvalStatusSince is deliberately NOT derived from the Jira issue's
// `updated` field. For live-synced issues, `updated` reflects whenever the
// provisioning script last touched them (i.e. "now"), which would make every
// unapproved-time fact evaporate the moment someone re-runs provisioning.
// The "how long has this been pending" narrative belongs to Cadence's own
// mess configuration, same as dependency raisedDate — not to a raw Jira
// timestamp that live data can't hold steady.
export async function seedTempoWorklogs(prisma: PrismaClient, messByKey: Record<string, EngagementMess>): Promise<number> {
  const issues = await prisma.jiraIssue.findMany({
    where: { timeSpentSeconds: { gt: 0 } },
    include: { engagement: { select: { jiraProjectKey: true } } },
  });
  let count = 0;

  for (const issue of issues) {
    const isUnapproved = issue.labels.includes("mess-unapproved-time");
    const mess = messByKey[issue.engagement.jiraProjectKey] ?? {};
    const approvalStatusSince = isUnapproved && mess.unapprovedTimeAgeDays !== undefined
      ? addDays(AS_OF_DATE, -mess.unapprovedTimeAgeDays)
      : addDays(issue.updated, -1);
    const startDate = addDays(issue.updated, -1);

    await prisma.tempoWorklog.create({
      data: {
        tempoWorklogId: nextWorklogId(),
        issueId: issue.id,
        authorId: issue.assigneeId ?? issue.reporterId,
        timeSpentSeconds: issue.timeSpentSeconds,
        billableSeconds: issue.billabilityCategory === "Billable delivery" ? issue.timeSpentSeconds : 0,
        startDate,
        description: `Work on ${issue.key}`,
        approvalStatus: isUnapproved ? "PENDING_APPROVAL" : "APPROVED",
        approvalStatusSince,
        workCategory: issue.billabilityCategory === "Billable delivery" ? "External" : "Internal",
        accountCode: `RN-UK-${issue.key}`,
      },
    });
    count += 1;
  }

  return count;
}
