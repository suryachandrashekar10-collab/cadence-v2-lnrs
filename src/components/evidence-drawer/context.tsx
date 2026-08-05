"use client";

import { createContext, useCallback, useContext, useState, ReactNode } from "react";
import { EvidenceRef } from "@/domain/scoring";

interface EvidencePayload {
  type: "evidence";
  title: string;
  subtitle?: string;
  points?: number;
  evidence: EvidenceRef[];
}

interface EngagementPayload {
  type: "engagement";
  jiraProjectKey: string;
}

type DrawerPayload = EvidencePayload | EngagementPayload;

interface DrawerContextValue {
  payload: DrawerPayload | null;
  openEvidence: (p: Omit<EvidencePayload, "type">) => void;
  openEngagement: (jiraProjectKey: string) => void;
  close: () => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function EvidenceDrawerProvider({ children }: { children: ReactNode }) {
  const [payload, setPayload] = useState<DrawerPayload | null>(null);
  const openEvidence = useCallback((p: Omit<EvidencePayload, "type">) => setPayload({ type: "evidence", ...p }), []);
  const openEngagement = useCallback((jiraProjectKey: string) => setPayload({ type: "engagement", jiraProjectKey }), []);
  const close = useCallback(() => setPayload(null), []);
  return <DrawerContext.Provider value={{ payload, openEvidence, openEngagement, close }}>{children}</DrawerContext.Provider>;
}

export function useEvidenceDrawer() {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error("useEvidenceDrawer must be used within EvidenceDrawerProvider");
  return ctx;
}
