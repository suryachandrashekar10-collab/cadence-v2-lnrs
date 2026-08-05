import "dotenv/config";
import { sfJson, pace } from "@/sync/salesforce-client";
import { AS_OF_DATE } from "@/domain/constants";
import { ENGAGEMENTS } from "./seed/roster";

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

interface Rec {
  Id: string;
  Name: string;
  Description: string | null;
}

async function main() {
  const soql = encodeURIComponent("SELECT Id, Name, Description FROM Opportunity LIMIT 200");
  const res = await sfJson<{ records: Rec[] }>("/services/data/v60.0/query/?q=" + soql);
  const oldStyle = res.records.filter((r) => r.Description?.startsWith("Cadence metadata —"));
  console.log("Found", oldStyle.length, "records with the old malformed description");

  for (const eng of ENGAGEMENTS) {
    const record = oldStyle.find((r) => r.Description?.includes(`engagementKey: ${eng.key}`));
    if (!record) {
      console.log(eng.key, "no matching old-style record found, skipping");
      continue;
    }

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

    await sfJson(`/services/data/v60.0/sobjects/Opportunity/${record.Id}`, {
      method: "PATCH",
      body: JSON.stringify({ Description: description }),
    });
    console.log(eng.key, "patched", record.Id);
    await pace();
  }
}

main().catch((e) => console.error("ERR", e.message));
