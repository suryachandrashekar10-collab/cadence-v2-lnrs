import { DeliveryStage, JiraStatusCategory, Engagement, Consultant } from "@prisma/client";
import { SourceAdapter, SyncContext, SyncResult } from "../types";
import { DELIVERY_STAGE_ORDER } from "@/domain/constants";
import { EngagementMess } from "@/domain/mess-types";

// Generates Jira issues, issue links, and changelog history shaped exactly like
// the real Jira Cloud REST v3 model (see v2 PRD section 2, "Jira schema
// fidelity"). A future JiraLiveAdapter implements the same SourceAdapter
// interface against the real API and writes into these same tables — this
// adapter is the only place that knows the data is fixture-generated.

const STAGE_TASK_TEMPLATES: Record<DeliveryStage, string[]> = {
  SCOPE_AND_PLAN: ["Confirm sold scope and journey design sign-off", "Identify integration points with customer systems"],
  CONFIGURE_JOURNEY: ["Configure Decision Matrix for primary journey", "Select App Store connectors for third-party data services"],
  INTEGRATE: ["Complete API integration to customer core backend", "Validate third-party data services respond in sandbox"],
  UAT: ["Execute UAT test pack", "Triage UAT defects and prepare evidence pack"],
  TRAIN_AND_GO_LIVE: ["Deliver remote client training session", "Complete production cutover"],
  ADOPT_AND_OPTIMISE: ["Calibrate pass/review/reject thresholds", "Handover to support and confirm referral volumes in band"],
};

let issueCounter = 100;
function nextIssueNumber(): number {
  issueCounter += 1;
  return issueCounter;
}

function daysAgo(asOf: Date, n: number): Date {
  return new Date(asOf.getTime() - n * 24 * 60 * 60 * 1000);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

interface GeneratedIssue {
  key: string;
  summary: string;
  statusId: string;
  statusName: string;
  statusCategory: JiraStatusCategory;
  issueType: string;
  priority: string;
  assigneeId: string | null;
  reporterId: string;
  labels: string[];
  created: Date;
  updated: Date;
  dueDate: Date | null;
  originalEstimateSeconds: number;
  remainingEstimateSeconds: number;
  timeSpentSeconds: number;
  billabilityCategory: string;
  soldScopeSeconds: number | null;
  changelog: {
    authorId: string;
    field: string;
    fromValue: string | null;
    fromString: string | null;
    toValue: string;
    toString: string;
    created: Date;
  }[];
}

export class JiraFixtureAdapter implements SourceAdapter {
  sourceName = "Jira";

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const engagements = await ctx.prisma.engagement.findMany();
    const consultants = await ctx.prisma.consultant.findMany();
    const messByKey = ctx.meta?.messByEngagementKey ?? {};

    let issueCount = 0;
    let linkCount = 0;
    let changelogCount = 0;

    for (const engagement of engagements) {
      const mess = messByKey[engagement.jiraProjectKey] ?? {};
      const issues = buildIssuesForEngagement(engagement, consultants, ctx.asOf, mess);

      for (const issue of issues) {
        const created = await ctx.prisma.jiraIssue.create({
          data: {
            key: issue.key,
            engagementId: engagement.id,
            summary: issue.summary,
            statusId: issue.statusId,
            statusName: issue.statusName,
            statusCategory: issue.statusCategory,
            issueType: issue.issueType,
            priority: issue.priority,
            assigneeId: issue.assigneeId,
            reporterId: issue.reporterId,
            labels: issue.labels,
            created: issue.created,
            updated: issue.updated,
            dueDate: issue.dueDate,
            originalEstimateSeconds: issue.originalEstimateSeconds,
            remainingEstimateSeconds: issue.remainingEstimateSeconds,
            timeSpentSeconds: issue.timeSpentSeconds,
            billabilityCategory: issue.billabilityCategory,
            soldScopeSeconds: issue.soldScopeSeconds,
          },
        });
        issueCount += 1;

        for (const entry of issue.changelog) {
          await ctx.prisma.jiraChangelogEntry.create({
            data: {
              issueId: created.id,
              authorId: entry.authorId,
              field: entry.field,
              fromValue: entry.fromValue,
              fromString: entry.fromString,
              toValue: entry.toValue,
              toString: entry.toString,
              created: entry.created,
            },
          });
          changelogCount += 1;
        }
      }

      // "Blocks" link from the third-party-dependency mess issue to the first
      // open issue in the current stage, so the dependency register has a real
      // blockingIssueKey to point at.
      if (mess.thirdPartyDepAgeDays !== undefined) {
        const blocker = issues.find((i) => i.labels.includes("mess-third-party-dep"));
        const blocked = issues.find((i) => i.statusName !== "Done" && !i.labels.includes("mess-third-party-dep"));
        if (blocker && blocked) {
          const fromRow = await ctx.prisma.jiraIssue.findUnique({ where: { key: blocker.key } });
          const toRow = await ctx.prisma.jiraIssue.findUnique({ where: { key: blocked.key } });
          if (fromRow && toRow) {
            await ctx.prisma.jiraIssueLink.create({ data: { fromIssueId: fromRow.id, toIssueId: toRow.id, linkType: "Blocks" } });
            linkCount += 1;
          }
        }
      }
    }

    return {
      sourceName: this.sourceName,
      status: "SIMULATED",
      recordCounts: { issues: issueCount, issueLinks: linkCount, changelogEntries: changelogCount },
    };
  }
}

function buildIssuesForEngagement(
  engagement: Engagement,
  consultants: Consultant[],
  asOf: Date,
  mess: EngagementMess
): GeneratedIssue[] {
  const pm = consultants.find((c) => c.id === engagement.owningConsultantId)!;
  const delivery = consultants.filter((c) => c.role === "PS_CONSULTANT" || c.role === "SOLUTION_ARCHITECT");
  const primaryDelivery = pick(delivery, engagement.jiraProjectKey.charCodeAt(0));

  const currentIndex = DELIVERY_STAGE_ORDER.indexOf(engagement.currentStage);
  const isClosed = engagement.status === "CLOSED";
  const reachedStages = isClosed ? DELIVERY_STAGE_ORDER : DELIVERY_STAGE_ORDER.slice(0, currentIndex + 1);

  const issues: GeneratedIssue[] = [];

  for (const stage of reachedStages) {
    const isCurrentStage = !isClosed && stage === engagement.currentStage;
    const templates = STAGE_TASK_TEMPLATES[stage];

    templates.forEach((summary, idx) => {
      const key = `${engagement.jiraProjectKey}-${nextIssueNumber()}`;
      const isDone = isClosed || !isCurrentStage;

      const createdDate = new Date(
        engagement.stageEnteredDate.getTime() - (templates.length - idx) * 24 * 60 * 60 * 1000
      );

      const estimateHours = 4 + idx * 2;
      const spentHours = isDone ? estimateHours : Math.round(estimateHours * 0.6);

      issues.push({
        key,
        summary,
        statusId: isDone ? "10002" : idx === 0 ? "3" : "10000",
        statusName: isDone ? "Done" : idx === 0 ? "In Progress" : "To Do",
        statusCategory: isDone ? "DONE" : idx === 0 ? "INDETERMINATE" : "NEW",
        issueType: "Task",
        priority: idx === 0 ? "High" : "Medium",
        assigneeId: idx === 0 ? primaryDelivery.id : pm.id,
        reporterId: pm.id,
        labels: [stage.toLowerCase().replace(/_/g, "-")],
        created: createdDate,
        updated: isDone ? createdDate : asOf,
        dueDate: null,
        originalEstimateSeconds: estimateHours * 3600,
        remainingEstimateSeconds: isDone ? 0 : Math.max(0, (estimateHours - spentHours) * 3600),
        timeSpentSeconds: spentHours * 3600,
        billabilityCategory: idx === 0 ? "Billable delivery" : "Internal coordination",
        soldScopeSeconds: idx === 0 ? estimateHours * 3600 : null,
        changelog: [
          {
            authorId: pm.id,
            field: "status",
            fromValue: null,
            fromString: null,
            toValue: "10000",
            toString: "To Do",
            created: createdDate,
          },
          ...(isDone
            ? [
                {
                  authorId: primaryDelivery.id,
                  field: "status",
                  fromValue: "10000",
                  fromString: "To Do",
                  toValue: "10002",
                  toString: "Done",
                  created: new Date(createdDate.getTime() + 3 * 24 * 60 * 60 * 1000),
                },
              ]
            : idx === 0
            ? [
                {
                  authorId: primaryDelivery.id,
                  field: "status",
                  fromValue: "10000",
                  fromString: "To Do",
                  toValue: "3",
                  toString: "In Progress",
                  created: new Date(createdDate.getTime() + 2 * 24 * 60 * 60 * 1000),
                },
              ]
            : []),
        ],
      });
    });
  }

  // Deliberate-mess issues, tagged with a distinctive label so later seed steps
  // (dependency register, tempo worklogs) can look them back up by label.
  if (mess.thirdPartyDepAgeDays !== undefined) {
    const raised = daysAgo(asOf, mess.thirdPartyDepAgeDays);
    issues.push({
      key: `${engagement.jiraProjectKey}-${nextIssueNumber()}`,
      summary: "Confirm data-sharing agreement with third-party data supplier",
      statusId: "10021",
      statusName: "Blocked",
      statusCategory: "INDETERMINATE",
      issueType: "Task",
      priority: "High",
      assigneeId: primaryDelivery.id,
      reporterId: pm.id,
      labels: ["mess-third-party-dep"],
      created: raised,
      updated: raised,
      dueDate: null,
      originalEstimateSeconds: 4 * 3600,
      remainingEstimateSeconds: 4 * 3600,
      timeSpentSeconds: 0,
      billabilityCategory: "Internal coordination",
      soldScopeSeconds: null,
      changelog: [{ authorId: pm.id, field: "status", fromValue: null, fromString: null, toValue: "10021", toString: "Blocked", created: raised }],
    });
  }

  if (mess.customerDepAgeDays !== undefined) {
    const raised = daysAgo(asOf, mess.customerDepAgeDays);
    issues.push({
      key: `${engagement.jiraProjectKey}-${nextIssueNumber()}`,
      summary: "Customer sign-off required on configuration thresholds",
      statusId: "10000",
      statusName: "To Do",
      statusCategory: "NEW",
      issueType: "Task",
      priority: "Medium",
      assigneeId: pm.id,
      reporterId: pm.id,
      labels: ["mess-customer-dep"],
      created: raised,
      updated: raised,
      dueDate: null,
      originalEstimateSeconds: 3600,
      remainingEstimateSeconds: 3600,
      timeSpentSeconds: 0,
      billabilityCategory: "Internal coordination",
      soldScopeSeconds: null,
      changelog: [{ authorId: pm.id, field: "status", fromValue: null, fromString: null, toValue: "10000", toString: "To Do", created: raised }],
    });
  }

  if (mess.overSoldScopeNoCR) {
    const raised = daysAgo(asOf, 20);
    issues.push({
      key: `${engagement.jiraProjectKey}-${nextIssueNumber()}`,
      summary: "Rework Decision Matrix following customer scope expansion request",
      statusId: "3",
      statusName: "In Progress",
      statusCategory: "INDETERMINATE",
      issueType: "Task",
      priority: "High",
      assigneeId: primaryDelivery.id,
      reporterId: pm.id,
      labels: ["mess-over-scope"],
      created: raised,
      updated: asOf,
      dueDate: null,
      originalEstimateSeconds: 8 * 3600,
      remainingEstimateSeconds: 6 * 3600,
      timeSpentSeconds: 22 * 3600, // deliberately far beyond sold scope
      billabilityCategory: "Billable delivery",
      soldScopeSeconds: 8 * 3600,
      changelog: [
        { authorId: pm.id, field: "status", fromValue: null, fromString: null, toValue: "10000", toString: "To Do", created: raised },
        {
          authorId: primaryDelivery.id,
          field: "status",
          fromValue: "10000",
          fromString: "To Do",
          toValue: "3",
          toString: "In Progress",
          created: new Date(raised.getTime() + 2 * 24 * 60 * 60 * 1000),
        },
      ],
    });
  }

  if (mess.unapprovedTimeAgeDays !== undefined) {
    // A dedicated issue to carry the unapproved Tempo worklog against.
    const raised = daysAgo(asOf, mess.unapprovedTimeAgeDays + 2);
    issues.push({
      key: `${engagement.jiraProjectKey}-${nextIssueNumber()}`,
      summary: "Configure and validate agreed decisioning strategy",
      statusId: "3",
      statusName: "In Progress",
      statusCategory: "INDETERMINATE",
      issueType: "Task",
      priority: "Medium",
      assigneeId: primaryDelivery.id,
      reporterId: pm.id,
      labels: ["mess-unapproved-time"],
      created: raised,
      updated: daysAgo(asOf, mess.unapprovedTimeAgeDays),
      dueDate: null,
      originalEstimateSeconds: 6 * 3600,
      remainingEstimateSeconds: 2 * 3600,
      timeSpentSeconds: 4 * 3600,
      billabilityCategory: "Billable delivery",
      soldScopeSeconds: 6 * 3600,
      changelog: [
        { authorId: pm.id, field: "status", fromValue: null, fromString: null, toValue: "10000", toString: "To Do", created: raised },
        {
          authorId: primaryDelivery.id,
          field: "status",
          fromValue: "10000",
          fromString: "To Do",
          toValue: "3",
          toString: "In Progress",
          created: new Date(raised.getTime() + 1 * 24 * 60 * 60 * 1000),
        },
      ],
    });
  }

  return issues;
}
