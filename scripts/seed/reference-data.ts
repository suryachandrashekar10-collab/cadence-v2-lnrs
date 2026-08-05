import { PrismaClient } from "@prisma/client";
import {
  RATE_CARD_INITIAL,
  RATE_CARD_CHANGE,
  UTILIZATION_TARGETS,
  JOURNEY_SETUP_FEES,
  HISTORY_START,
  FORWARD_WINDOW_END,
} from "@/domain/constants";
import { CONSULTANTS } from "./roster";

export async function seedConsultants(prisma: PrismaClient): Promise<Record<string, string>> {
  const idByKey: Record<string, string> = {};
  for (const c of CONSULTANTS) {
    const row = await prisma.consultant.create({
      data: { displayName: c.displayName, role: c.role },
    });
    idByKey[c.key] = row.id;
  }
  return idByKey;
}

export async function seedUtilizationTargets(prisma: PrismaClient): Promise<void> {
  for (const t of UTILIZATION_TARGETS) {
    await prisma.utilizationTarget.create({
      data: {
        roleCode: t.roleCode,
        periodStart: HISTORY_START,
        periodEnd: FORWARD_WINDOW_END,
        billableTargetPct: t.billableTargetPct,
        source: t.source,
      },
    });
  }
}

export async function seedRateCard(prisma: PrismaClient): Promise<void> {
  for (const r of RATE_CARD_INITIAL) {
    const isChanged = r.roleCode === RATE_CARD_CHANGE.roleCode;
    await prisma.rateCardVersion.create({
      data: {
        roleCode: r.roleCode,
        billRateGbp: r.billRateGbp,
        costRateGbp: r.costRateGbp,
        costIsSynthetic: true,
        effectiveFrom: r.effectiveFrom,
        effectiveTo: isChanged ? RATE_CARD_CHANGE.effectiveFrom : null,
        sourceNote: r.sourceNote,
      },
    });
  }

  // The mid-engagement rate change (Fernbridge BNPL mess scenario).
  await prisma.rateCardVersion.create({
    data: {
      roleCode: RATE_CARD_CHANGE.roleCode,
      billRateGbp: RATE_CARD_CHANGE.billRateGbp,
      costRateGbp: RATE_CARD_CHANGE.costRateGbp,
      costIsSynthetic: true,
      effectiveFrom: RATE_CARD_CHANGE.effectiveFrom,
      effectiveTo: null,
      sourceNote: RATE_CARD_CHANGE.sourceNote,
    },
  });
}

export async function seedJourneySetupFees(prisma: PrismaClient): Promise<void> {
  for (const f of JOURNEY_SETUP_FEES) {
    await prisma.journeySetupFee.create({
      data: { tier: f.tier, feeGbp: f.feeGbp, sourceNote: f.sourceNote },
    });
  }
}
