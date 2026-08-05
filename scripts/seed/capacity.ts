import { PrismaClient, RoleCode } from "@prisma/client";
import { AS_OF_DATE, CAPACITY_WEEKS_FORWARD, UTILIZATION_TARGETS } from "@/domain/constants";
import { CONSULTANTS, DOUBLE_ALLOCATION } from "./roster";

const STANDARD_WEEK_SECONDS = 37.5 * 3600; // 5 days x 7.5h, contractual working time

const DAY_MS = 24 * 60 * 60 * 1000;

// Pure UTC-instant arithmetic throughout — this seed script must produce the
// same dataset regardless of the machine's local timezone (dev laptop today,
// a Render build server later). Using Date.getDate()/setDate() here would
// silently shift day boundaries by the runtime's local offset.
function mondayOfWeek(d: Date): Date {
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d.getTime() + diff * DAY_MS);
  return new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate()));
}

function addWeeks(base: Date, weeks: number): Date {
  return new Date(base.getTime() + weeks * 7 * DAY_MS);
}

function targetPctFor(role: RoleCode): number {
  return UTILIZATION_TARGETS.find((t) => t.roleCode === role)!.billableTargetPct;
}

export async function seedCapacityAllocations(
  prisma: PrismaClient,
  consultantIdByKey: Record<string, string>,
  engagementIdByKey: Record<string, string>
): Promise<number> {
  let count = 0;
  const firstMonday = mondayOfWeek(AS_OF_DATE);
  const doubleAllocationWeek = mondayOfWeek(DOUBLE_ALLOCATION.weekStart).getTime();

  for (const c of CONSULTANTS) {
    const consultantId = consultantIdByKey[c.key];

    // Engagements this consultant actually touches, from what Jira seeding produced.
    // This is a *forward-looking* capacity grid, so closed engagements are
    // excluded even if the consultant was historically assigned issues there —
    // there's no future work to plan against a finished engagement.
    const assignedIssues = await prisma.jiraIssue.findMany({
      where: { assigneeId: consultantId, engagement: { status: { in: ["IN_FLIGHT", "MOBILISATION"] } } },
      select: { engagementId: true },
      distinct: ["engagementId"],
    });
    const ownedEngagements = await prisma.engagement.findMany({
      where: { owningConsultantId: consultantId, status: { in: ["IN_FLIGHT", "MOBILISATION"] } },
      select: { id: true },
    });
    const activeEngagementIds = Array.from(
      new Set([...assignedIssues.map((i) => i.engagementId), ...ownedEngagements.map((e) => e.id)])
    );

    const targetPct = targetPctFor(c.role) / 100;

    for (let w = 0; w < CAPACITY_WEEKS_FORWARD; w++) {
      const weekStart = addWeeks(firstMonday, w);

      // Deliberate-mess override: Rory double-booked across VAN and CAS in the named week.
      if (c.key === DOUBLE_ALLOCATION.consultantKey && weekStart.getTime() === doubleAllocationWeek) {
        for (const key of DOUBLE_ALLOCATION.engagementKeys) {
          await prisma.capacityAllocation.create({
            data: {
              consultantId,
              engagementId: engagementIdByKey[key],
              weekStartDate: weekStart,
              plannedSeconds: Math.round(STANDARD_WEEK_SECONDS * 0.7),
              availableSeconds: STANDARD_WEEK_SECONDS,
              category: "Billable delivery",
            },
          });
          count += 1;
        }
        continue;
      }

      if (activeEngagementIds.length === 0) {
        await prisma.capacityAllocation.create({
          data: {
            consultantId,
            engagementId: null,
            weekStartDate: weekStart,
            plannedSeconds: Math.round(STANDARD_WEEK_SECONDS * 0.3),
            availableSeconds: STANDARD_WEEK_SECONDS,
            category: "Internal coordination",
          },
        });
        count += 1;
        continue;
      }

      const billableSeconds = Math.round(STANDARD_WEEK_SECONDS * targetPct);
      const perEngagement = Math.round(billableSeconds / activeEngagementIds.length);

      for (const engagementId of activeEngagementIds) {
        await prisma.capacityAllocation.create({
          data: {
            consultantId,
            engagementId,
            weekStartDate: weekStart,
            plannedSeconds: perEngagement,
            availableSeconds: STANDARD_WEEK_SECONDS,
            category: "Billable delivery",
          },
        });
        count += 1;
      }

      const internalSeconds = STANDARD_WEEK_SECONDS - billableSeconds;
      if (internalSeconds > 0) {
        await prisma.capacityAllocation.create({
          data: {
            consultantId,
            engagementId: null,
            weekStartDate: weekStart,
            plannedSeconds: internalSeconds,
            availableSeconds: STANDARD_WEEK_SECONDS,
            category: "Internal coordination",
          },
        });
        count += 1;
      }
    }
  }

  return count;
}
