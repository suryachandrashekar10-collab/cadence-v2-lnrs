"use client";

import { useEffect, useState } from "react";
import { EngagementScore, formatStage, formatTier } from "@/domain/scoring";
import { EvidenceTrigger } from "./trigger";
import { BandLozenge } from "../lozenge";

const STAGES = ["SCOPE_AND_PLAN", "CONFIGURE_JOURNEY", "INTEGRATE", "UAT", "TRAIN_AND_GO_LIVE", "ADOPT_AND_OPTIMISE"];

interface DetailResponse {
  engagement: {
    jiraProjectKey: string;
    clientName: string;
    sectorArchetype: string;
    journeyTier: string;
    status: string;
    currentStage: string;
    stageEnteredDate: string;
    goLiveTarget: string;
    pmName: string;
  };
  score: EngagementScore;
  dependencies: {
    id: string;
    description: string;
    owner: string;
    ownerName: string;
    raisedDate: string;
    resolvedDate: string | null;
    status: string;
    blockingIssueKey: string | null;
  }[];
  issues: { key: string; summary: string; statusName: string; billabilityCategory: string; originalEstimateSeconds: number; timeSpentSeconds: number }[];
  opportunity: { opportunityId: string; soldDays: number; soldValueGbp: string } | null;
  ledger: { loggedDaysToDate: string; approvedDaysToDate: string; billedDaysToDate: string; forecastGmPct: string | null; varianceReasonCode: string } | null;
}

const OWNER_LABEL: Record<string, string> = {
  THIRD_PARTY_DATA_SUPPLIER: "Third-party supplier",
  CUSTOMER: "Customer",
  LNRS_PROFESSIONAL_SERVICES: "LNRS",
};

export function EngagementDetailContent({ jiraProjectKey }: { jiraProjectKey: string }) {
  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/engagements/${jiraProjectKey}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [jiraProjectKey]);

  if (loading || !data) {
    return <div className="px-5 py-8 text-xs text-text-faint">Loading…</div>;
  }

  const { engagement, score, dependencies, issues, opportunity, ledger } = data;
  const stageIndex = STAGES.indexOf(engagement.currentStage);

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-6">
      {/* Stage tracker */}
      <section>
        <SectionLabel>Delivery stage</SectionLabel>
        <div className="flex items-center mt-2">
          {STAGES.map((s, i) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div
                className="h-2 w-2 rounded-full shrink-0"
                style={{ background: i < stageIndex ? "var(--ok)" : i === stageIndex ? "var(--accent)" : "var(--border-strong)" }}
                title={formatStage(s)}
              />
              {i < STAGES.length - 1 && (
                <div className="h-px flex-1 mx-1" style={{ background: i < stageIndex ? "var(--ok)" : "var(--border)" }} />
              )}
            </div>
          ))}
        </div>
        <div className="mt-1.5 text-xs text-text">{formatStage(engagement.currentStage)}</div>
        <div className="text-[11px] text-text-faint">
          Entered {new Date(engagement.stageEnteredDate).toISOString().slice(0, 10)} · {formatTier(engagement.journeyTier)} journey
        </div>
      </section>

      {/* Score facts */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <SectionLabel>Score</SectionLabel>
          <BandLozenge band={score.band} />
        </div>
        {score.facts.length === 0 ? (
          <p className="text-xs text-text-faint">No component facts triggered a score.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border/60 border border-border rounded-md">
            {score.facts.map((fact, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-3 py-2">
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
      </section>

      {/* Dependency register */}
      <section>
        <SectionLabel>Dependency register</SectionLabel>
        {dependencies.length === 0 ? (
          <p className="text-xs text-text-faint mt-2">No dependencies raised.</p>
        ) : (
          <div className="flex flex-col gap-1.5 mt-2">
            {dependencies.map((d) => (
              <div key={d.id} className="rounded-md border border-border px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-text-muted">{OWNER_LABEL[d.owner] ?? d.owner}</span>
                  <StatusTag status={d.status} />
                </div>
                <div className="text-xs text-text mt-1">{d.description}</div>
                <div className="text-[11px] text-text-faint mt-1">
                  {d.ownerName} · raised {new Date(d.raisedDate).toISOString().slice(0, 10)}
                  {d.blockingIssueKey && ` · blocking ${d.blockingIssueKey}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Commercial */}
      <section>
        <SectionLabel>Commercial</SectionLabel>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <Metric label="Sold days" value={opportunity ? `${opportunity.soldDays}d` : "—"} />
          <Metric label="Sold value" value={opportunity ? `£${Number(opportunity.soldValueGbp).toLocaleString("en-GB")}` : "—"} />
          <Metric label="Logged / billed" value={ledger ? `${ledger.loggedDaysToDate}d / ${ledger.billedDaysToDate}d` : "—"} />
          <Metric
            label="Forecast GM%"
            value={ledger?.forecastGmPct != null ? `${Number(ledger.forecastGmPct).toFixed(0)}%` : "—"}
            warn={ledger?.forecastGmPct != null && Number(ledger.forecastGmPct) < 30}
          />
        </div>
      </section>

      {/* Issues */}
      <section className="pb-2">
        <SectionLabel>Jira work items ({issues.length})</SectionLabel>
        <div className="mt-2 rounded-md border border-border overflow-hidden">
          {issues.map((issue) => (
            <a
              key={issue.key}
              href={`${process.env.NEXT_PUBLIC_JIRA_SITE_URL ?? ""}/browse/${issue.key}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs border-b border-border/60 last:border-b-0 hover:bg-surface-hover"
            >
              <span className="font-mono text-accent shrink-0">{issue.key}</span>
              <span className="text-text truncate flex-1">{issue.summary}</span>
              <span className="text-text-faint shrink-0">{issue.statusName}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] uppercase tracking-wide text-text-faint font-semibold">{children}</div>;
}

function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <div className="text-[10px] text-text-faint">{label}</div>
      <div className={`font-mono tabular text-sm mt-0.5 ${warn ? "text-crit" : "text-text"}`}>{value}</div>
    </div>
  );
}

function StatusTag({ status }: { status: string }) {
  const color = status === "AT_RISK" ? "var(--crit)" : status === "OPEN" ? "var(--warn-text)" : "var(--ok)";
  return (
    <span className="text-[10px] font-medium uppercase tracking-wide" style={{ color }}>
      {status.replace("_", " ")}
    </span>
  );
}
