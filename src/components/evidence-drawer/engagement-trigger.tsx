"use client";

import { ReactNode } from "react";
import { useEvidenceDrawer } from "./context";

export function EngagementTrigger({ jiraProjectKey, children, className }: { jiraProjectKey: string; children: ReactNode; className?: string }) {
  const { openEngagement } = useEvidenceDrawer();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEngagement(jiraProjectKey);
      }}
      className={`text-left hover:text-accent hover:underline ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
