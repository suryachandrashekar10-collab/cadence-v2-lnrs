"use client";

import { ReactNode } from "react";
import { useEvidenceDrawer } from "./context";
import { EvidenceRef } from "@/domain/scoring";

export function EvidenceTrigger({
  title,
  subtitle,
  points,
  evidence,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  points?: number;
  evidence: EvidenceRef[];
  children: ReactNode;
  className?: string;
}) {
  const { openEvidence } = useEvidenceDrawer();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEvidence({ title, subtitle, points, evidence });
      }}
      className={`underline decoration-dotted decoration-text-faint underline-offset-2 hover:decoration-accent hover:text-accent transition-colors ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
