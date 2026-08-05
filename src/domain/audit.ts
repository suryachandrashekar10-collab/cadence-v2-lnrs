import { PrismaClient, Prisma } from "@prisma/client";

// The one write path for the audit log. Every action in Phase 4 (reassign,
// raise change request, escalate dependency, approve/reject timesheet batch,
// re-forecast, write off time, snooze) goes through this, never a direct
// prisma.auditLogEntry.create() elsewhere — the audit log is a visible surface
// with one entry point, not a hidden table anyone can write past.
export async function writeAudit(
  prisma: PrismaClient,
  entry: {
    actor: string;
    actionType: string;
    entityType: string;
    entityId: string;
    beforeValue?: Prisma.InputJsonValue | null;
    afterValue?: Prisma.InputJsonValue | null;
    reason: string;
    timestamp?: Date;
  }
): Promise<void> {
  await prisma.auditLogEntry.create({
    data: {
      actor: entry.actor,
      actionType: entry.actionType,
      entityType: entry.entityType,
      entityId: entry.entityId,
      beforeValue: entry.beforeValue ?? Prisma.JsonNull,
      afterValue: entry.afterValue ?? Prisma.JsonNull,
      reason: entry.reason,
      timestamp: entry.timestamp,
    },
  });
}
