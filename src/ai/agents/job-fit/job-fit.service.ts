import { ProviderManager } from "../../providers/provider-manager.js";

import { analyzeJobFit } from "./job-fit.agent.js";

import { getCandidateProfile } from "../../../db/profile.js";
import {
  createVacancyAnalysisRun,
  completeVacancyAnalysis,
  failVacancyAnalysis,
  retryVacancyAnalysis,
} from "../../../db/analysis.js";

import { getVacancyById } from "../../../db/vacancies.js";
import { LlmProvidersUnavailableError } from "../../../db/llm-providers.js";

const AGENT_KEY = "job-fit";

const providerManager = new ProviderManager();

export async function analyzeVacancy(vacancyId: string) {
  const [vacancy, candidate] = await Promise.all([
    getVacancyById(vacancyId),
    getCandidateProfile(),
  ]);

  const run = await createVacancyAnalysisRun({
    vacancyId,
    agentKey: AGENT_KEY,
    provider: "pending",
    model: "pending",
    promptVersion: "1.0.0",
  });

  try {
    const analysis = await analyzeJobFit({
      profile: candidate,
      vacancy: {
        title: vacancy.title,
        company: vacancy.company,
        salary: vacancy.salary,
        workFormat: vacancy.workFormat,
        description: vacancy.description,
      },
      providerManager,
    });

    return await completeVacancyAnalysis({
      runId: run.id,
      analysis: {
        vacancyId,
        agentKey: AGENT_KEY,
        provider: analysis.provider,
        model: analysis.model,
        promptVersion: analysis.promptVersion,
        ...analysis.result,
      },
      inputTokens: analysis.usage.inputTokens,
      outputTokens: analysis.usage.outputTokens,
      totalTokens: analysis.usage.totalTokens,
      durationMs: analysis.durationMs,
    });
  } catch (error) {
    if (error instanceof LlmProvidersUnavailableError) {
      await retryVacancyAnalysis(run.id, error);
    } else {
      await failVacancyAnalysis(run.id, error);
    }

    // Обязательно пробрасываем ошибку в pg-boss.
    throw error;
  }
}