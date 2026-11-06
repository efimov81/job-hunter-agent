import { getVacanciesForAnalysis } from "../db/vacancies.js";
import { analyzeVacancy } from "../ai/agents/job-fit/job-fit.service.js";

export async function collectVacanciesForAnalysis() {
  const [vacancy] = await getVacanciesForAnalysis(1, "job-fit");

  if (!vacancy) {
    return { analyzed: 0, failed: 0 };
  }

  await analyzeVacancy(vacancy.id);

  console.log(`[AI Analysis] Успешно: ${vacancy.title}`);

  return { analyzed: 1, failed: 0 };
}