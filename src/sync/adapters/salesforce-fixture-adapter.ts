import { SourceAdapter, SyncContext, SyncResult } from "../types";

// One Salesforce Opportunity per engagement, shaped like the real Sales Cloud
// object model (Opportunity.StageName, ExpectedRevenue-style fields). A future
// SalesforceLiveAdapter implements the same interface against real SOQL.

let idCounter = 1000;
function nextOpportunityId(): string {
  idCounter += 1;
  return `0065g00001${idCounter.toString(36).toUpperCase().padStart(6, "0")}AAN`;
}

export class SalesforceFixtureAdapter implements SourceAdapter {
  sourceName = "Salesforce";

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const engagements = await ctx.prisma.engagement.findMany();
    const messByKey = ctx.meta?.messByEngagementKey ?? {};
    const soldDaysByKey = ctx.meta?.soldDaysByEngagementKey ?? {};
    let count = 0;

    for (const engagement of engagements) {
      const mess = messByKey[engagement.jiraProjectKey] ?? {};

      const stageName = engagement.status === "CLOSED" ? "CLOSED_WON" : engagement.status === "MOBILISATION" ? "CLOSED_WON" : "IMPLEMENTATION";

      // Base sold value from the day-rate reasoning: soldDays * an approximate
      // blended day rate. Held loosely — this is a CRM figure, not a re-derivation
      // of the ledger, so it's allowed to differ slightly from the rate-card total.
      const soldDays = soldDaysByKey[engagement.jiraProjectKey] ?? 40;
      const soldValueGbp = soldDays * 1650;

      const expectedStart = engagement.stageEnteredDate;
      let expectedStartOriginal = expectedStart;
      let lastModified = engagement.stageEnteredDate;

      if (mess.startDateDriftDays) {
        expectedStartOriginal = new Date(expectedStart.getTime() - mess.startDateDriftDays * 24 * 60 * 60 * 1000);
        lastModified = ctx.asOf;
      }

      await ctx.prisma.salesforceOpportunity.create({
        data: {
          opportunityId: nextOpportunityId(),
          engagementId: engagement.id,
          accountName: engagement.clientName,
          stageName,
          expectedStartDate: expectedStart,
          expectedStartDateOriginal: expectedStartOriginal,
          soldValueGbp,
          soldDays,
          lastModifiedDate: lastModified,
        },
      });
      count += 1;
    }

    return { sourceName: this.sourceName, status: "SIMULATED", recordCounts: { opportunities: count } };
  }
}
