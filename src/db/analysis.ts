
import {
  and,
  avg,
  count,
  desc,
  eq,
  isNotNull,
} from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  aiAnalysisRun,
  candidateProfileVersion,
  vacancy,
} from "./schema/schema.js";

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

function validateScore(score: number) {
  if (
    !Number.isInteger(score) ||
    score < 0 ||
    score > 100
  ) {
    throw new Error("Score must be an integer from 0 to 100");
  }
}

function createRawOutput(analysis: VacancyAnalysis) {
  return {
    score: analysis.score,
    recommendation: analysis.recommendation,
    reasons: analysis.reasons,
    risks: analysis.risks,
    missingSkills: analysis.missingSkills,
    summary: analysis.summary,
  };
}

async function getLatestProfileVersion() {
  const [profileVersion] = await db
    .select()
    .from(candidateProfileVersion)
    .orderBy(desc(candidateProfileVersion.version))
    .limit(1);

  return profileVersion ?? null;
}

export async function saveVacancyAnalysis(analysis: VacancyAnalysis) {
  validateScore(analysis.score);

  const profileVersion = await getLatestProfileVersion();
  const now = new Date();

  const [result] = await db
    .insert(aiAnalysisRun)
    .values({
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

      reasons: analysis.reasons,
      risks: analysis.risks,
      missingSkills: analysis.missingSkills,
      rawOutput: createRawOutput(analysis),

      startedAt: now,
      completedAt: now,
    })
    .returning();

  if (!result) {
    throw new Error("Failed to save vacancy analysis");
  }

  return {
    success: true,
    analysisId: result.id,
    vacancyId: result.vacancyId,
    profileVersion: profileVersion?.version ?? null,
  };
}

export async function getVacancyAnalysisStats() {
  const stats = await db
    .select({
      recommendation: aiAnalysisRun.recommendation,
      count: count(),
      averageScore: avg(aiAnalysisRun.score),
    })
    .from(aiAnalysisRun)
    .where(isNotNull(aiAnalysisRun.recommendation))
    .groupBy(aiAnalysisRun.recommendation);

  return stats.map((item) => ({
    recommendation: item.recommendation,
    count: item.count,
    averageScore: item.averageScore
      ? Number(Number(item.averageScore).toFixed(1))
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
  const profileVersion = await getLatestProfileVersion();

  // Если это повторная попытка — используем существующую запись.
  const [queuedRun] = await db
    .select()
    .from(aiAnalysisRun)
    .where(
      and(
        eq(aiAnalysisRun.vacancyId, params.vacancyId),
        eq(aiAnalysisRun.agentKey, params.agentKey),
        eq(aiAnalysisRun.status, "QUEUED"),
      ),
    )
    .orderBy(desc(aiAnalysisRun.createdAt))
    .limit(1);

  const matchingQueuedRun = queuedRun
    ? queuedRun.agentKey === params.agentKey &&
      queuedRun.status === "QUEUED"
      ? queuedRun
      : null
    : null;

  if (matchingQueuedRun) {
    const [run] = await db
      .update(aiAnalysisRun)
      .set({
        status: "RUNNING",
        provider: params.provider,
        model: params.model,
        promptVersion: params.promptVersion,
        profileVersionId: profileVersion?.id ?? null,
        startedAt: new Date(),
        completedAt: null,
        error: null,
      })
      .where(eq(aiAnalysisRun.id, matchingQueuedRun.id))
      .returning();

    if (!run) {
      throw new Error("Failed to restart vacancy analysis");
    }

    return {
      id: run.id,
      profileVersion: profileVersion?.version ?? null,
    };
  }

  const [run] = await db
    .insert(aiAnalysisRun)
    .values({
      vacancyId: params.vacancyId,
      profileVersionId: profileVersion?.id ?? null,

      agentKey: params.agentKey,
      provider: params.provider,
      model: params.model,
      promptVersion: params.promptVersion,

      status: "RUNNING",
      startedAt: new Date(),
    })
    .returning({
      id: aiAnalysisRun.id,
    });

  if (!run) {
    throw new Error("Failed to create vacancy analysis run");
  }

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

  validateScore(analysis.score);

  const [result] = await db
    .update(aiAnalysisRun)
    .set({
      status: "COMPLETED",
      provider: analysis.provider,
      model: analysis.model,
      promptVersion: analysis.promptVersion,
      recommendation: recommendationMap[analysis.recommendation],
      score: analysis.score,
      summary: analysis.summary,

      reasons: analysis.reasons,
      risks: analysis.risks,
      missingSkills: analysis.missingSkills,
      rawOutput: createRawOutput(analysis),

      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      totalTokens: params.totalTokens,
      durationMs: params.durationMs,

      completedAt: new Date(),
    })
    .where(eq(aiAnalysisRun.id, params.runId))
    .returning({
      id: aiAnalysisRun.id,
      vacancyId: aiAnalysisRun.vacancyId,
    });

  if (!result) {
    throw new Error("Analysis run not found");
  }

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

  const [result] = await db
    .update(aiAnalysisRun)
    .set({
      status: "FAILED",
      error: message,
      completedAt: new Date(),
    })
    .where(eq(aiAnalysisRun.id, runId))
    .returning({
      id: aiAnalysisRun.id,
    });

  if (!result) {
    throw new Error("Analysis run not found");
  }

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

  const [result] = await db
    .update(aiAnalysisRun)
    .set({
      status: "QUEUED",
      error: message,
      completedAt: null,
    })
    .where(eq(aiAnalysisRun.id, runId))
    .returning({
      id: aiAnalysisRun.id,
    });

  if (!result) {
    throw new Error("Analysis run not found");
  }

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

  const [totalResult, analyses] = await Promise.all([
    db
      .select({ count: count() })
      .from(aiAnalysisRun),

    db
      .select({
        id: aiAnalysisRun.id,
        vacancyId: aiAnalysisRun.vacancyId,
        agentKey: aiAnalysisRun.agentKey,
        provider: aiAnalysisRun.provider,
        model: aiAnalysisRun.model,
        promptVersion: aiAnalysisRun.promptVersion,
        status: aiAnalysisRun.status,
        recommendation: aiAnalysisRun.recommendation,
        score: aiAnalysisRun.score,
        summary: aiAnalysisRun.summary,
        reasons: aiAnalysisRun.reasons,
        risks: aiAnalysisRun.risks,
        missingSkills: aiAnalysisRun.missingSkills,
        inputTokens: aiAnalysisRun.inputTokens,
        outputTokens: aiAnalysisRun.outputTokens,
        totalTokens: aiAnalysisRun.totalTokens,
        durationMs: aiAnalysisRun.durationMs,
        error: aiAnalysisRun.error,
        startedAt: aiAnalysisRun.startedAt,
        completedAt: aiAnalysisRun.completedAt,
        createdAt: aiAnalysisRun.createdAt,

        relatedVacancyId: vacancy.id,
        vacancyTitle: vacancy.title,
        vacancyCompany: vacancy.company,
        vacancyUrl: vacancy.url,
      })
      .from(aiAnalysisRun)
      .leftJoin(vacancy, eq(aiAnalysisRun.vacancyId, vacancy.id))
      .orderBy(desc(aiAnalysisRun.createdAt))
      .limit(safeLimit)
      .offset(skip),
  ]);

  const total = totalResult[0]?.count ?? 0;

  return {
    items: analyses.map((item) => ({
      id: item.id,
      vacancyId: item.vacancyId,
      agentKey: item.agentKey,
      provider: item.provider,
      model: item.model,
      promptVersion: item.promptVersion,
      status: item.status,
      recommendation: item.recommendation,
      score: item.score,
      summary: item.summary,
      reasons: item.reasons,
      risks: item.risks,
      missingSkills: item.missingSkills,
      inputTokens: item.inputTokens,
      outputTokens: item.outputTokens,
      totalTokens: item.totalTokens,
      durationMs: item.durationMs,
      error: item.error,
      startedAt: item.startedAt,
      completedAt: item.completedAt,
      createdAt: item.createdAt,
      vacancy: item.relatedVacancyId
        ? {
          id: item.relatedVacancyId,
          title: item.vacancyTitle,
          company: item.vacancyCompany,
          url: item.vacancyUrl,
        }
        : null,
    })),

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

export async function getAnalysisById(id: string) {
  const [result] = await db
    .select({
      id: aiAnalysisRun.id,
      vacancyId: aiAnalysisRun.vacancyId,
      profileVersionId: aiAnalysisRun.profileVersionId,
      agentKey: aiAnalysisRun.agentKey,
      provider: aiAnalysisRun.provider,
      model: aiAnalysisRun.model,
      promptVersion: aiAnalysisRun.promptVersion,
      status: aiAnalysisRun.status,
      recommendation: aiAnalysisRun.recommendation,
      score: aiAnalysisRun.score,
      summary: aiAnalysisRun.summary,
      reasons: aiAnalysisRun.reasons,
      risks: aiAnalysisRun.risks,
      missingSkills: aiAnalysisRun.missingSkills,
      rawOutput: aiAnalysisRun.rawOutput,
      inputTokens: aiAnalysisRun.inputTokens,
      outputTokens: aiAnalysisRun.outputTokens,
      totalTokens: aiAnalysisRun.totalTokens,
      durationMs: aiAnalysisRun.durationMs,
      error: aiAnalysisRun.error,
      startedAt: aiAnalysisRun.startedAt,
      completedAt: aiAnalysisRun.completedAt,
      createdAt: aiAnalysisRun.createdAt,

      relatedVacancyId: vacancy.id,
      sourceId: vacancy.sourceId,
      vacancyUrl: vacancy.url,
      vacancyTitle: vacancy.title,
      vacancyCompany: vacancy.company,
      salary: vacancy.salary,
      area: vacancy.area,
      workFormat: vacancy.workFormat,
      publishedAt: vacancy.publishedAt,
      description: vacancy.description,

      relatedProfileVersionId: candidateProfileVersion.id,
      profileVersion: candidateProfileVersion.version,
      profileLabel: candidateProfileVersion.label,
      profileCreatedAt: candidateProfileVersion.createdAt,
    })
    .from(aiAnalysisRun)
    .leftJoin(vacancy, eq(aiAnalysisRun.vacancyId, vacancy.id))
    .leftJoin(
      candidateProfileVersion,
      eq(aiAnalysisRun.profileVersionId, candidateProfileVersion.id),
    )
    .where(eq(aiAnalysisRun.id, id))
    .limit(1);

  if (!result) {
    return null;
  }

  return {
    id: result.id,
    vacancyId: result.vacancyId,
    profileVersionId: result.profileVersionId,
    agentKey: result.agentKey,
    provider: result.provider,
    model: result.model,
    promptVersion: result.promptVersion,
    status: result.status,
    recommendation: result.recommendation,
    score: result.score,
    summary: result.summary,
    reasons: result.reasons,
    risks: result.risks,
    missingSkills: result.missingSkills,
    rawOutput: result.rawOutput,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    totalTokens: result.totalTokens,
    durationMs: result.durationMs,
    error: result.error,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
    createdAt: result.createdAt,

    vacancy: result.relatedVacancyId
      ? {
        id: result.relatedVacancyId,
        sourceId: result.sourceId,
        url: result.vacancyUrl,
        title: result.vacancyTitle,
        company: result.vacancyCompany,
        salary: result.salary,
        area: result.area,
        workFormat: result.workFormat,
        publishedAt: result.publishedAt,
        description: result.description,
      }
      : null,

    profileVersion: result.relatedProfileVersionId
      ? {
        id: result.relatedProfileVersionId,
        version: result.profileVersion,
        label: result.profileLabel,
        createdAt: result.profileCreatedAt,
      }
      : null,
  };
}

export async function getVacancyAnalyses(
  vacancyId: string,
  page = 1,
  limit = 10,
) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const skip = (safePage - 1) * safeLimit;

  const [totalResult, analyses] = await Promise.all([
    db
      .select({ count: count() })
      .from(aiAnalysisRun)
      .where(eq(aiAnalysisRun.vacancyId, vacancyId)),

    db
      .select({
        id: aiAnalysisRun.id,
        agentKey: aiAnalysisRun.agentKey,
        provider: aiAnalysisRun.provider,
        model: aiAnalysisRun.model,
        promptVersion: aiAnalysisRun.promptVersion,
        status: aiAnalysisRun.status,
        recommendation: aiAnalysisRun.recommendation,
        score: aiAnalysisRun.score,
        reasons: aiAnalysisRun.reasons,
        risks: aiAnalysisRun.risks,
        missingSkills: aiAnalysisRun.missingSkills,
        summary: aiAnalysisRun.summary,
        inputTokens: aiAnalysisRun.inputTokens,
        outputTokens: aiAnalysisRun.outputTokens,
        totalTokens: aiAnalysisRun.totalTokens,
        durationMs: aiAnalysisRun.durationMs,
        error: aiAnalysisRun.error,
        startedAt: aiAnalysisRun.startedAt,
        completedAt: aiAnalysisRun.completedAt,
        createdAt: aiAnalysisRun.createdAt,
      })
      .from(aiAnalysisRun)
      .where(eq(aiAnalysisRun.vacancyId, vacancyId))
      .orderBy(desc(aiAnalysisRun.createdAt))
      .limit(safeLimit)
      .offset(skip),
  ]);

  const total = totalResult[0]?.count ?? 0;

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
