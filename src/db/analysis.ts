
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";

export type VacancyAnalysis = {
  vacancyId: string;
  agentKey: string;
  provider: string;
  model: string;
  promptVersion: string;
  score: number;
  recommendation: "apply" | "consider" | "skip";
  reasons: string[];
  risks: string[];
  missingSkills: string[];
  summary: string;
};

const recommendationMap = {
  apply: "APPLY",
  consider: "CONSIDER",
  skip: "SKIP",
} as const;

export async function saveVacancyAnalysis(analysis: VacancyAnalysis) {
  if (
    !Number.isInteger(analysis.score) ||
    analysis.score < 0 ||
    analysis.score > 100
  ) {
    throw new Error("Score must be an integer from 0 to 100");
  }

  const profileVersion = await prisma.candidateProfileVersion.findFirst({
    orderBy: { version: "desc" },
  });

  const now = new Date();

  const result = await prisma.aiAnalysisRun.create({
    data: {
      vacancyId: analysis.vacancyId,
      profileVersionId: profileVersion?.id ?? null,

      agentKey: analysis.agentKey,
      provider: analysis.provider,
      model: analysis.model,
      promptVersion: analysis.promptVersion,

      status: "COMPLETED",
      recommendation: recommendationMap[analysis.recommendation],
      score: analysis.score,
      summary: analysis.summary,

      reasons: analysis.reasons as Prisma.InputJsonValue,
      risks: analysis.risks as Prisma.InputJsonValue,
      missingSkills: analysis.missingSkills as Prisma.InputJsonValue,

      rawOutput: {
        score: analysis.score,
        recommendation: analysis.recommendation,
        reasons: analysis.reasons,
        risks: analysis.risks,
        missingSkills: analysis.missingSkills,
        summary: analysis.summary,
      } as Prisma.InputJsonValue,

      startedAt: now,
      completedAt: now,
    },
  });

  return {
    success: true,
    analysisId: result.id,
    vacancyId: result.vacancyId,
    profileVersion: profileVersion?.version ?? null,
  };
}

export async function getVacancyAnalysisStats() {
  const stats = await prisma.aiAnalysisRun.groupBy({
    by: ["recommendation"],
    where: {
      recommendation: { not: null },
    },
    _count: {
      _all: true,
    },
    _avg: {
      score: true,
    },
  });

  return stats.map((item) => ({
    recommendation: item.recommendation,
    count: item._count._all,
    averageScore: item._avg.score
      ? Number(item._avg.score.toFixed(1))
      : null,
  }));
}

export async function createVacancyAnalysisRun(params: {
  vacancyId: string;
  agentKey: string;
  provider: string;
  model: string;
  promptVersion: string;
}) {
  const profileVersion = await prisma.candidateProfileVersion.findFirst({
    orderBy: { version: "desc" },
  });

  // Если это повторная попытка — используем существующую запись.
  const queuedRun = await prisma.aiAnalysisRun.findFirst({
    where: {
      vacancyId: params.vacancyId,
      agentKey: params.agentKey,
      status: "QUEUED",
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  if (queuedRun) {
    const run = await prisma.aiAnalysisRun.update({
      where: { id: queuedRun.id },
      data: {
        status: "RUNNING",
        provider: params.provider,
        model: params.model,
        promptVersion: params.promptVersion,
        profileVersionId: profileVersion?.id ?? null,
        startedAt: new Date(),
        completedAt: null,
        error: null,
      },
    });

    return {
      id: run.id,
      profileVersion: profileVersion?.version ?? null,
    };
  }

  const run = await prisma.aiAnalysisRun.create({
    data: {
      vacancyId: params.vacancyId,
      profileVersionId: profileVersion?.id ?? null,

      agentKey: params.agentKey,
      provider: params.provider,
      model: params.model,
      promptVersion: params.promptVersion,

      status: "RUNNING",
      startedAt: new Date(),
    },
  });

  return {
    id: run.id,
    profileVersion: profileVersion?.version ?? null,
  };
}

export async function completeVacancyAnalysis(params: {
  runId: string;
  analysis: VacancyAnalysis;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  durationMs: number;
}) {
  const { analysis } = params;

  if (
    !Number.isInteger(analysis.score) ||
    analysis.score < 0 ||
    analysis.score > 100
  ) {
    throw new Error("Score must be an integer from 0 to 100");
  }

  const result = await prisma.aiAnalysisRun.update({
    where: { id: params.runId },
    data: {
      status: "COMPLETED",
      provider: analysis.provider,
      model: analysis.model,
      promptVersion: analysis.promptVersion,
      recommendation: recommendationMap[analysis.recommendation],
      score: analysis.score,
      summary: analysis.summary,

      reasons: analysis.reasons as Prisma.InputJsonValue,
      risks: analysis.risks as Prisma.InputJsonValue,
      missingSkills: analysis.missingSkills as Prisma.InputJsonValue,

      rawOutput: {
        score: analysis.score,
        recommendation: analysis.recommendation,
        summary: analysis.summary,
        reasons: analysis.reasons,
        risks: analysis.risks,
        missingSkills: analysis.missingSkills,
      } as Prisma.InputJsonValue,

      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      totalTokens: params.totalTokens,
      durationMs: params.durationMs,

      completedAt: new Date(),
    },
  });

  return {
    success: true,
    analysisId: result.id,
    vacancyId: result.vacancyId,
  };
}

export async function failVacancyAnalysis(
  runId: string,
  error: unknown,
) {
  const message =
    error instanceof Error
      ? error.message
      : String(error);

  const result = await prisma.aiAnalysisRun.update({
    where: { id: runId },
    data: {
      status: "FAILED",
      error: message,
      completedAt: new Date(),
    },
  });

  return {
    success: false,
    analysisId: result.id,
    error: message,
  };
}

export async function retryVacancyAnalysis(
  runId: string,
  error: unknown,
) {
  const message =
    error instanceof Error
      ? error.message
      : String(error);

  const result = await prisma.aiAnalysisRun.update({
    where: { id: runId },
    data: {
      status: "QUEUED",
      error: message,
      completedAt: null,
    },
  });

  return {
    success: true,
    analysisId: result.id,
    error: message,
  };
}

export async function getAnalyses(page = 1, limit = 20) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const skip = (safePage - 1) * safeLimit;

  const [total, analyses] = await Promise.all([
    prisma.aiAnalysisRun.count(),

    prisma.aiAnalysisRun.findMany({
      skip,
      take: safeLimit,

      orderBy: {
        createdAt: "desc",
      },

      select: {
        id: true,
        vacancyId: true,
        agentKey: true,
        provider: true,
        model: true,
        promptVersion: true,
        status: true,
        recommendation: true,
        score: true,
        summary: true,
        reasons: true,
        risks: true,
        missingSkills: true,
        inputTokens: true,
        outputTokens: true,
        totalTokens: true,
        durationMs: true,
        error: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,

        vacancy: {
          select: {
            id: true,
            title: true,
            company: true,
            url: true,
          },
        },
      },
    }),
  ]);

  return {
    items: analyses,

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

export async function getAnalysisById(id: string) {
  return prisma.aiAnalysisRun.findUnique({
    where: { id },

    include: {
      vacancy: {
        select: {
          id: true,
          sourceId: true,
          url: true,
          title: true,
          company: true,
          salary: true,
          area: true,
          workFormat: true,
          publishedAt: true,
          description: true,
        },
      },

      profileVersion: {
        select: {
          id: true,
          version: true,
          label: true,
          createdAt: true,
        },
      },
    },
  });
}

export async function getVacancyAnalyses(
  vacancyId: string,
  page = 1,
  limit = 10,
) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const skip = (safePage - 1) * safeLimit;

  const [total, analyses] = await Promise.all([
    prisma.aiAnalysisRun.count({
      where: { vacancyId },
    }),

    prisma.aiAnalysisRun.findMany({
      where: { vacancyId },
      skip,
      take: safeLimit,

      orderBy: {
        createdAt: "desc",
      },

      select: {
        id: true,
        agentKey: true,
        provider: true,
        model: true,
        promptVersion: true,
        status: true,
        recommendation: true,
        score: true,
        reasons: true,
        risks: true,
        missingSkills: true,
        summary: true,
        inputTokens: true,
        outputTokens: true,
        totalTokens: true,
        durationMs: true,
        error: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: analyses,

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}