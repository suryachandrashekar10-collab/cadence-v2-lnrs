import { RoleCode, JourneyTier, DeliveryStage, EngagementStatus } from "@prisma/client";
import { EngagementMess } from "@/domain/mess-types";

export interface ConsultantSeed {
  key: string;
  displayName: string;
  role: RoleCode;
}

// 9 consultants across 4 roles, per v2 PRD section 3.
export const CONSULTANTS: ConsultantSeed[] = [
  { key: "asha", displayName: "Asha Singh", role: RoleCode.PROJECT_MANAGER },
  { key: "priya", displayName: "Priya Kapoor", role: RoleCode.PROJECT_MANAGER },
  { key: "marcus", displayName: "Marcus Webb", role: RoleCode.PROJECT_MANAGER },
  { key: "rory", displayName: "Rory Williams", role: RoleCode.PS_CONSULTANT },
  { key: "fatima", displayName: "Fatima Noor", role: RoleCode.PS_CONSULTANT },
  { key: "callum", displayName: "Callum Reyes", role: RoleCode.PS_CONSULTANT },
  { key: "daniel", displayName: "Daniel Ho", role: RoleCode.SOLUTION_ARCHITECT },
  { key: "elena", displayName: "Elena Petrova", role: RoleCode.SOLUTION_ARCHITECT },
  { key: "jordan", displayName: "Jordan Blake", role: RoleCode.CLIENT_TRAINER },
];

export interface EngagementSeed {
  key: string; // Jira project key
  clientName: string;
  sectorArchetype: string;
  journeyTier: JourneyTier;
  status: EngagementStatus;
  currentStage: DeliveryStage;
  stageEnteredDaysAgo: number; // relative to AS_OF_DATE; for CLOSED this equals days since go-live
  owningConsultantKey: string;
  goLiveOffsetDays: number; // relative to AS_OF_DATE, negative = in the past
  soldDays: number;
  mess: EngagementMess;
}

// 6 closed, 9 in flight, 3 in mobilisation = 18, per v2 PRD section 3.
// Every deliberate-mess scenario named in the doc is represented at least once;
// Meridian deliberately stacks four of them — it's the engagement the interview
// narrative in section 8 is built around.
export const ENGAGEMENTS: EngagementSeed[] = [
  {
    key: "MER",
    clientName: "Meridian Consumer Finance",
    sectorArchetype: "Subprime auto lender",
    journeyTier: JourneyTier.MASTER,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.UAT,
    stageEnteredDaysAgo: 18,
    owningConsultantKey: "asha",
    goLiveOffsetDays: 44,
    soldDays: 84,
    mess: { thirdPartyDepAgeDays: 19, customerDepAgeDays: 8, unapprovedTimeAgeDays: 9 },
  },
  {
    key: "NFB",
    clientName: "Northfield Retail Bank",
    sectorArchetype: "Retail bank",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.CONFIGURE_JOURNEY,
    stageEnteredDaysAgo: 9,
    owningConsultantKey: "priya",
    goLiveOffsetDays: 58,
    soldDays: 45,
    mess: { customerDepAgeDays: 4 },
  },
  {
    key: "SOL",
    clientName: "Solstice Payments",
    sectorArchetype: "Digital payments provider",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.TRAIN_AND_GO_LIVE,
    stageEnteredDaysAgo: 6,
    owningConsultantKey: "asha",
    goLiveOffsetDays: 9,
    soldDays: 26,
    mess: {},
  },
  {
    key: "VAN",
    clientName: "Vantage Business Finance",
    sectorArchetype: "Consumer & business finance",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.INTEGRATE,
    stageEnteredDaysAgo: 12,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: 76,
    soldDays: 48,
    mess: { startDateDriftDays: 21 },
  },
  {
    key: "PEL",
    clientName: "Pelican E-Money",
    sectorArchetype: "E-money institution",
    journeyTier: JourneyTier.MASTER,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.CONFIGURE_JOURNEY,
    stageEnteredDaysAgo: 22,
    owningConsultantKey: "priya",
    goLiveOffsetDays: 97,
    soldDays: 92,
    mess: { thirdPartyDepAgeDays: 17 },
  },
  {
    key: "CAS",
    clientName: "Cascade Crypto Payments",
    sectorArchetype: "Crypto payments",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.INTEGRATE,
    stageEnteredDaysAgo: 14,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: 61,
    soldDays: 40,
    mess: { overSoldScopeNoCR: true },
  },
  {
    key: "MAR",
    clientName: "Marrow Gaming Group",
    sectorArchetype: "Gaming operator",
    journeyTier: JourneyTier.MASTER,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.UAT,
    stageEnteredDaysAgo: 8,
    owningConsultantKey: "asha",
    goLiveOffsetDays: 51,
    soldDays: 78,
    mess: { unapprovedTimeAgeDays: 8 },
  },
  {
    key: "FER",
    clientName: "Fernbridge BNPL",
    sectorArchetype: "BNPL",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 5,
    owningConsultantKey: "priya",
    goLiveOffsetDays: -16,
    soldDays: 24,
    mess: { rateCardVersionChangeMidEngagement: true },
  },
  {
    key: "SKY",
    clientName: "Skyline Airline Loyalty",
    sectorArchetype: "Airline loyalty",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.IN_FLIGHT,
    currentStage: DeliveryStage.CONFIGURE_JOURNEY,
    stageEnteredDaysAgo: 10,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: 86,
    soldDays: 42,
    mess: { unapprovedTimeAgeDays: 11 },
  },

  // Mobilisation (3)
  {
    key: "HAR",
    clientName: "Harborlight Cross-Border Commerce",
    sectorArchetype: "Cross-border e-commerce",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.MOBILISATION,
    currentStage: DeliveryStage.SCOPE_AND_PLAN,
    stageEnteredDaysAgo: 2,
    owningConsultantKey: "asha",
    goLiveOffsetDays: 102,
    soldDays: 22,
    mess: {},
  },
  {
    key: "RED",
    clientName: "Redmoor Consumer Finance",
    sectorArchetype: "Subprime auto lender",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.MOBILISATION,
    currentStage: DeliveryStage.SCOPE_AND_PLAN,
    stageEnteredDaysAgo: 1,
    owningConsultantKey: "priya",
    goLiveOffsetDays: 107,
    soldDays: 20,
    mess: {},
  },
  {
    key: "ALD",
    clientName: "Alderway Digital Payments",
    sectorArchetype: "Digital payments provider",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.MOBILISATION,
    currentStage: DeliveryStage.SCOPE_AND_PLAN,
    stageEnteredDaysAgo: 3,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: 115,
    soldDays: 46,
    mess: {},
  },

  // Closed (6)
  {
    key: "COR",
    clientName: "Corvid Retail Bank",
    sectorArchetype: "Retail bank",
    journeyTier: JourneyTier.MASTER,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 82,
    owningConsultantKey: "asha",
    goLiveOffsetDays: -82,
    soldDays: 88,
    mess: {},
  },
  {
    key: "THI",
    clientName: "Thistledown Gaming",
    sectorArchetype: "Gaming operator",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 117,
    owningConsultantKey: "priya",
    goLiveOffsetDays: -117,
    soldDays: 24,
    mess: {},
  },
  {
    key: "PAL",
    clientName: "Palewell BNPL",
    sectorArchetype: "BNPL",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 136,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: -136,
    soldDays: 44,
    mess: {},
  },
  {
    key: "GRE",
    clientName: "Greymarsh Crypto",
    sectorArchetype: "Crypto payments",
    journeyTier: JourneyTier.STANDARD,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 168,
    owningConsultantKey: "asha",
    goLiveOffsetDays: -168,
    soldDays: 22,
    mess: {},
  },
  {
    key: "ASH",
    clientName: "Ashcombe Airline Loyalty",
    sectorArchetype: "Airline loyalty",
    journeyTier: JourneyTier.MASTER,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 243,
    owningConsultantKey: "priya",
    goLiveOffsetDays: -243,
    soldDays: 90,
    mess: {},
  },
  {
    key: "FRY",
    clientName: "Ferrycroft E-Money",
    sectorArchetype: "E-money institution",
    journeyTier: JourneyTier.ENHANCED,
    status: EngagementStatus.CLOSED,
    currentStage: DeliveryStage.ADOPT_AND_OPTIMISE,
    stageEnteredDaysAgo: 279,
    owningConsultantKey: "marcus",
    goLiveOffsetDays: -279,
    soldDays: 46,
    mess: {},
  },
];

// Deliberate-mess scenario: a consultant double-allocated in October 2026.
// Rory Williams is planned above 100% capacity across VAN and CAS in the same week.
export const DOUBLE_ALLOCATION = {
  consultantKey: "rory",
  weekStart: new Date("2026-10-05T00:00:00.000Z"), // a Monday in UTC
  engagementKeys: ["VAN", "CAS"] as const,
};
