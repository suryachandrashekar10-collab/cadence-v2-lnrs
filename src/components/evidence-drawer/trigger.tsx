"use client";

import { ReactNode } from "react";
import { useEvidenceDrawer } from "./context";
import { EvidenceRef } from "@/domain/scoring";

const VARIANT_CLASS = {
  // For plain text/numbers — a dotted underline reads as "this is a link".
  text: "underline decoration-dotted decoration-text-faint underline-offset-2 hover:decoration-accent hover:text-accent transition-colors",
  // For anything that's already a distinct visual chip (a lozenge, a pill) —
  // an underline through a badge just looks like a rendering bug. Use a
  // hover ring instead so the affordance reads as "clickable chip", not
  // "broken text decoration".
  chip: "rounded-md transition-shadow hover:ring-2 hover:ring-accent-soft focus-visible:ring-2 focus-visible:ring-accent-soft",
} as const;

export function EvidenceTrigger({
  title,
  subtitle,
  points,
  evidence,
  children,
  className,
  variant = "text",
}: {
  title: string;
  subtitle?: string;
  points?: number;
  evidence: EvidenceRef[];
  children: ReactNode;
  className?: string;
  variant?: "text" | "chip";
}) {
  const { openEvidence } = useEvidenceDrawer();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEvidence({ title, subtitle, points, evidence });
      }}
      className={`${VARIANT_CLASS[variant]} ${className ?? ""}`}
    >
      {children}
    </button>
  );
}
