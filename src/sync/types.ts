import { PrismaClient, ConnectorStatus } from "@prisma/client";
import { EngagementMess } from "@/domain/mess-types";

// The transport abstraction referenced in the v2 PRD build sequence (Phase 1:
// "Postgres schema, canonical model, transport abstraction..."). A SourceAdapter
// is the one seam between "where data comes from" and "what's in Postgres."
//
// Today, JiraFixtureAdapter and SalesforceFixtureAdapter implement this by
// generating a deterministic dataset. In Phase 2, JiraLiveAdapter and
// SalesforceLiveAdapter implement the same interface against the real REST v3
// and SOQL APIs, writing into the exact same tables. Swapping which
// implementation runs is a config change, not a rewrite of the write path.

export interface SyncContext {
  prisma: PrismaClient;
  asOf: Date;
  // Fixture-only escape hatch. A live adapter never reads this — mess flags
  // are a seeding concept, not a domain concept. Keyed by Jira project key.
  meta?: {
    messByEngagementKey?: Record<string, EngagementMess>;
    soldDaysByEngagementKey?: Record<string, number>;
  };
}

export interface SyncResult {
  sourceName: string;
  status: ConnectorStatus;
  recordCounts: Record<string, number>;
  errorMessage?: string;
}

export interface SourceAdapter {
  sourceName: string;
  sync(ctx: SyncContext): Promise<SyncResult>;
}

export async function writeConnectorState(prisma: PrismaClient, result: SyncResult): Promise<void> {
  await prisma.connectorState.upsert({
    where: { sourceName: result.sourceName },
    create: {
      sourceName: result.sourceName,
      status: result.status,
      lastSuccessfulSyncAt: result.status === "ERROR" ? null : new Date(),
      recordCounts: result.recordCounts,
      errorMessage: result.errorMessage ?? null,
    },
    update: {
      status: result.status,
      lastSuccessfulSyncAt: result.status === "ERROR" ? undefined : new Date(),
      recordCounts: result.recordCounts,
      errorMessage: result.errorMessage ?? null,
    },
  });
}
