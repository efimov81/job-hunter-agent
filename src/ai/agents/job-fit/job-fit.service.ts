
import { GroqProvider } from "../../providers/groq.provider.js";
import { analyzeJobFit } from "./job-fit.agent.js";

import { getCandidateProfile } from "../../../db/profile.js";
import {
  createVacancyAnalysisRun,
  completeVacancyAnalysis,
  failVacancyAnalysis,
} from "../../../db/analysis.js";

import { getVacancyById } from "../../../db/vacancies.js";

const AGENT_KEY = "job-fit";
const MODEL = "qwen/qwen3.8-27b";

const apiKey = process.env.API_KEY_GROQ;

if (!apiKey) {
  throw new Error("API_KEY_GROQ is not configured");
}

const provider = new GroqProvider(apiKey);

export async function analyzeVacancy(vacancyId: string) {
  // 1. Получаем исходные данные
  const [vacancy, candidate] = await Promise.all([
    getVacancyById(vacancyId),
    getCandidateProfile(),
  ]);

  // 2. Создаём запись анализа
  const run = await createVacancyAnalysisRun({
    vacancyId,
    agentKey: AGENT_KEY,
    provider: provider.name,
    model: MODEL,
    promptVersion: "1.0.0",
  });

  try {
    // 3. Передаём данные агенту
    const analysis = await analyzeJobFit({
      profile: candidate,
      vacancy: {
        title: vacancy.title,
        company: vacancy.company,
        salary: vacancy.salary,
        workFormat: vacancy.workFormat,
        description: vacancy.description,
      },
      provider,
      model: MODEL,
    });

    // 4. Сохраняем результат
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
    // 5. Фиксируем ошибку, если анализ не удался
    await failVacancyAnalysis(run.id, error);
    throw error;
  }
}
