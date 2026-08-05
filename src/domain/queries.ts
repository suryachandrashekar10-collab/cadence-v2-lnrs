import { prisma } from "@/lib/prisma";
import { AS_OF_DATE } from "./constants";
import { scoreAllEngagements, EngagementScore } from "./scoring";

export interface QueueRow {
  engagementId: string;
  jiraProjectKey: string;
  clientName: string;
  journeyTier: string;
  currentStage: string;
  status: string;
  pmName: string;
  daysToGoLive: number;
  forecastGmPct: number | null;
  score: EngagementScore;
}

export async function getQueueRows(): Promise<QueueRow[]> {
  const scores = await scoreAllEngagements(prisma, AS_OF_DATE);
  const engagements = await prisma.engagement.findMany({
    where: { id: { in: scores.map((s) => s.engagementId) } },
    include: { owningConsultant: true, ledgerSnapshot: true },
  });
  const byId = new Map(engagements.map((e) => [e.id, e]));

  return scores.map((score) => {
    const e = byId.get(score.engagementId)!;
    return {
      engagementId: e.id,
      jiraProjectKey: e.jiraProjectKey,
      clientName: e.clientName,
      journeyTier: e.journeyTier,
      currentStage: e.currentStage,
      status: e.status,
      pmName: e.owningConsultant.displayName,
      daysToGoLive: Math.round((e.goLiveTarget.getTime() - AS_OF_DATE.getTime()) / 86400000),
      forecastGmPct: e.ledgerSnapshot?.forecastGmPct != null ? Number(e.ledgerSnapshot.forecastGmPct) : null,
      score,
    };
  });
}

export async function getConnectorStatuses() {
  const states = await prisma.connectorState.findMany();
  return states.map((s) => s.status);
}
