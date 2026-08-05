import { ScoreBand } from "@/domain/scoring";

const BAND_TOKENS: Record<ScoreBand, { fg: string; bg: string }> = {
  Healthy: { fg: "var(--ok)", bg: "var(--ok-soft)" },
  Watch: { fg: "var(--warn-text)", bg: "var(--warn-soft)" },
  Elevated: { fg: "var(--warn-text)", bg: "var(--warn-soft)" },
  Critical: { fg: "var(--crit)", bg: "var(--crit-soft)" },
};

export function BandLozenge({ band }: { band: ScoreBand }) {
  const t = BAND_TOKENS[band];
  return (
    <span
      className="inline-flex items-center rounded-[3px] px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
      style={{ color: t.fg, backgroundColor: t.bg }}
    >
      {band}
    </span>
  );
}

export function Lozenge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" | "ok" | "warn" | "crit" }) {
  const tones: Record<string, { fg: string; bg: string }> = {
    neutral: { fg: "var(--text-muted)", bg: "var(--surface-sunken)" },
    accent: { fg: "var(--accent)", bg: "var(--accent-soft)" },
    ok: { fg: "var(--ok)", bg: "var(--ok-soft)" },
    warn: { fg: "var(--warn-text)", bg: "var(--warn-soft)" },
    crit: { fg: "var(--crit)", bg: "var(--crit-soft)" },
  };
  const t = tones[tone];
  return (
    <span
      className="inline-flex items-center rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide"
      style={{ color: t.fg, backgroundColor: t.bg }}
    >
      {children}
    </span>
  );
}
