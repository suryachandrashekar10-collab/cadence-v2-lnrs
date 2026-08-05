import { RoleCode, JourneyTier, DeliveryStage } from "@prisma/client";

// Fixed "today" the whole seeded dataset is generated relative to. Matches the
// interview narrative in v2 PRD section 8 (Meridian scores Critical "this week").
//
// All dates in this file are plain UTC ("Z") rather than "+0100" London-local
// literals. Every downstream date helper in scripts/seed and src/sync/adapters
// does pure UTC-instant arithmetic (deliberately, so the dataset is identical
// regardless of the machine's local timezone) — mixing that with local-offset
// literals silently shifts midnight-boundary dates back a day in UTC terms,
// which is exactly the bug this comment exists to stop someone reintroducing.
export const AS_OF_DATE = new Date("2026-08-05T08:00:00.000Z");

export const HISTORY_START = new Date("2025-07-01T00:00:00.000Z");
export const FORWARD_WINDOW_END = new Date("2026-12-01T00:00:00.000Z");
export const CAPACITY_WEEKS_FORWARD = 16;

// Published LexisNexis Risk Solutions UK G-Cloud 14 pricing (3 May 2024).
// Bill rates are real. Cost rates are synthetic and always labeled as such.
export const RATE_CARD_INITIAL: {
  roleCode: RoleCode;
  billRateGbp: number;
  costRateGbp: number;
  effectiveFrom: Date;
  sourceNote: string;
}[] = [
  {
    roleCode: RoleCode.PROJECT_MANAGER,
    billRateGbp: 1650,
    costRateGbp: 950,
    effectiveFrom: HISTORY_START,
    sourceNote: "Bill rate: G-Cloud 14, 3 May 2024 (Project Management / BA support). Cost rate: synthetic assumption.",
  },
  {
    roleCode: RoleCode.PS_CONSULTANT,
    billRateGbp: 1650,
    costRateGbp: 900,
    effectiveFrom: HISTORY_START,
    sourceNote: "Bill rate: G-Cloud 14, 3 May 2024 (Professional Services). Cost rate: synthetic assumption.",
  },
  {
    roleCode: RoleCode.SOLUTION_ARCHITECT,
    billRateGbp: 1650,
    costRateGbp: 1050,
    effectiveFrom: HISTORY_START,
    sourceNote: "Bill rate: G-Cloud 14, 3 May 2024 (Professional Services, senior). Cost rate: synthetic assumption.",
  },
  {
    roleCode: RoleCode.CLIENT_TRAINER,
    billRateGbp: 825,
    costRateGbp: 500,
    effectiveFrom: HISTORY_START,
    sourceNote: "Bill rate: G-Cloud 14, 3 May 2024 (Remote client training). Cost rate: synthetic assumption.",
  },
];

// Deliberate-mess scenario: a rate card version change mid-engagement (Fernbridge BNPL).
// PS_CONSULTANT bill rate steps up from 1 July 2026.
export const RATE_CARD_CHANGE = {
  roleCode: RoleCode.PS_CONSULTANT,
  effectiveFrom: new Date("2026-07-01T00:00:00.000Z"),
  billRateGbp: 1725,
  costRateGbp: 935,
  sourceNote: "Rate increase applied 1 Jul 2026 — synthetic scenario modeling a G-Cloud call-off renewal.",
};

export const UTILIZATION_TARGETS: {
  roleCode: RoleCode;
  billableTargetPct: number;
  source: string;
}[] = [
  {
    roleCode: RoleCode.PROJECT_MANAGER,
    billableTargetPct: 50,
    source: "R114096 requisition text — hybrid delivery role, up to 50% billable",
  },
  {
    roleCode: RoleCode.PS_CONSULTANT,
    billableTargetPct: 75,
    source: "Demo assumption — not evidenced at LNRS",
  },
  {
    roleCode: RoleCode.SOLUTION_ARCHITECT,
    billableTargetPct: 65,
    source: "Demo assumption — not evidenced at LNRS",
  },
  {
    roleCode: RoleCode.CLIENT_TRAINER,
    billableTargetPct: 60,
    source: "Demo assumption — not evidenced at LNRS",
  },
];

export const JOURNEY_SETUP_FEES: { tier: JourneyTier; feeGbp: number; sourceNote: string }[] = [
  { tier: JourneyTier.STANDARD, feeGbp: 825, sourceNote: "G-Cloud 14, 3 May 2024 — Standard Template Journey" },
  { tier: JourneyTier.ENHANCED, feeGbp: 2750, sourceNote: "G-Cloud 14, 3 May 2024 — Enhanced Template Journey" },
  { tier: JourneyTier.MASTER, feeGbp: 6050, sourceNote: "G-Cloud 14, 3 May 2024 — Master Journey" },
  { tier: JourneyTier.DOCUMENT_CAPTURE_ADDON, feeGbp: 4070, sourceNote: "G-Cloud 14, 3 May 2024 — Document Capture add-on" },
];

export const SOLD_DAYS_RANGE: Record<JourneyTier, [number, number]> = {
  STANDARD: [18, 30],
  ENHANCED: [35, 55],
  MASTER: [70, 110],
  DOCUMENT_CAPTURE_ADDON: [8, 15],
};

// Guideline durations at Master tier, in calendar days. Scaled down for
// Standard/Enhanced by TIER_DURATION_SCALE. Reconstructed from G-Cloud service
// definitions and role evidence — LNRS publishes no branded methodology.
export const STAGE_GUIDELINE_DAYS_MASTER: Record<DeliveryStage, number> = {
  SCOPE_AND_PLAN: 10,
  CONFIGURE_JOURNEY: 20,
  INTEGRATE: 15,
  UAT: 10,
  TRAIN_AND_GO_LIVE: 8,
  ADOPT_AND_OPTIMISE: 15,
};

export const TIER_DURATION_SCALE: Record<JourneyTier, number> = {
  STANDARD: 0.55,
  ENHANCED: 0.8,
  MASTER: 1.0,
  DOCUMENT_CAPTURE_ADDON: 0.3,
};

export const DELIVERY_STAGE_ORDER: DeliveryStage[] = [
  DeliveryStage.SCOPE_AND_PLAN,
  DeliveryStage.CONFIGURE_JOURNEY,
  DeliveryStage.INTEGRATE,
  DeliveryStage.UAT,
  DeliveryStage.TRAIN_AND_GO_LIVE,
  DeliveryStage.ADOPT_AND_OPTIMISE,
];

export function stageGuidelineDays(tier: JourneyTier, stage: DeliveryStage): number {
  return Math.round(STAGE_GUIDELINE_DAYS_MASTER[stage] * TIER_DURATION_SCALE[tier]);
}

// Modeled on the ten sector archetypes named in v2 PRD section 3, without using
// any real LexisNexis reference-customer name.
export const SECTOR_ARCHETYPES = [
  "Subprime auto lender",
  "Consumer & business finance",
  "Retail bank",
  "Digital payments provider",
  "E-money institution",
  "Crypto payments",
  "Gaming operator",
  "BNPL",
  "Airline loyalty",
  "Cross-border e-commerce",
] as const;
