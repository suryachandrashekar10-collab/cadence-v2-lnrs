import { TopBar } from "@/components/top-bar";
import { QueueTable } from "@/components/queue-table";
import { getQueueRows, getConnectorStatuses } from "@/domain/queries";

export default async function InterventionQueuePage() {
  const [rows, connectorStatuses] = await Promise.all([getQueueRows(), getConnectorStatuses()]);
  const critical = rows.filter((r) => r.score.band === "Critical").length;
  const watch = rows.filter((r) => r.score.band === "Watch" || r.score.band === "Elevated").length;

  return (
    <>
      <TopBar breadcrumb={{ section: "Delivery", title: "Intervention Queue" }} connectorStatuses={connectorStatuses} />
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs text-text-muted max-w-2xl leading-relaxed">
            Every open engagement scored from named, inspectable facts — dependency age, timesheet approval,
            sold-scope burn, stage duration, start-date drift, margin, and capacity conflicts. Click any score or
            fact to see the exact source records behind it.
          </p>
          <div className="flex items-center gap-3 shrink-0 ml-6">
            {critical > 0 && (
              <span className="text-xs font-medium text-crit">
                {critical} critical
              </span>
            )}
            {watch > 0 && <span className="text-xs font-medium text-warn-text">{watch} need attention</span>}
          </div>
        </div>
        <QueueTable rows={rows} />
      </div>
    </>
  );
}
