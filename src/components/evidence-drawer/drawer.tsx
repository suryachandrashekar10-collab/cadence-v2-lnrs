"use client";

import { useEffect } from "react";
import { useEvidenceDrawer } from "./context";
import { EngagementDetailContent } from "./engagement-detail";

const KIND_LABEL: Record<string, string> = {
  "jira-issue": "Jira issue",
  "jira-dependency": "Dependency register",
  "tempo-worklog": "Tempo worklog",
  "salesforce-opportunity": "Salesforce opportunity",
  "ledger-snapshot": "Commercial ledger",
  "capacity-allocation": "Capacity allocation",
};

export function EvidenceDrawer() {
  const { payload, close } = useEvidenceDrawer();
  const isOpen = payload !== null;
  const isEngagement = payload?.type === "engagement";

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  return (
    <>
      <div
        className={`fixed inset-0 bg-[#091e42]/50 z-40 transition-opacity ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={close}
        aria-hidden
      />
      <aside
        className={`fixed top-0 right-0 h-full w-full bg-surface z-50 flex flex-col transition-transform duration-200 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        } ${isEngagement ? "sm:w-[560px]" : "sm:w-[480px]"}`}
        style={{ boxShadow: "var(--shadow-drawer)" }}
        role="dialog"
        aria-modal="true"
        aria-label={isEngagement ? "Engagement detail" : "Evidence"}
      >
        {payload?.type === "engagement" && (
          <>
            <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wide text-text-faint mb-1">Engagement detail</div>
                <h2 className="text-sm font-semibold text-text font-mono">{payload.jiraProjectKey}</h2>
              </div>
              <CloseButton onClick={close} />
            </div>
            <EngagementDetailContent jiraProjectKey={payload.jiraProjectKey} />
          </>
        )}

        {payload?.type === "evidence" && (
          <>
            <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wide text-text-faint mb-1">Evidence</div>
                <h2 className="text-sm font-semibold text-text leading-snug">{payload.title}</h2>
                {payload.subtitle && <p className="text-xs text-text-muted mt-0.5">{payload.subtitle}</p>}
              </div>
              <CloseButton onClick={close} />
            </div>

            {typeof payload.points === "number" && (
              <div className="px-5 py-3 border-b border-border bg-surface-sunken flex items-center justify-between">
                <span className="text-xs text-text-muted">Score contribution</span>
                <span className="font-mono tabular text-sm font-semibold text-text">+{payload.points}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <p className="text-xs text-text-faint mb-4 leading-relaxed">
                Every record below is the exact source that produced this number. Nothing here is summarized or
                inferred — click through to the live system where one exists.
              </p>
              <div className="flex flex-col gap-2">
                {payload.evidence.map((e, i) => (
                  <div key={i} className="rounded-md border border-border px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wide text-text-faint">{KIND_LABEL[e.kind] ?? e.kind}</span>
                      {e.externalUrl && (
                        <a
                          href={e.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-accent hover:underline flex items-center gap-1"
                        >
                          Open source
                          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                            <path d="M4 8L8 4M8 4H5M8 4V7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </a>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs text-text">{e.label}</div>
                    <div className="mt-0.5 text-xs text-text-muted">{e.detail}</div>
                  </div>
                ))}
                {payload.evidence.length === 0 && <p className="text-xs text-text-faint">No source records to show.</p>}
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Close drawer"
      className="shrink-0 h-7 w-7 rounded-md flex items-center justify-center text-text-muted hover:bg-surface-hover hover:text-text"
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
        <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}
