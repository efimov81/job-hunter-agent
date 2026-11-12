
import { desc, eq } from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  collectionRun,
  searchScenario,
  aiAnalysisRun,
  vacancy,
  humanReview,
  applicationEvent,
  application,
} from "./schema/schema.js";

export async function getHistory(limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);

  const [
    collectionRuns,
    aiRuns,
    humanReviews,
    applicationEvents,
  ] = await Promise.all([
    db
      .select({
        id: collectionRun.id,
        status: collectionRun.status,
        searchedCount: collectionRun.searchedCount,
        foundCount: collectionRun.foundCount,
        collectedCount: collectionRun.collectedCount,
        failedCount: collectionRun.failedCount,
        startedAt: collectionRun.startedAt,
        finishedAt: collectionRun.finishedAt,
        scenarioName: searchScenario.name,
      })
      .from(collectionRun)
      .leftJoin(
        searchScenario,
        eq(collectionRun.scenarioId, searchScenario.id),
      )
      .orderBy(desc(collectionRun.startedAt))
      .limit(safeLimit),

    db
      .select({
        id: aiAnalysisRun.id,
        status: aiAnalysisRun.status,
        recommendation: aiAnalysisRun.recommendation,
        score: aiAnalysisRun.score,
        createdAt: aiAnalysisRun.createdAt,
        completedAt: aiAnalysisRun.completedAt,
        vacancyId: vacancy.id,
        vacancyTitle: vacancy.title,
        vacancyCompany: vacancy.company,
      })
      .from(aiAnalysisRun)
      .leftJoin(
        vacancy,
        eq(aiAnalysisRun.vacancyId, vacancy.id),
      )
      .orderBy(desc(aiAnalysisRun.createdAt))
      .limit(safeLimit),

    db
      .select({
        id: humanReview.id,
        decision: humanReview.decision,
        score: humanReview.score,
        notes: humanReview.notes,
        reviewedAt: humanReview.reviewedAt,
        vacancyId: vacancy.id,
        vacancyTitle: vacancy.title,
        vacancyCompany: vacancy.company,
      })
      .from(humanReview)
      .leftJoin(
        vacancy,
        eq(humanReview.vacancyId, vacancy.id),
      )
      .orderBy(desc(humanReview.reviewedAt))
      .limit(safeLimit),

    db
      .select({
        id: applicationEvent.id,
        fromStatus: applicationEvent.fromStatus,
        toStatus: applicationEvent.toStatus,
        note: applicationEvent.note,
        occurredAt: applicationEvent.occurredAt,
        vacancyId: vacancy.id,
        vacancyTitle: vacancy.title,
        vacancyCompany: vacancy.company,
      })
      .from(applicationEvent)
      .leftJoin(
        application,
        eq(applicationEvent.applicationId, application.id),
      )
      .leftJoin(
        vacancy,
        eq(application.vacancyId, vacancy.id),
      )
      .orderBy(desc(applicationEvent.occurredAt))
      .limit(safeLimit),
  ]);

  const events = [
    ...collectionRuns.map((item) => ({
      type: "COLLECTION" as const,
      date: item.startedAt,
      data: {
        id: item.id,
        status: item.status,
        searchedCount: item.searchedCount,
        foundCount: item.foundCount,
        collectedCount: item.collectedCount,
        failedCount: item.failedCount,
        startedAt: item.startedAt,
        finishedAt: item.finishedAt,
        scenario: item.scenarioName
          ? { name: item.scenarioName }
          : null,
      },
    })),

    ...aiRuns.map((item) => ({
      type: "AI_ANALYSIS" as const,
      date: item.createdAt,
      data: {
        id: item.id,
        status: item.status,
        recommendation: item.recommendation,
        score: item.score,
        createdAt: item.createdAt,
        completedAt: item.completedAt,
        vacancy: item.vacancyId
          ? {
              id: item.vacancyId,
              title: item.vacancyTitle,
              company: item.vacancyCompany,
            }
          : null,
      },
    })),

    ...humanReviews.map((item) => ({
      type: "HUMAN_REVIEW" as const,
      date: item.reviewedAt,
      data: {
        id: item.id,
        decision: item.decision,
        score: item.score,
        notes: item.notes,
        reviewedAt: item.reviewedAt,
        vacancy: item.vacancyId
          ? {
              id: item.vacancyId,
              title: item.vacancyTitle,
              company: item.vacancyCompany,
            }
          : null,
      },
    })),

    ...applicationEvents.map((item) => ({
      type: "APPLICATION_STATUS_CHANGED" as const,
      date: item.occurredAt,
      data: {
        id: item.id,
        fromStatus: item.fromStatus,
        toStatus: item.toStatus,
        note: item.note,
        occurredAt: item.occurredAt,
        application: {
          vacancy: item.vacancyId
            ? {
                id: item.vacancyId,
                title: item.vacancyTitle,
                company: item.vacancyCompany,
              }
            : null,
        },
      },
    })),
  ];

  return events
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, safeLimit);
}
