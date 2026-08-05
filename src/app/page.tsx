import { TopBar } from "@/components/top-bar";
import { QueueTable } from "@/components/queue-table";
import { StatTile } from "@/components/stat-tile";
import { getQueueRows, getConnectorStatuses, summarizeQueue } from "@/domain/queries";

// Cached for 60s — the underlying data only changes when the seed pipeline
// re-runs, so there's no reason to re-run the full scoring pass on every
// navigation. This is what actually fixes the "every click takes forever"
// problem for repeat visits, on top of the query-batching fix underneath it.
export const revalidate = 60;

export default async function InterventionQueuePage() {
  const rows = await getQueueRows();
  const connectorStatuses = await getConnectorStatuses();
  const summary = summarizeQueue(rows);

  return (
    <>
      <TopBar breadcrumb={{ section: "Delivery", title: "Intervention Queue" }} connectorStatuses={connectorStatuses} />
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="flex flex-wrap gap-3 mb-5">
          <StatTile label="Open engagements" value={String(summary.openCount)} sub={`${summary.healthyCount} healthy`} />
          <StatTile label="Critical" value={String(summary.criticalCount)} tone="crit" sub="score ≥ 70" />
          <StatTile label="Needs attention" value={String(summary.attentionCount)} tone="warn" sub="watch or elevated" />
          <StatTile
            label="Sold value at risk"
            value={summary.valueAtRiskGbp > 0 ? `£${(summary.valueAtRiskGbp / 1000).toFixed(0)}k` : "£0"}
            sub="across critical + attention"
            tone={summary.valueAtRiskGbp > 0 ? "crit" : "ok"}
          />
        </div>

        <div className="rounded-md border border-dashed border-border bg-surface-sunken/50 px-4 py-2.5 mb-4">
          <p className="text-xs text-text-muted leading-relaxed">
            <span className="text-text font-medium">How to read this: </span>
            each row is scored live from Jira, Salesforce, and internal facts — click a row to expand its component
            scores, click a{" "}
            <span className="inline-flex items-center gap-1 align-middle">
              <span className="rounded-[3px] bg-crit-soft text-crit px-1 py-px text-[10px] font-semibold uppercase">score</span>
            </span>{" "}
            or a <span className="font-mono text-accent">+points</span> value to see the exact source record it came
            from, and click the client name to open the full engagement.
          </p>
        </div>

        <QueueTable rows={rows} />
      </div>
    </>
  );
}
