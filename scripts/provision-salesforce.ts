import "dotenv/config";
import { sfJson, pace } from "@/sync/salesforce-client";
import { AS_OF_DATE } from "@/domain/constants";
import { ENGAGEMENTS } from "./seed/roster";

// One-time provisioning: creates real Salesforce Accounts and Opportunities.
// Standard fields carry what Salesforce actually models (Name, StageName,
// CloseDate, Amount). Sold days and start-date drift aren't standard
// Opportunity fields and creating custom fields needs the Metadata/Tooling
// API — out of scope for a one-off script — so they're encoded as structured
// text in Description, which SalesforceLiveAdapter parses back out. This is
// a pragmatic choice, not a hidden one: it's flagged here and in the adapter.

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function createAccount(name: string): Promise<string> {
  const res = await sfJson<{ id: string }>("/services/data/v60.0/sobjects/Account/", {
    method: "POST",
    body: JSON.stringify({ Name: name }),
  });
  return res.id;
}

async function createOpportunity(params: {
  accountId: string;
  name: string;
  closeDate: Date;
  amount: number;
  description: string;
}): Promise<string> {
  const res = await sfJson<{ id: string }>("/services/data/v60.0/sobjects/Opportunity/", {
    method: "POST",
    body: JSON.stringify({
      Name: params.name,
      AccountId: params.accountId,
      StageName: "Closed Won",
      CloseDate: isoDate(params.closeDate),
      Amount: params.amount,
      Description: params.description,
    }),
  });
  return res.id;
}

async function main() {
  for (const eng of ENGAGEMENTS) {
    const soldValueGbp = eng.soldDays * 1650;
    const closeDate = addDays(AS_OF_DATE, -Math.round(eng.soldDays * 1.5));

    const expectedStartDate = addDays(AS_OF_DATE, -eng.stageEnteredDaysAgo);
    const expectedStartDateOriginal = eng.mess.startDateDriftDays
      ? addDays(expectedStartDate, -eng.mess.startDateDriftDays)
      : expectedStartDate;

    const description = [
      `Cadence metadata`,
      `engagementKey: ${eng.key}`,
      `soldDays: ${eng.soldDays}`,
      `expectedStartDate: ${isoDate(expectedStartDate)}`,
      `expectedStartDateOriginal: ${isoDate(expectedStartDateOriginal)}`,
    ].join("\n");

    try {
      const accountId = await createAccount(eng.clientName);
      await pace();
      const oppId = await createOpportunity({
        accountId,
        name: `${eng.clientName} — ${eng.journeyTier} Journey`,
        closeDate,
        amount: soldValueGbp,
        description,
      });
      await pace();
      console.log(eng.key, "created", accountId, oppId);
    } catch (e) {
      console.error(eng.key, "FAILED:", (e as Error).message);
    }
  }
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
