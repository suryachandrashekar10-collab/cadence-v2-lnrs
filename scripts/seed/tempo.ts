import { PrismaClient } from "@prisma/client";
import { AS_OF_DATE } from "@/domain/constants";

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
export async function seedTempoWorklogs(prisma: PrismaClient): Promise<number> {
  const issues = await prisma.jiraIssue.findMany({ where: { timeSpentSeconds: { gt: 0 } } });
  let count = 0;

  for (const issue of issues) {
    const isUnapproved = issue.labels.includes("mess-unapproved-time");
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
        approvalStatusSince: isUnapproved ? issue.updated : startDate,
        workCategory: issue.billabilityCategory === "Billable delivery" ? "External" : "Internal",
        accountCode: `RN-UK-${issue.key}`,
      },
    });
    count += 1;
  }

  return count;
}
