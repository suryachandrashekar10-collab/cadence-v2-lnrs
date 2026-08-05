"use client";

import { Fragment, useState } from "react";
import { QueueRow } from "@/domain/queries";
import { BandLozenge } from "./lozenge";
import { formatStage, formatTier } from "@/domain/scoring";
import { EvidenceTrigger } from "./evidence-drawer/trigger";
import { EngagementTrigger } from "./evidence-drawer/engagement-trigger";

type SortKey = "score" | "clientName" | "daysToGoLive" | "forecastGmPct";

export function QueueTable({ rows }: { rows: QueueRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDesc, setSortDesc] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(rows[0]?.engagementId ?? null);

  const sorted = [...rows].sort((a, b) => {
    let cmp = 0;
    if (sortKey === "score") cmp = a.score.score - b.score.score;
    else if (sortKey === "clientName") cmp = a.clientName.localeCompare(b.clientName);
    else if (sortKey === "daysToGoLive") cmp = a.daysToGoLive - b.daysToGoLive;
    else if (sortKey === "forecastGmPct") cmp = (a.forecastGmPct ?? 0) - (b.forecastGmPct ?? 0);
    return sortDesc ? -cmp : cmp;
  });

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  return (
    <div className="rounded-md border border-border bg-surface overflow-hidden">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-border bg-surface-sunken">
            <Th onClick={() => toggleSort("clientName")} active={sortKey === "clientName"} desc={sortDesc} className="text-left pl-4">
              Engagement
            </Th>
            <Th className="text-left">Tier</Th>
            <Th className="text-left">Stage</Th>
            <Th className="text-left">PM</Th>
            <Th onClick={() => toggleSort("score")} active={sortKey === "score"} desc={sortDesc} className="text-left">
              Score
            </Th>
            <Th className="text-left">Top driver</Th>
            <Th onClick={() => toggleSort("daysToGoLive")} active={sortKey === "daysToGoLive"} desc={sortDesc} className="text-right">
              Days to go-live
            </Th>
            <Th onClick={() => toggleSort("forecastGmPct")} active={sortKey === "forecastGmPct"} desc={sortDesc} className="text-right pr-4">
              Forecast GM%
            </Th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const isOpen = expanded === row.engagementId;
            return (
              <Fragment key={row.engagementId}>
                <tr
                  onClick={() => setExpanded(isOpen ? null : row.engagementId)}
                  className="h-8 border-b border-border/70 last:border-b-0 hover:bg-surface-hover cursor-pointer group"
                >
                  <td className="pl-4 pr-2">
                    <div className="flex items-center gap-1.5">
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        className={`shrink-0 text-text-faint transition-transform ${isOpen ? "rotate-90" : ""}`}
                      >
                        <path d="M3 1L7 5L3 9" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <EngagementTrigger jiraProjectKey={row.jiraProjectKey} className="text-text font-medium truncate">
                        {row.clientName}
                      </EngagementTrigger>
                      <span className="font-mono text-[11px] text-text-faint">{row.jiraProjectKey}</span>
                    </div>
                  </td>
                  <td className="text-text-muted">{formatTier(row.journeyTier)}</td>
                  <td className="text-text-muted">{formatStage(row.currentStage)}</td>
                  <td className="text-text-muted">{row.pmName}</td>
                  <td>
                    {row.score.facts.length > 0 ? (
                      <EvidenceTrigger
                        title={`${row.clientName} — score breakdown`}
                        subtitle={`${row.score.facts.length} contributing fact${row.score.facts.length === 1 ? "" : "s"}`}
                        evidence={row.score.facts.flatMap((f) => f.evidence)}
                      >
                        <BandLozenge band={row.score.band} />
                        <span className="ml-1.5 font-mono tabular text-xs text-text-muted">{row.score.score}</span>
                      </EvidenceTrigger>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <BandLozenge band={row.score.band} />
                        <span className="font-mono tabular text-xs text-text-muted">{row.score.score}</span>
                      </span>
                    )}
                  </td>
                  <td className="text-text-muted truncate max-w-[220px]">{row.score.facts[0]?.label ?? "No open facts"}</td>
                  <td className={`text-right font-mono tabular ${row.daysToGoLive < 0 ? "text-text-faint" : "text-text"}`}>
                    {row.daysToGoLive < 0 ? `${Math.abs(row.daysToGoLive)}d ago` : `${row.daysToGoLive}d`}
                  </td>
                  <td className="text-right font-mono tabular pr-4">
                    {row.forecastGmPct != null ? (
                      <span className={row.forecastGmPct < 30 ? "text-crit" : "text-text"}>{row.forecastGmPct.toFixed(0)}%</span>
                    ) : (
                      <span className="text-text-faint">—</span>
                    )}
                  </td>
                </tr>
                {isOpen && (
                  <tr className="bg-surface-sunken/60">
                    <td colSpan={8} className="px-4 py-2">
                      {row.score.facts.length === 0 ? (
                        <p className="text-xs text-text-faint py-2">No component facts triggered a score for this engagement.</p>
                      ) : (
                        <div className="flex flex-col divide-y divide-border/60">
                          {row.score.facts.map((fact, i) => (
                            <div key={i} className="flex items-center justify-between gap-3 py-2">
                              <div className="min-w-0">
                                <div className="text-xs text-text">{fact.label}</div>
                                <div className="text-[11px] text-text-muted mt-0.5">{fact.detail}</div>
                              </div>
                              <EvidenceTrigger title={fact.component} subtitle={fact.label} points={fact.points} evidence={fact.evidence} className="shrink-0">
                                <span className="font-mono tabular text-xs">+{fact.points}</span>
                              </EvidenceTrigger>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Th({
  children,
  onClick,
  active,
  desc,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  desc?: boolean;
  className?: string;
}) {
  return (
    <th
      onClick={onClick}
      className={`h-9 text-[11px] font-semibold uppercase tracking-wide text-text-faint select-none ${
        onClick ? "cursor-pointer hover:text-text-muted" : ""
      } ${className ?? ""}`}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {active && <span className="text-text-muted">{desc ? "↓" : "↑"}</span>}
      </span>
    </th>
  );
}
