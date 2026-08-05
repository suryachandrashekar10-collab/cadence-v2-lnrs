import { prisma } from "@/lib/prisma";
import { TopBar } from "@/components/top-bar";

const SOURCE_META: Record<string, { description: string; citation: string }> = {
  Jira: {
    description: "Issue identity, status, priority, assignee, estimates, worklogs, changelog, and issue links — read live from the real REST v3 API.",
    citation: "R114096 explicitly names Jira and requires effort tracking, billable utilisation, forecasting and capacity management against it.",
  },
  Salesforce: {
    description: "Opportunity: account, sold value, sold days, expected start date — read live via OAuth 2.0 Client Credentials Flow.",
    citation: "Sales Cloud and Service Cloud confirmed across LNRS engineering and CRM postings; no source ties the UK PS team to a specific org.",
  },
  Tempo: {
    description: "Billable seconds distinct from logged seconds, and timesheet approval status.",
    citation: "Category fit is high — shortest conceptual distance from a confirmed Jira environment — but no LNRS usage evidence was found. Requires a paid marketplace trial for a live connection, so this stays simulated by design.",
  },
  CommercialLedger: {
    description: "Rate card (published LNRS G-Cloud day rates), sold days, logged/billed days, forecast margin, and variance.",
    citation: "No PSA vendor is evidenced at LNRS — this layer is deliberately vendor-neutral, never branded Kantata, Certinia, or Workday PSA.",
  },
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  CONNECTED: { label: "Connected", color: "var(--ok)" },
  SIMULATED: { label: "Simulated", color: "var(--warn-text)" },
  DEGRADED: { label: "Degraded", color: "var(--warn-text)" },
  ERROR: { label: "Error", color: "var(--crit)" },
};

export default async function ConnectorsPage() {
  const states = await prisma.connectorState.findMany({ orderBy: { sourceName: "asc" } });

  return (
    <>
      <TopBar breadcrumb={{ section: "Delivery", title: "Connectors" }} connectorStatuses={states.map((s) => s.status)} />
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <p className="text-xs text-text-muted max-w-2xl leading-relaxed mb-5">
          Every source is labeled by what&apos;s actually evidenced for the London Wall Fraud &amp; Identity
          Professional Services team — not by what would look most complete.
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          {states.map((s) => {
            const meta = SOURCE_META[s.sourceName];
            const status = STATUS_META[s.status];
            const counts = s.recordCounts as Record<string, number> | null;
            return (
              <div key={s.id} className="rounded-md border border-border bg-surface p-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-semibold text-text">{s.sourceName === "CommercialLedger" ? "Commercial ledger" : s.sourceName}</h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: status.color }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: status.color }} />
                    {status.label}
                  </span>
                </div>

                {counts && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 font-mono tabular text-[11px] text-text-muted">
                    {Object.entries(counts).map(([k, v]) => (
                      <span key={k}>
                        {v} {k}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs text-text mb-2">{meta?.description}</p>
                <p className="text-[11px] text-text-faint leading-relaxed">{meta?.citation}</p>

                {s.lastSuccessfulSyncAt && (
                  <div className="mt-3 pt-3 border-t border-border text-[10px] text-text-faint">
                    Last synced {new Date(s.lastSuccessfulSyncAt).toLocaleString("en-GB")}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-md border border-dashed border-border px-4 py-3 text-xs text-text-muted leading-relaxed">
          <span className="text-text font-medium">Why the commercial ledger has no named vendor: </span>
          the tooling research found no credible public evidence of a named PSA (Kantata, Certinia, Planview,
          Workday PSA, Tempo Planner) at London Wall — the layer between Salesforce and Jira that should hold rate
          cards, sold days, and utilisation targets is unidentified. That absence is the product opportunity here,
          not a guess filled in to look complete.
        </div>
      </div>
    </>
  );
}
