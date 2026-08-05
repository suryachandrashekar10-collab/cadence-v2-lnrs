import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AS_OF_DATE } from "@/domain/constants";
import { scoreEngagement } from "@/domain/scoring";

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;

  const engagement = await prisma.engagement.findUnique({
    where: { jiraProjectKey: key },
    include: {
      owningConsultant: true,
      dependencyRegisterItems: true,
      salesforceOpportunity: true,
      ledgerSnapshot: true,
      jiraIssues: { orderBy: { created: "asc" } },
    },
  });

  if (!engagement) {
    return NextResponse.json({ error: "Engagement not found" }, { status: 404 });
  }

  const score = await scoreEngagement(prisma, engagement.id, AS_OF_DATE);

  return NextResponse.json({
    engagement: {
      jiraProjectKey: engagement.jiraProjectKey,
      clientName: engagement.clientName,
      sectorArchetype: engagement.sectorArchetype,
      journeyTier: engagement.journeyTier,
      status: engagement.status,
      currentStage: engagement.currentStage,
      stageEnteredDate: engagement.stageEnteredDate,
      goLiveTarget: engagement.goLiveTarget,
      pmName: engagement.owningConsultant.displayName,
    },
    score,
    dependencies: engagement.dependencyRegisterItems.map((d) => ({
      id: d.id,
      description: d.description,
      owner: d.owner,
      ownerName: d.ownerName,
      raisedDate: d.raisedDate,
      resolvedDate: d.resolvedDate,
      status: d.status,
      blockingIssueKey: d.blockingIssueKey,
    })),
    issues: engagement.jiraIssues.map((i) => ({
      key: i.key,
      summary: i.summary,
      statusName: i.statusName,
      billabilityCategory: i.billabilityCategory,
      originalEstimateSeconds: i.originalEstimateSeconds,
      timeSpentSeconds: i.timeSpentSeconds,
    })),
    opportunity: engagement.salesforceOpportunity,
    ledger: engagement.ledgerSnapshot,
  });
}
