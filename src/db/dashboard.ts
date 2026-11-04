import { prisma } from "./prisma.js";

export async function getDashboardStats() {
  const [
    totalVacancies,
    vacanciesByStatus,
    totalAnalyses,
    analysesByStatus,
    analysesByRecommendation,
    averageScore,
  ] = await Promise.all([
    prisma.vacancy.count(),

    prisma.vacancy.groupBy({
      by: ["collectionStatus"],
      _count: {
        _all: true,
      },
    }),

    prisma.aiAnalysisRun.count(),

    prisma.aiAnalysisRun.groupBy({
      by: ["status"],
      _count: {
        _all: true,
      },
    }),

    prisma.aiAnalysisRun.groupBy({
      by: ["recommendation"],
      _count: {
        _all: true,
      },
    }),

    prisma.aiAnalysisRun.aggregate({
      where: {
        status: "COMPLETED",
        score: {
          not: null,
        },
      },
      _avg: {
        score: true,
      },
    }),
  ]);

  return {
    vacancies: {
      total: totalVacancies,
      byStatus: vacanciesByStatus.map((item) => ({
        status: item.collectionStatus,
        count: item._count._all,
      })),
    },

    analyses: {
      total: totalAnalyses,

      byStatus: analysesByStatus.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),

      byRecommendation: analysesByRecommendation.map((item) => ({
        recommendation: item.recommendation,
        count: item._count._all,
      })),

      averageScore: averageScore._avg.score,
    },
  };
}