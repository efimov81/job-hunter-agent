
import { and, avg, count, eq, isNotNull } from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  vacancy,
  aiAnalysisRun,
} from "./schema/schema.js";

export async function getDashboardStats() {
  const [
    totalVacancies,
    vacanciesByStatus,
    totalAnalyses,
    analysesByStatus,
    analysesByRecommendation,
    averageScore,
  ] = await Promise.all([
    db
      .select({ count: count() })
      .from(vacancy),

    db
      .select({
        status: vacancy.collectionStatus,
        count: count(),
      })
      .from(vacancy)
      .groupBy(vacancy.collectionStatus),

    db
      .select({ count: count() })
      .from(aiAnalysisRun),

    db
      .select({
        status: aiAnalysisRun.status,
        count: count(),
      })
      .from(aiAnalysisRun)
      .groupBy(aiAnalysisRun.status),

    db
      .select({
        recommendation: aiAnalysisRun.recommendation,
        count: count(),
      })
      .from(aiAnalysisRun)
      .groupBy(aiAnalysisRun.recommendation),

    db
      .select({
        average: avg(aiAnalysisRun.score),
      })
      .from(aiAnalysisRun)
      .where(
        and(
          eq(aiAnalysisRun.status, "COMPLETED"),
          isNotNull(aiAnalysisRun.score),
        ),
      ),
  ]);

  return {
    vacancies: {
      total: totalVacancies[0].count,
      byStatus: vacanciesByStatus,
    },

    analyses: {
      total: totalAnalyses[0].count,
      byStatus: analysesByStatus,
      byRecommendation: analysesByRecommendation,
      averageScore:
        averageScore[0].average === null
          ? null
          : Number(averageScore[0].average),
    },
  };
}
