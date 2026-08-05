// Deliberate-mess flags are a seeding concept only — they exist so the demo
// dataset reliably contains the scenarios v2 PRD section 3 requires. A live
// Jira/Salesforce adapter has no notion of "mess"; only the fixture adapters
// and the seed orchestrator ever read this type.
export interface EngagementMess {
  thirdPartyDepAgeDays?: number;
  customerDepAgeDays?: number;
  startDateDriftDays?: number;
  unapprovedTimeAgeDays?: number;
  overSoldScopeNoCR?: boolean;
  rateCardVersionChangeMidEngagement?: boolean;
}
