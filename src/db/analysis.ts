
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
