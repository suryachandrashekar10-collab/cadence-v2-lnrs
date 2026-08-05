import { PrismaClient } from "@prisma/client";
import { AS_OF_DATE } from "@/domain/constants";
import { EngagementMess } from "@/domain/mess-types";

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function seedDependencyRegister(
  prisma: PrismaClient,
  engagementIdByKey: Record<string, string>,
  messByKey: Record<string, EngagementMess>
): Promise<number> {
  let count = 0;

  for (const [key, mess] of Object.entries(messByKey)) {
    const engagementId = engagementIdByKey[key];

    if (mess.thirdPartyDepAgeDays !== undefined) {
      const blocker = await prisma.jiraIssue.findFirst({
        where: { engagementId, labels: { has: "mess-third-party-dep" } },
      });
      await prisma.dependencyRegisterItem.create({
        data: {
          engagementId,
          description: "Consortium fraud-data provider must confirm data-sharing agreement before thresholds can be finalized",
          owner: "THIRD_PARTY_DATA_SUPPLIER",
          ownerName: "Consortium data provider (App Store connector)",
          raisedDate: addDays(AS_OF_DATE, -mess.thirdPartyDepAgeDays),
          status: mess.thirdPartyDepAgeDays > 14 ? "AT_RISK" : "OPEN",
          blockingIssueKey: blocker?.key ?? null,
        },
      });
      count += 1;
    }

    if (mess.customerDepAgeDays !== undefined) {
      const blocker = await prisma.jiraIssue.findFirst({
        where: { engagementId, labels: { has: "mess-customer-dep" } },
      });
      await prisma.dependencyRegisterItem.create({
        data: {
          engagementId,
          description: "Customer sign-off required on configuration thresholds",
          owner: "CUSTOMER",
          ownerName: "Customer risk / product committee",
          raisedDate: addDays(AS_OF_DATE, -mess.customerDepAgeDays),
          status: mess.customerDepAgeDays > 5 ? "AT_RISK" : "OPEN",
          blockingIssueKey: blocker?.key ?? null,
        },
      });
      count += 1;
    }
  }

  // A resolved LNRS-owned dependency on Solstice, for contrast with the open ones above.
  const solstice = engagementIdByKey["SOL"];
  if (solstice) {
    await prisma.dependencyRegisterItem.create({
      data: {
        engagementId: solstice,
        description: "LNRS training team availability for remote client training session",
        owner: "LNRS_PROFESSIONAL_SERVICES",
        ownerName: "LNRS Training Delivery",
        raisedDate: addDays(AS_OF_DATE, -3),
        resolvedDate: addDays(AS_OF_DATE, -1),
        status: "RESOLVED",
        blockingIssueKey: null,
      },
    });
    count += 1;
  }

  return count;
}
