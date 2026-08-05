import { PrismaClient } from "@prisma/client";
import { AS_OF_DATE } from "@/domain/constants";
import { EngagementMess } from "@/domain/mess-types";
import { ENGAGEMENTS } from "./roster";

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

export interface SeededEngagements {
  idByKey: Record<string, string>;
  messByKey: Record<string, EngagementMess>;
  soldDaysByKey: Record<string, number>;
}

export async function seedEngagements(
  prisma: PrismaClient,
  consultantIdByKey: Record<string, string>
): Promise<SeededEngagements> {
  const idByKey: Record<string, string> = {};
  const messByKey: Record<string, EngagementMess> = {};
  const soldDaysByKey: Record<string, number> = {};

  for (const e of ENGAGEMENTS) {
    const stageEnteredDate = addDays(AS_OF_DATE, -e.stageEnteredDaysAgo);
    const goLiveTarget = addDays(AS_OF_DATE, e.goLiveOffsetDays);

    const row = await prisma.engagement.create({
      data: {
        jiraProjectKey: e.key,
        clientName: e.clientName,
        sectorArchetype: e.sectorArchetype,
        journeyTier: e.journeyTier,
        status: e.status,
        currentStage: e.currentStage,
        stageEnteredDate,
        owningConsultantId: consultantIdByKey[e.owningConsultantKey],
        goLiveTarget,
      },
    });

    idByKey[e.key] = row.id;
    messByKey[e.key] = e.mess;
    soldDaysByKey[e.key] = e.soldDays;
  }

  return { idByKey, messByKey, soldDaysByKey };
}
