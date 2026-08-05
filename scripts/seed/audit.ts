import { PrismaClient } from "@prisma/client";
import { writeAudit } from "@/domain/audit";
import { AS_OF_DATE } from "@/domain/constants";

// A handful of illustrative historical entries so the audit log renders as a
// real, populated surface rather than an empty table nobody's ever used — the
// actual action UI that writes these at runtime is Phase 4 scope.
export async function seedIllustrativeAuditLog(
  prisma: PrismaClient,
  engagementIdByKey: Record<string, string>,
  consultantIdByKey: Record<string, string>
): Promise<number> {
  let count = 0;

  const cascade = engagementIdByKey["CAS"];
  if (cascade) {
    await writeAudit(prisma, {
      actor: consultantIdByKey["marcus"],
      actionType: "RaiseChangeRequest",
      entityType: "Engagement",
      entityId: cascade,
      beforeValue: { soldDays: 40 },
      afterValue: { soldDays: 40, changeRequestDraftedNotSubmitted: true },
      reason: "Drafted following scope expansion but not yet formally raised with the customer — flagged by the intervention queue.",
      timestamp: addDays(AS_OF_DATE, -2),
    });
    count += 1;
  }

  const fernbridge = engagementIdByKey["FER"];
  if (fernbridge) {
    await writeAudit(prisma, {
      actor: consultantIdByKey["priya"],
      actionType: "Snooze",
      entityType: "Engagement",
      entityId: fernbridge,
      beforeValue: { snoozed: false },
      afterValue: { snoozed: true, until: addDays(AS_OF_DATE, 5).toISOString() },
      reason: "Rate card change already reconciled with finance; nothing further to action this week.",
      timestamp: addDays(AS_OF_DATE, -1),
    });
    count += 1;
  }

  return count;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
