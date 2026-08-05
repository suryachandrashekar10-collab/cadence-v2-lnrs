// Thin REST client for Salesforce, authenticated via OAuth 2.0 Client
// Credentials Flow against the "Cadence Sync" External Client App. Shared by
// the provisioning script (writes) and SalesforceLiveAdapter (reads).

let cachedToken: { accessToken: string; instanceUrl: string; expiresAt: number } | null = null;

async function getToken(): Promise<{ accessToken: string; instanceUrl: string }> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return { accessToken: cachedToken.accessToken, instanceUrl: cachedToken.instanceUrl };
  }

  const params = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: process.env.SALESFORCE_CONSUMER_KEY!,
    client_secret: process.env.SALESFORCE_CONSUMER_SECRET!,
  });

  const res = await fetch(`${process.env.SALESFORCE_LOGIN_URL}/services/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (!res.ok) throw new Error(`Salesforce auth failed: ${res.status} ${await res.text()}`);
  const body = await res.json();

  // Tokens are valid well beyond a single script run; cache for 20 minutes to
  // avoid re-authenticating on every call.
  cachedToken = { accessToken: body.access_token, instanceUrl: body.instance_url, expiresAt: Date.now() + 20 * 60 * 1000 };
  return { accessToken: cachedToken.accessToken, instanceUrl: cachedToken.instanceUrl };
}

export async function sfFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const { accessToken, instanceUrl } = await getToken();
  return fetch(`${instanceUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
}

export async function sfJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await sfFetch(path, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`Salesforce API ${init.method ?? "GET"} ${path} -> ${res.status}: ${text}`);
  if (text.length === 0) return undefined as T;
  return JSON.parse(text) as T;
}

export function pace(ms = 150): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
