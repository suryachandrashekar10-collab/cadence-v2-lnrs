import "dotenv/config";
import { DeliveryStage, EngagementStatus } from "@prisma/client";
import { jiraJson, pace } from "@/sync/jira-client";
import { DELIVERY_STAGE_ORDER } from "@/domain/constants";
import { ENGAGEMENTS, EngagementSeed } from "./seed/roster";

// One-time provisioning: creates real Jira projects and issues on the live
// site, matching the same engagements/stages/mess-scenarios the fixture
// adapter models. Real Jira controls `created`/`updated` server-side — these
// issues get today's real timestamps, which is honest (that's genuinely when
// they were created). The narrative "how many days has this been open" facts
// live in Cadence's own DependencyRegisterItem/Engagement tables, not in raw
// Jira timestamps, so this doesn't undermine the scoring engine.
//
// Every issue's true owner (Jira account) is the site's single real user —
// Jira Cloud won't let you assign issues to people who don't have accounts on
// the site. The *logical* consultant is carried as a `consultant-<key>` label
// instead, which JiraLiveAdapter reads back to resolve the real Consultant.

const STAGE_TASK_TEMPLATES: Record<DeliveryStage, string[]> = {
  SCOPE_AND_PLAN: ["Confirm sold scope and journey design sign-off", "Identify integration points with customer systems"],
  CONFIGURE_JOURNEY: ["Configure Decision Matrix for primary journey", "Select App Store connectors for third-party data services"],
  INTEGRATE: ["Complete API integration to customer core backend", "Validate third-party data services respond in sandbox"],
  UAT: ["Execute UAT test pack", "Triage UAT defects and prepare evidence pack"],
  TRAIN_AND_GO_LIVE: ["Deliver remote client training session", "Complete production cutover"],
  ADOPT_AND_OPTIMISE: ["Calibrate pass/review/reject thresholds", "Handover to support and confirm referral volumes in band"],
};

interface JiraTransition {
  id: string;
  name: string;
}

interface CreatedIssue {
  key: string;
  targetStatus: "Backlog" | "Selected for Development" | "In Progress" | "Done";
  spentHours: number;
  labels: string[];
}

async function createProject(eng: EngagementSeed, leadAccountId: string): Promise<void> {
  await jiraJson("/rest/api/3/project", {
    method: "POST",
    body: JSON.stringify({
      key: eng.key,
      name: eng.clientName,
      projectTypeKey: "software",
      projectTemplateKey: "com.pyxis.greenhopper.jira:gh-simplified-kanban-classic",
      leadAccountId,
    }),
  });
}

async function createIssue(
  projectKey: string,
  summary: string,
  labels: string[],
  estimateHours: number
): Promise<string> {
  const body: Record<string, unknown> = {
    fields: {
      project: { key: projectKey },
      summary,
      issuetype: { name: "Task" },
      labels,
    },
  };
  if (estimateHours > 0) {
    (body.fields as Record<string, unknown>).timetracking = { originalEstimate: `${estimateHours}h`, remainingEstimate: `${estimateHours}h` };
  }
  const created = await jiraJson<{ key: string }>("/rest/api/3/issue", { method: "POST", body: JSON.stringify(body) });
  return created.key;
}

async function transitionTo(issueKey: string, targetName: CreatedIssue["targetStatus"]): Promise<void> {
  if (targetName === "Backlog") return; // default initial status, nothing to do
  const { transitions } = await jiraJson<{ transitions: JiraTransition[] }>(`/rest/api/3/issue/${issueKey}/transitions`);
  const target = transitions.find((t) => t.name === targetName);
  if (!target) return;
  await jiraJson(`/rest/api/3/issue/${issueKey}/transitions`, {
    method: "POST",
    body: JSON.stringify({ transition: { id: target.id } }),
  });
}

async function logWork(issueKey: string, hours: number): Promise<void> {
  if (hours <= 0) return;
  await jiraJson(`/rest/api/3/issue/${issueKey}/worklog`, {
    method: "POST",
    body: JSON.stringify({ timeSpentSeconds: Math.round(hours * 3600), started: new Date().toISOString().replace("Z", "+0000") }),
  });
}

async function linkBlocks(fromKey: string, toKey: string): Promise<void> {
  await jiraJson("/rest/api/3/issueLink", {
    method: "POST",
    body: JSON.stringify({
      type: { name: "Blocks" },
      inwardIssue: { key: toKey },
      outwardIssue: { key: fromKey },
    }),
  });
}

async function provisionEngagement(eng: EngagementSeed, primaryConsultantKey: string): Promise<void> {
  const currentIndex = DELIVERY_STAGE_ORDER.indexOf(eng.currentStage);
  const isClosed = eng.status === EngagementStatus.CLOSED;
  const reachedStages = isClosed ? DELIVERY_STAGE_ORDER : DELIVERY_STAGE_ORDER.slice(0, currentIndex + 1);

  const created: CreatedIssue[] = [];

  for (const stage of reachedStages) {
    const isCurrentStage = !isClosed && stage === eng.currentStage;
    const templates = STAGE_TASK_TEMPLATES[stage];

    for (let idx = 0; idx < templates.length; idx++) {
      const isDone = isClosed || !isCurrentStage;
      const estimateHours = 4 + idx * 2;
      const spentHours = isDone ? estimateHours : idx === 0 ? Math.round(estimateHours * 0.6) : 0;
      const labels = [
        stage.toLowerCase().replace(/_/g, "-"),
        `consultant-${idx === 0 ? primaryConsultantKey : eng.owningConsultantKey}`,
        idx === 0 ? "billable-delivery" : "internal-coordination",
      ];

      const key = await createIssue(eng.key, templates[idx], labels, estimateHours);
      await pace();
      const targetStatus: CreatedIssue["targetStatus"] = isDone ? "Done" : idx === 0 ? "In Progress" : "Backlog";
      await transitionTo(key, targetStatus);
      await pace();
      await logWork(key, spentHours);
      await pace();

      created.push({ key, targetStatus, spentHours, labels });
    }
  }

  let thirdPartyDepKey: string | null = null;
  if (eng.mess.thirdPartyDepAgeDays !== undefined) {
    thirdPartyDepKey = await createIssue(
      eng.key,
      "Confirm data-sharing agreement with third-party data supplier",
      [`consultant-${primaryConsultantKey}`, "internal-coordination", "mess-third-party-dep"],
      4
    );
    await pace();
  }

  if (eng.mess.customerDepAgeDays !== undefined) {
    await createIssue(
      eng.key,
      "Customer sign-off required on configuration thresholds",
      [`consultant-${eng.owningConsultantKey}`, "internal-coordination", "mess-customer-dep"],
      1
    );
    await pace();
  }

  if (eng.mess.overSoldScopeNoCR) {
    const key = await createIssue(
      eng.key,
      "Rework Decision Matrix following customer scope expansion request",
      [`consultant-${primaryConsultantKey}`, "billable-delivery", "mess-over-scope"],
      8
    );
    await pace();
    await transitionTo(key, "In Progress");
    await pace();
    await logWork(key, 22); // deliberately far beyond sold scope
    await pace();
  }

  if (eng.mess.unapprovedTimeAgeDays !== undefined) {
    const key = await createIssue(
      eng.key,
      "Configure and validate agreed decisioning strategy",
      [`consultant-${primaryConsultantKey}`, "billable-delivery", "mess-unapproved-time"],
      6
    );
    await pace();
    await transitionTo(key, "In Progress");
    await pace();
    await logWork(key, 4);
    await pace();
  }

  if (thirdPartyDepKey) {
    const blocked = created.find((c) => c.targetStatus !== "Done");
    if (blocked) {
      await linkBlocks(thirdPartyDepKey, blocked.key);
      await pace();
    }
  }
}

// Deterministic pick, matching the fixture adapter's own logic, so the same
// "primary delivery consultant" story shows up whether the data is live or simulated.
const DELIVERY_KEYS = ["rory", "fatima", "callum", "daniel", "elena"];
function pickPrimaryConsultant(engagementKey: string): string {
  return DELIVERY_KEYS[engagementKey.charCodeAt(0) % DELIVERY_KEYS.length];
}

async function main() {
  const me = await jiraJson<{ accountId: string; displayName: string }>("/rest/api/3/myself");
  console.log("Provisioning as", me.displayName, me.accountId);

  for (const eng of ENGAGEMENTS) {
    console.log(`\n=== ${eng.key} — ${eng.clientName} ===`);
    try {
      await createProject(eng, me.accountId);
      await pace(400);
      await provisionEngagement(eng, pickPrimaryConsultant(eng.key));
      console.log(`  done`);
    } catch (e) {
      console.error(`  FAILED:`, (e as Error).message);
    }
  }

  console.log("\nAll engagements provisioned.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
