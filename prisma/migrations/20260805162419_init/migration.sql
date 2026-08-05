-- CreateEnum
CREATE TYPE "RoleCode" AS ENUM ('PROJECT_MANAGER', 'PS_CONSULTANT', 'SOLUTION_ARCHITECT', 'CLIENT_TRAINER');

-- CreateEnum
CREATE TYPE "JourneyTier" AS ENUM ('STANDARD', 'ENHANCED', 'MASTER', 'DOCUMENT_CAPTURE_ADDON');

-- CreateEnum
CREATE TYPE "DeliveryStage" AS ENUM ('SCOPE_AND_PLAN', 'CONFIGURE_JOURNEY', 'INTEGRATE', 'UAT', 'TRAIN_AND_GO_LIVE', 'ADOPT_AND_OPTIMISE');

-- CreateEnum
CREATE TYPE "EngagementStatus" AS ENUM ('MOBILISATION', 'IN_FLIGHT', 'CLOSED');

-- CreateEnum
CREATE TYPE "OpportunityStage" AS ENUM ('CLOSED_WON', 'CONTRACTING', 'IMPLEMENTATION');

-- CreateEnum
CREATE TYPE "JiraStatusCategory" AS ENUM ('NEW', 'INDETERMINATE', 'DONE');

-- CreateEnum
CREATE TYPE "TempoApprovalStatus" AS ENUM ('APPROVED', 'PENDING_APPROVAL', 'UNSUBMITTED');

-- CreateEnum
CREATE TYPE "DependencyOwner" AS ENUM ('LNRS_PROFESSIONAL_SERVICES', 'CUSTOMER', 'THIRD_PARTY_DATA_SUPPLIER');

-- CreateEnum
CREATE TYPE "DependencyStatus" AS ENUM ('OPEN', 'AT_RISK', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ConnectorStatus" AS ENUM ('CONNECTED', 'DEGRADED', 'SIMULATED', 'ERROR');

-- CreateTable
CREATE TABLE "Consultant" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" "RoleCode" NOT NULL,
    "jiraAccountId" TEXT,
    "timeZone" TEXT NOT NULL DEFAULT 'Europe/London',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Consultant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtilizationTarget" (
    "id" TEXT NOT NULL,
    "roleCode" "RoleCode" NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "billableTargetPct" DECIMAL(5,2) NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "UtilizationTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateCardVersion" (
    "id" TEXT NOT NULL,
    "roleCode" "RoleCode" NOT NULL,
    "billRateGbp" DECIMAL(10,2) NOT NULL,
    "costRateGbp" DECIMAL(10,2) NOT NULL,
    "costIsSynthetic" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "sourceNote" TEXT NOT NULL,

    CONSTRAINT "RateCardVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JourneySetupFee" (
    "id" TEXT NOT NULL,
    "tier" "JourneyTier" NOT NULL,
    "feeGbp" DECIMAL(10,2) NOT NULL,
    "sourceNote" TEXT NOT NULL,

    CONSTRAINT "JourneySetupFee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Engagement" (
    "id" TEXT NOT NULL,
    "jiraProjectKey" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "sectorArchetype" TEXT NOT NULL,
    "journeyTier" "JourneyTier" NOT NULL,
    "documentCaptureAddon" BOOLEAN NOT NULL DEFAULT false,
    "status" "EngagementStatus" NOT NULL,
    "currentStage" "DeliveryStage" NOT NULL,
    "stageEnteredDate" TIMESTAMP(3) NOT NULL,
    "owningConsultantId" TEXT NOT NULL,
    "goLiveTarget" TIMESTAMP(3) NOT NULL,
    "costBudgetGbp" DECIMAL(12,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Engagement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesforceOpportunity" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "stageName" "OpportunityStage" NOT NULL,
    "expectedStartDate" TIMESTAMP(3) NOT NULL,
    "expectedStartDateOriginal" TIMESTAMP(3) NOT NULL,
    "soldValueGbp" DECIMAL(12,2) NOT NULL,
    "soldDays" INTEGER NOT NULL,
    "lastModifiedDate" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesforceOpportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JiraIssue" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "statusId" TEXT NOT NULL,
    "statusName" TEXT NOT NULL,
    "statusCategory" "JiraStatusCategory" NOT NULL,
    "issueType" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "assigneeId" TEXT,
    "reporterId" TEXT NOT NULL,
    "parentKey" TEXT,
    "labels" TEXT[],
    "created" TIMESTAMP(3) NOT NULL,
    "updated" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3),
    "originalEstimateSeconds" INTEGER NOT NULL,
    "remainingEstimateSeconds" INTEGER NOT NULL,
    "timeSpentSeconds" INTEGER NOT NULL,
    "billabilityCategory" TEXT NOT NULL,
    "soldScopeSeconds" INTEGER,

    CONSTRAINT "JiraIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JiraCustomFieldDefinition" (
    "id" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "JiraCustomFieldDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JiraCustomFieldValue" (
    "id" TEXT NOT NULL,
    "issueId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "valueText" TEXT,
    "valueNumber" DECIMAL(12,2),

    CONSTRAINT "JiraCustomFieldValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JiraIssueLink" (
    "id" TEXT NOT NULL,
    "fromIssueId" TEXT NOT NULL,
    "toIssueId" TEXT NOT NULL,
    "linkType" TEXT NOT NULL DEFAULT 'Blocks',

    CONSTRAINT "JiraIssueLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JiraChangelogEntry" (
    "id" TEXT NOT NULL,
    "issueId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "fromValue" TEXT,
    "fromString" TEXT,
    "toValue" TEXT NOT NULL,
    "toString" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JiraChangelogEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TempoWorklog" (
    "id" TEXT NOT NULL,
    "tempoWorklogId" INTEGER NOT NULL,
    "issueId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "timeSpentSeconds" INTEGER NOT NULL,
    "billableSeconds" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "approvalStatus" "TempoApprovalStatus" NOT NULL,
    "approvalStatusSince" TIMESTAMP(3) NOT NULL,
    "workCategory" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,

    CONSTRAINT "TempoWorklog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DependencyRegisterItem" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "owner" "DependencyOwner" NOT NULL,
    "ownerName" TEXT NOT NULL,
    "raisedDate" TIMESTAMP(3) NOT NULL,
    "resolvedDate" TIMESTAMP(3),
    "status" "DependencyStatus" NOT NULL,
    "blockingIssueKey" TEXT,

    CONSTRAINT "DependencyRegisterItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CapacityAllocation" (
    "id" TEXT NOT NULL,
    "consultantId" TEXT NOT NULL,
    "engagementId" TEXT,
    "weekStartDate" TIMESTAMP(3) NOT NULL,
    "plannedSeconds" INTEGER NOT NULL,
    "availableSeconds" INTEGER NOT NULL,
    "category" TEXT NOT NULL,

    CONSTRAINT "CapacityAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerSnapshot" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "loggedDaysToDate" DECIMAL(6,2) NOT NULL,
    "approvedDaysToDate" DECIMAL(6,2) NOT NULL,
    "billedDaysToDate" DECIMAL(6,2) NOT NULL,
    "writeOffDays" DECIMAL(6,2) NOT NULL,
    "forecastGmPct" DECIMAL(5,2),
    "varianceReasonCode" TEXT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeRequest" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "soldDayDelta" INTEGER NOT NULL,
    "raisedDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,

    CONSTRAINT "ChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLogEntry" (
    "id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "beforeValue" JSONB,
    "afterValue" JSONB,
    "reason" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLogEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectorState" (
    "id" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "status" "ConnectorStatus" NOT NULL,
    "lastSuccessfulSyncAt" TIMESTAMP(3),
    "recordCounts" JSONB,
    "errorMessage" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConnectorState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncCursor" (
    "id" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "cursorField" TEXT NOT NULL,
    "cursorValue" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncCursor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawEnvelope" (
    "id" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "extractedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RawEnvelope_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Consultant_jiraAccountId_key" ON "Consultant"("jiraAccountId");

-- CreateIndex
CREATE INDEX "Consultant_role_idx" ON "Consultant"("role");

-- CreateIndex
CREATE INDEX "UtilizationTarget_roleCode_periodStart_periodEnd_idx" ON "UtilizationTarget"("roleCode", "periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "RateCardVersion_roleCode_effectiveFrom_idx" ON "RateCardVersion"("roleCode", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "JourneySetupFee_tier_key" ON "JourneySetupFee"("tier");

-- CreateIndex
CREATE UNIQUE INDEX "Engagement_jiraProjectKey_key" ON "Engagement"("jiraProjectKey");

-- CreateIndex
CREATE INDEX "Engagement_status_idx" ON "Engagement"("status");

-- CreateIndex
CREATE INDEX "Engagement_currentStage_idx" ON "Engagement"("currentStage");

-- CreateIndex
CREATE UNIQUE INDEX "SalesforceOpportunity_opportunityId_key" ON "SalesforceOpportunity"("opportunityId");

-- CreateIndex
CREATE UNIQUE INDEX "SalesforceOpportunity_engagementId_key" ON "SalesforceOpportunity"("engagementId");

-- CreateIndex
CREATE UNIQUE INDEX "JiraIssue_key_key" ON "JiraIssue"("key");

-- CreateIndex
CREATE INDEX "JiraIssue_engagementId_idx" ON "JiraIssue"("engagementId");

-- CreateIndex
CREATE INDEX "JiraIssue_statusCategory_idx" ON "JiraIssue"("statusCategory");

-- CreateIndex
CREATE UNIQUE INDEX "JiraCustomFieldDefinition_fieldId_key" ON "JiraCustomFieldDefinition"("fieldId");

-- CreateIndex
CREATE UNIQUE INDEX "JiraCustomFieldValue_issueId_fieldId_key" ON "JiraCustomFieldValue"("issueId", "fieldId");

-- CreateIndex
CREATE INDEX "JiraIssueLink_fromIssueId_idx" ON "JiraIssueLink"("fromIssueId");

-- CreateIndex
CREATE INDEX "JiraIssueLink_toIssueId_idx" ON "JiraIssueLink"("toIssueId");

-- CreateIndex
CREATE INDEX "JiraChangelogEntry_issueId_created_idx" ON "JiraChangelogEntry"("issueId", "created");

-- CreateIndex
CREATE UNIQUE INDEX "TempoWorklog_tempoWorklogId_key" ON "TempoWorklog"("tempoWorklogId");

-- CreateIndex
CREATE INDEX "TempoWorklog_issueId_idx" ON "TempoWorklog"("issueId");

-- CreateIndex
CREATE INDEX "TempoWorklog_approvalStatus_idx" ON "TempoWorklog"("approvalStatus");

-- CreateIndex
CREATE INDEX "DependencyRegisterItem_engagementId_idx" ON "DependencyRegisterItem"("engagementId");

-- CreateIndex
CREATE INDEX "DependencyRegisterItem_owner_status_idx" ON "DependencyRegisterItem"("owner", "status");

-- CreateIndex
CREATE INDEX "CapacityAllocation_consultantId_weekStartDate_idx" ON "CapacityAllocation"("consultantId", "weekStartDate");

-- CreateIndex
CREATE INDEX "CapacityAllocation_engagementId_weekStartDate_idx" ON "CapacityAllocation"("engagementId", "weekStartDate");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerSnapshot_engagementId_key" ON "LedgerSnapshot"("engagementId");

-- CreateIndex
CREATE INDEX "ChangeRequest_engagementId_idx" ON "ChangeRequest"("engagementId");

-- CreateIndex
CREATE INDEX "AuditLogEntry_entityType_entityId_idx" ON "AuditLogEntry"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLogEntry_timestamp_idx" ON "AuditLogEntry"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "ConnectorState_sourceName_key" ON "ConnectorState"("sourceName");

-- CreateIndex
CREATE UNIQUE INDEX "SyncCursor_sourceName_cursorField_key" ON "SyncCursor"("sourceName", "cursorField");

-- CreateIndex
CREATE INDEX "RawEnvelope_sourceName_entityType_externalId_idx" ON "RawEnvelope"("sourceName", "entityType", "externalId");

-- AddForeignKey
ALTER TABLE "Engagement" ADD CONSTRAINT "Engagement_owningConsultantId_fkey" FOREIGN KEY ("owningConsultantId") REFERENCES "Consultant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesforceOpportunity" ADD CONSTRAINT "SalesforceOpportunity_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraIssue" ADD CONSTRAINT "JiraIssue_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraIssue" ADD CONSTRAINT "JiraIssue_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Consultant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraIssue" ADD CONSTRAINT "JiraIssue_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "Consultant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraCustomFieldValue" ADD CONSTRAINT "JiraCustomFieldValue_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "JiraIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraCustomFieldValue" ADD CONSTRAINT "JiraCustomFieldValue_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "JiraCustomFieldDefinition"("fieldId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraIssueLink" ADD CONSTRAINT "JiraIssueLink_fromIssueId_fkey" FOREIGN KEY ("fromIssueId") REFERENCES "JiraIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraIssueLink" ADD CONSTRAINT "JiraIssueLink_toIssueId_fkey" FOREIGN KEY ("toIssueId") REFERENCES "JiraIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraChangelogEntry" ADD CONSTRAINT "JiraChangelogEntry_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "JiraIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JiraChangelogEntry" ADD CONSTRAINT "JiraChangelogEntry_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Consultant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempoWorklog" ADD CONSTRAINT "TempoWorklog_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "JiraIssue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TempoWorklog" ADD CONSTRAINT "TempoWorklog_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Consultant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DependencyRegisterItem" ADD CONSTRAINT "DependencyRegisterItem_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapacityAllocation" ADD CONSTRAINT "CapacityAllocation_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "Consultant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapacityAllocation" ADD CONSTRAINT "CapacityAllocation_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerSnapshot" ADD CONSTRAINT "LedgerSnapshot_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeRequest" ADD CONSTRAINT "ChangeRequest_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
