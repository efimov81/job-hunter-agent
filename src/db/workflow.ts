import { prisma } from "./prisma.js";

export type HumanDecision =
  | "INTERESTED"
  | "MAYBE"
  | "NOT_INTERESTED";

export type ApplicationStatus =
  | "APPLIED"
  | "WAITING_RESPONSE"
  | "INTERVIEW"
  | "REJECTED"
  | "OFFER"
  | "ACCEPTED"
  | "WITHDRAWN"
  | "ARCHIVED";

export async function createHumanReview(
  vacancyId: string,
  decision: HumanDecision,
  score?: number,
  notes?: string,
) {
  const vacancy = await prisma.vacancy.findUnique({
    where: { id: vacancyId },
    select: { id: true },
  });

  if (!vacancy) {
    return null;
  }

  return prisma.humanReview.create({
    data: {
      vacancyId,
      decision,
      score: score ?? null,
      notes: notes ?? null,
      reviewedAt: new Date(),
    },
  });
}

export async function updateVacancyApplication(
  vacancyId: string,
  status: ApplicationStatus,
  note?: string,
) {
  return prisma.$transaction(async (tx) => {
    const vacancy = await tx.vacancy.findUnique({
      where: { id: vacancyId },
      select: { id: true },
    });

    if (!vacancy) {
      return null;
    }

    const current = await tx.application.findUnique({
      where: { vacancyId },
    });

    let application;

    if (!current) {
      application = await tx.application.create({
        data: {
          vacancyId,
          status,
          notes: note ?? null,
        },
      });

      await tx.applicationEvent.create({
        data: {
          applicationId: application.id,
          fromStatus: null,
          toStatus: status,
          note: note ?? null,
        },
      });
    } else {
      application = await tx.application.update({
        where: { id: current.id },
        data: {
          status,
          notes: note ?? current.notes,
        },
      });

      if (current.status !== status) {
        await tx.applicationEvent.create({
          data: {
            applicationId: application.id,
            fromStatus: current.status,
            toStatus: status,
            note: note ?? null,
          },
        });
      }
    }

    return tx.application.findUnique({
      where: { id: application.id },
      include: {
        events: {
          orderBy: {
            occurredAt: "desc",
          },
        },
      },
    });
  });
}