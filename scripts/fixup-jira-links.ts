import "dotenv/config";
import { jiraJson } from "@/sync/jira-client";

// Patches the two Blocks links that failed during provisioning because
// jiraJson mis-parsed issueLink's empty 201 body as an error (fixed in
// src/sync/jira-client.ts — this script just fills the gap for the two
// engagements that had already run before the fix landed).

interface SearchResult {
  issues: { key: string; fields: { labels: string[]; status: { name: string } } }[];
}

async function linkFor(projectKey: string): Promise<void> {
  const jql = encodeURIComponent(`project = ${projectKey} ORDER BY created ASC`);
  const { issues } = await jiraJson<SearchResult>(`/rest/api/3/search/jql?jql=${jql}&fields=labels,status&maxResults=100`);

  const blocker = issues.find((i) => i.fields.labels.includes("mess-third-party-dep"));
  const blocked = issues.find((i) => i.fields.status.name !== "Done" && !i.fields.labels.includes("mess-third-party-dep"));

  if (!blocker || !blocked) {
    console.log(projectKey, "missing blocker or blocked issue", { blocker: blocker?.key, blocked: blocked?.key });
    return;
  }

  await jiraJson("/rest/api/3/issueLink", {
    method: "POST",
    body: JSON.stringify({
      type: { name: "Blocks" },
      outwardIssue: { key: blocker.key },
      inwardIssue: { key: blocked.key },
    }),
  });
  console.log(projectKey, "linked", blocker.key, "blocks", blocked.key);
}

async function main() {
  await linkFor("MER");
  await linkFor("PEL");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
