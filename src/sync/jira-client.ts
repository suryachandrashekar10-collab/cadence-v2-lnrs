// Thin fetch wrapper for the real Jira Cloud REST v3 API — shared by the
// provisioning script (writes) and the future JiraLiveAdapter (reads).
// Honours 429/Retry-After per v2 PRD section 2's sync-model requirements.

const SITE_URL = process.env.JIRA_SITE_URL!;
const EMAIL = process.env.JIRA_EMAIL!;
const TOKEN = process.env.JIRA_API_TOKEN!;

function authHeader(): string {
  return "Basic " + Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64");
}

export async function jiraFetch(path: string, init: RequestInit = {}, attempt = 1): Promise<Response> {
  const res = await fetch(`${SITE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: authHeader(),
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });

  if (res.status === 429 && attempt <= 5) {
    const retryAfter = Number(res.headers.get("Retry-After") ?? "2");
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
    return jiraFetch(path, init, attempt + 1);
  }

  return res;
}

export async function jiraJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await jiraFetch(path, init);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira API ${init.method ?? "GET"} ${path} -> ${res.status}: ${body}`);
  }
  // Several Jira endpoints (issueLink create among them) return 201 with an
  // empty body rather than 204 — check the actual text, not just status code.
  const text = await res.text();
  if (text.length === 0) return undefined as T;
  return JSON.parse(text) as T;
}

// A small, fixed pause between writes — polite pacing rather than racing
// Jira's rate limiter and relying entirely on 429 backoff.
export function pace(ms = 150): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
