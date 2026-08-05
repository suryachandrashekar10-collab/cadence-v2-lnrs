import { JiraStatusCategory } from "@prisma/client";
import { SourceAdapter, SyncContext, SyncResult } from "../types";
import { jiraJson } from "../jira-client";
import { CONSULTANTS } from "../../../scripts/seed/roster";

// Reads real Jira Cloud data for every engagement's project and writes it
// into the same tables JiraFixtureAdapter writes — this is the "LIVE,
// read-only" half of the sync model from v2 PRD section 2. Provisioning the
// initial projects/issues (scripts/provision-jira.ts) is a one-time setup
// step outside this adapter; in normal operation Cadence only ever reads.

interface JiraApiIssue {
  key: string;
  fields: {
    summary: string;
    status: { id: string; name: string; statusCategory: { key: string } };
    issuetype: { name: string };
    priority: { name: string } | null;
    labels: string[];
    created: string;
    updated: string;
    duedate: string | null;
    timetracking?: {
      originalEstimateSeconds?: number;
      remainingEstimateSeconds?: number;
      timeSpentSeconds?: number;
    };
    issuelinks: {
      type: { name: string };
      inwardIssue?: { key: string };
      outwardIssue?: { key: string };
    }[];
  };
  changelog?: {
    histories: {
      author: { accountId: string };
      created: string;
      items: { field: string; from: string | null; fromString: string | null; to: string; toString: string }[];
    }[];
  };
}

function mapStatusCategory(key: string): JiraStatusCategory {
  if (key === "done") return "DONE";
  if (key === "new") return "NEW";
  return "INDETERMINATE";
}

function consultantKeyFromLabels(labels: string[]): string | null {
  const label = labels.find((l) => l.startsWith("consultant-"));
  return label ? label.replace("consultant-", "") : null;
}

export class JiraLiveAdapter implements SourceAdapter {
  sourceName = "Jira";

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const engagements = await ctx.prisma.engagement.findMany();

    // Resolve roster key -> Consultant.id once, by displayName (the live data
    // only ever carries the fictional roster key via labels, never a real
    // Jira account per consultant — see provision-jira.ts for why).
    const consultantIdByKey: Record<string, string> = {};
    for (const c of CONSULTANTS) {
      const row = await ctx.prisma.consultant.findFirst({ where: { displayName: c.displayName } });
      if (row) consultantIdByKey[c.key] = row.id;
    }

    let issueCount = 0;
    let linkCount = 0;
    let changelogCount = 0;
    const errors: string[] = [];

    for (const engagement of engagements) {
      try {
        const jql = encodeURIComponent(`project = ${engagement.jiraProjectKey} ORDER BY created ASC`);
        const fields = "summary,status,issuetype,priority,labels,created,updated,duedate,timetracking,issuelinks";
        const { issues } = await jiraJson<{ issues: JiraApiIssue[] }>(
          `/rest/api/3/search/jql?jql=${jql}&fields=${fields}&expand=changelog&maxResults=100`
        );

        const keyToRowId: Record<string, string> = {};

        for (const apiIssue of issues) {
          const consultantKey = consultantKeyFromLabels(apiIssue.fields.labels);
          const assigneeId = consultantKey ? consultantIdByKey[consultantKey] ?? null : null;
          const billabilityCategory = apiIssue.fields.labels.includes("billable-delivery")
            ? "Billable delivery"
            : apiIssue.fields.labels.includes("internal-coordination")
            ? "Internal coordination"
            : "Non-billable / write-off";

          const originalEstimateSeconds = apiIssue.fields.timetracking?.originalEstimateSeconds ?? 0;

          const row = await ctx.prisma.jiraIssue.create({
            data: {
              key: apiIssue.key,
              engagementId: engagement.id,
              summary: apiIssue.fields.summary,
              statusId: apiIssue.fields.status.id,
              statusName: apiIssue.fields.status.name,
              statusCategory: mapStatusCategory(apiIssue.fields.status.statusCategory.key),
              issueType: apiIssue.fields.issuetype.name,
              priority: apiIssue.fields.priority?.name ?? "Medium",
              assigneeId,
              reporterId: engagement.owningConsultantId,
              labels: apiIssue.fields.labels,
              created: new Date(apiIssue.fields.created),
              updated: new Date(apiIssue.fields.updated),
              dueDate: apiIssue.fields.duedate ? new Date(apiIssue.fields.duedate) : null,
              originalEstimateSeconds,
              remainingEstimateSeconds: apiIssue.fields.timetracking?.remainingEstimateSeconds ?? 0,
              timeSpentSeconds: apiIssue.fields.timetracking?.timeSpentSeconds ?? 0,
              billabilityCategory,
              soldScopeSeconds: billabilityCategory === "Billable delivery" ? originalEstimateSeconds : null,
            },
          });
          keyToRowId[apiIssue.key] = row.id;
          issueCount += 1;

          for (const history of apiIssue.changelog?.histories ?? []) {
            for (const item of history.items) {
              if (item.field !== "status") continue;
              await ctx.prisma.jiraChangelogEntry.create({
                data: {
                  issueId: row.id,
                  authorId: engagement.owningConsultantId,
                  field: item.field,
                  fromValue: item.from,
                  fromString: item.fromString,
                  toValue: item.to,
                  toString: item.toString,
                  created: new Date(history.created),
                },
              });
              changelogCount += 1;
            }
          }
        }

        // Second pass: links, now that every issue in this project has a row id.
        for (const apiIssue of issues) {
          for (const link of apiIssue.fields.issuelinks) {
            if (link.type.name !== "Blocks" || !link.outwardIssue) continue;
            const fromId = keyToRowId[apiIssue.key];
            const toId = keyToRowId[link.outwardIssue.key];
            if (!fromId || !toId) continue;
            await ctx.prisma.jiraIssueLink.create({ data: { fromIssueId: fromId, toIssueId: toId, linkType: "Blocks" } });
            linkCount += 1;
          }
        }
      } catch (e) {
        errors.push(`${engagement.jiraProjectKey}: ${(e as Error).message}`);
      }
    }

    return {
      sourceName: this.sourceName,
      status: errors.length === 0 ? "CONNECTED" : "DEGRADED",
      recordCounts: { issues: issueCount, issueLinks: linkCount, changelogEntries: changelogCount },
      errorMessage: errors.length > 0 ? errors.join("; ") : undefined,
    };
  }
}
