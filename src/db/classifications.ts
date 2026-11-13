import {
  desc,
  eq,
} from "drizzle-orm";

import { db } from "./drizzle.js";
import { vacancyClassificationRun } from "./schema/schema.js";
import type { VacancyClassifierResult } from "../ai/agents/vacancy-classifier/vacancy-classifier.schema.js";

export async function createVacancyClassificationRun(params: {
  vacancyId: string;
  provider: string;
  model: string;
  promptVersion: string;
}) {
  const [run] = await db
    .insert(vacancyClassificationRun)
    .values({
      ...params,
      status: "RUNNING",
      startedAt: new Date(),
    })
    .returning({ id: vacancyClassificationRun.id });

  if (!run) {
    throw new Error("Failed to create vacancy classification run");
  }

  return run;
}

export async function completeVacancyClassification(params: {
  runId: string;
  provider: string;
  model: string;
  promptVersion: string;
  result: VacancyClassifierResult;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  durationMs: number;
}) {
  const [run] = await db
    .update(vacancyClassificationRun)
    .set({
      status: "COMPLETED",
      provider: params.provider,
      model: params.model,
      promptVersion: params.promptVersion,
      summary: params.result.summary,
      rawOutput: params.result,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      totalTokens: params.totalTokens,
      durationMs: params.durationMs,
      completedAt: new Date(),
    })
    .where(eq(vacancyClassificationRun.id, params.runId))
    .returning({
      id: vacancyClassificationRun.id,
      vacancyId: vacancyClassificationRun.vacancyId,
    });

  if (!run) {
    throw new Error("Vacancy classification run not found");
  }

  return run;
}

export async function failVacancyClassification(
  runId: string,
  error: unknown,
) {
  const message = error instanceof Error ? error.message : String(error);

  const [run] = await db
    .update(vacancyClassificationRun)
    .set({
      status: "FAILED",
      error: message,
      completedAt: new Date(),
    })
    .where(eq(vacancyClassificationRun.id, runId))
    .returning({ id: vacancyClassificationRun.id });

  if (!run) {
    throw new Error("Vacancy classification run not found");
  }

  return { success: false, classificationId: run.id, error: message };
}

export async function retryVacancyClassification(
  runId: string,
  error: unknown,
) {
  const message = error instanceof Error ? error.message : String(error);

  const [run] = await db
    .update(vacancyClassificationRun)
    .set({
      status: "QUEUED",
      error: message,
      completedAt: null,
    })
    .where(eq(vacancyClassificationRun.id, runId))
    .returning({ id: vacancyClassificationRun.id });

  if (!run) {
    throw new Error("Vacancy classification run not found");
  }

  return { success: true, classificationId: run.id, error: message };
}

export async function getVacancyClassificationRuns(vacancyId: string) {
  return db
    .select()
    .from(vacancyClassificationRun)
    .where(eq(vacancyClassificationRun.vacancyId, vacancyId))
    .orderBy(desc(vacancyClassificationRun.createdAt));
}