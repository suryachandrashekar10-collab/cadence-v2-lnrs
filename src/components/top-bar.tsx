import { ConnectorStatus } from "@prisma/client";

const STATUS_ORDER: ConnectorStatus[] = ["ERROR", "DEGRADED", "SIMULATED", "CONNECTED"];

function worstStatus(statuses: ConnectorStatus[]): ConnectorStatus {
  for (const s of STATUS_ORDER) {
    if (statuses.includes(s)) return s;
  }
  return "SIMULATED";
}

const STATUS_META: Record<ConnectorStatus, { label: string; dot: string }> = {
  CONNECTED: { label: "Live", dot: "var(--ok)" },
  SIMULATED: { label: "Mixed — some simulated", dot: "var(--warn)" },
  DEGRADED: { label: "Degraded", dot: "var(--warn)" },
  ERROR: { label: "Sync error", dot: "var(--crit)" },
};

export function TopBar({
  breadcrumb,
  connectorStatuses,
}: {
  breadcrumb: { section: string; title: string };
  connectorStatuses: ConnectorStatus[];
}) {
  const worst = worstStatus(connectorStatuses);
  const meta = STATUS_META[worst];

  return (
    <header className="h-14 shrink-0 flex items-center justify-between border-b border-border bg-surface px-6">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs text-text-faint uppercase tracking-wide">{breadcrumb.section}</span>
        <span className="text-text-faint">/</span>
        <h1 className="text-sm font-semibold text-text truncate">{breadcrumb.title}</h1>
      </div>

      <div className="hidden lg:block flex-1 max-w-md mx-8">
        <div className="flex items-center gap-2 rounded-md border border-border bg-surface-sunken px-3 py-1.5 text-xs text-text-faint">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0">
            <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M11 11L14.5 14.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          Search engagements, issues, opportunities
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-text-muted">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
          {meta.label}
        </div>
        <div className="h-7 w-7 rounded-full bg-accent text-white text-[11px] font-semibold flex items-center justify-center">
          SC
        </div>
      </div>
    </header>
  );
}
