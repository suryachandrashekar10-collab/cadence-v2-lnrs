export function StatTile({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "neutral" | "crit" | "warn" | "ok" | "accent";
}) {
  const toneColor: Record<string, string> = {
    neutral: "var(--text)",
    crit: "var(--crit)",
    warn: "var(--warn-text)",
    ok: "var(--ok)",
    accent: "var(--accent)",
  };
  return (
    <div className="flex-1 min-w-[140px] rounded-md border border-border bg-surface px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-text-faint font-medium">{label}</div>
      <div className="font-mono tabular text-[22px] leading-tight mt-1" style={{ color: toneColor[tone] }}>
        {value}
      </div>
      {sub && <div className="text-[11px] text-text-faint mt-0.5">{sub}</div>}
    </div>
  );
}
