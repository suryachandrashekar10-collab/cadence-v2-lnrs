import { SourceAdapter, SyncContext, SyncResult } from "../types";
import { sfJson } from "../salesforce-client";

// Reads real Salesforce Opportunities (created by scripts/provision-salesforce.ts)
// and writes them into the same SalesforceOpportunity table
// SalesforceFixtureAdapter writes. Matches an engagement by parsing the
// `engagementKey` line out of the Opportunity's Description — see
// provision-salesforce.ts for why that isn't a proper custom field.

interface SoqlOpportunity {
  Id: string;
  Name: string;
  StageName: string;
  Amount: number | null;
  CloseDate: string;
  Description: string | null;
  LastModifiedDate: string;
}

function parseMetadata(description: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!description) return out;
  for (const line of description.split("\n")) {
    const m = line.match(/^(\w+):\s*(.+)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

function mapStage(sfStage: string): "CLOSED_WON" | "CONTRACTING" | "IMPLEMENTATION" {
  if (sfStage === "Closed Won") return "CLOSED_WON";
  if (sfStage === "Closed Lost") return "CONTRACTING"; // shouldn't occur in this dataset
  return "IMPLEMENTATION";
}

export class SalesforceLiveAdapter implements SourceAdapter {
  sourceName = "Salesforce";

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const engagements = await ctx.prisma.engagement.findMany();
    let count = 0;
    const errors: string[] = [];

    // Description is a long-text field — Salesforce doesn't allow filtering on
    // it in SOQL ("field 'Description' can not be filtered in a query call"),
    // so pull everything and filter in JS instead.
    const soql = encodeURIComponent(
      "SELECT Id, Name, StageName, Amount, CloseDate, Description, LastModifiedDate FROM Opportunity LIMIT 200"
    );
    const { records } = await sfJson<{ records: SoqlOpportunity[] }>(`/services/data/v60.0/query/?q=${soql}`);

    const byEngagementKey = new Map<string, SoqlOpportunity>();
    for (const record of records) {
      if (!record.Description?.startsWith("Cadence metadata")) continue;
      const meta = parseMetadata(record.Description);
      if (meta.engagementKey) byEngagementKey.set(meta.engagementKey, record);
    }

    for (const engagement of engagements) {
      const record = byEngagementKey.get(engagement.jiraProjectKey);
      if (!record) {
        errors.push(`${engagement.jiraProjectKey}: no matching Opportunity found`);
        continue;
      }

      const meta = parseMetadata(record.Description);
      try {
        await ctx.prisma.salesforceOpportunity.create({
          data: {
            opportunityId: record.Id,
            engagementId: engagement.id,
            accountName: engagement.clientName,
            stageName: mapStage(record.StageName),
            expectedStartDate: new Date(meta.expectedStartDate ?? record.CloseDate),
            expectedStartDateOriginal: new Date(meta.expectedStartDateOriginal ?? meta.expectedStartDate ?? record.CloseDate),
            soldValueGbp: record.Amount ?? 0,
            soldDays: Number(meta.soldDays ?? 0),
            lastModifiedDate: new Date(record.LastModifiedDate),
          },
        });
        count += 1;
      } catch (e) {
        errors.push(`${engagement.jiraProjectKey}: ${(e as Error).message}`);
      }
    }

    return {
      sourceName: this.sourceName,
      status: errors.length === 0 ? "CONNECTED" : "DEGRADED",
      recordCounts: { opportunities: count },
      errorMessage: errors.length > 0 ? errors.join("; ") : undefined,
    };
  }
}
