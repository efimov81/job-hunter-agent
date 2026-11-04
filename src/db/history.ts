import { prisma } from "./prisma.js";

export async function getHistory(limit = 50) {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));

  const [
    collectionRuns,
    analyses,
    reviews,
    applicationEvents,
  ] = await Promise.all([
    prisma.collectionRun.findMany({
      take: safeLimit,
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        status: true,
        searchedCount: true,
        foundCount: true,
        collectedCount: true,
        failedCount: true,
        startedAt: true,
        finishedAt: true,
        scenario: {
          select: {
            name: true,
          },
        },
      },
    }),

    prisma.aiAnalysisRun.findMany({
      take: safeLimit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        recommendation: true,
        score: true,
        createdAt: true,
        completedAt: true,
        vacancy: {
          select: {
            id: true,
            title: true,
            company: true,
          },
        },
      },
    }),

    prisma.humanReview.findMany({
      take: safeLimit,
      orderBy: { reviewedAt: "desc" },
      select: {
        id: true,
        decision: true,
        score: true,
        notes: true,
        reviewedAt: true,
        vacancy: {
          select: {
            id: true,
            title: true,
            company: true,
          },
        },
      },
    }),

    prisma.applicationEvent.findMany({
      take: safeLimit,
      orderBy: { occurredAt: "desc" },
      select: {
        id: true,
        fromStatus: true,
        toStatus: true,
        note: true,
        occurredAt: true,
        application: {
          select: {
            vacancy: {
              select: {
                id: true,
                title: true,
                company: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const events = [
    ...collectionRuns.map((item) => ({
      id: item.id,
      type: "COLLECTION" as const,
      date: item.startedAt,
      data: item,
    })),

    ...analyses.map((item) => ({
      id: item.id,
      type: "AI_ANALYSIS" as const,
      date: item.createdAt,
      data: item,
    })),

    ...reviews.map((item) => ({
      id: item.id,
      type: "HUMAN_REVIEW" as const,
      date: item.reviewedAt,
      data: item,
    })),

    ...applicationEvents.map((item) => ({
      id: item.id,
      type: "APPLICATION_STATUS_CHANGED" as const,
      date: item.occurredAt,
      data: item,
    })),
  ];

  events.sort(
    (a, b) => b.date.getTime() - a.date.getTime(),
  );

  return events.slice(0, safeLimit);
}