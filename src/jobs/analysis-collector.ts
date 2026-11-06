import { getVacanciesForAnalysis } from "../db/vacancies.js";
import { analyzeVacancy } from "../ai/agents/job-fit/job-fit.service.js";

export async function collectVacanciesForAnalysis(batchSize = 5) {
  let analyzed = 0;
  let failed = 0;

  while (true) {
    const vacancies = await getVacanciesForAnalysis(
      batchSize,
      "job-fit",
    );

    if (vacancies.length === 0) {
      break;
    }

    for (const vacancy of vacancies) {
      try {
        await analyzeVacancy(vacancy.id);
        analyzed++;

        console.log(
          `[AI Analysis] ${analyzed + failed}: Успешно: ${vacancy.title}`,
        );
      } catch (error) {
        failed++;

        const message =
          error instanceof Error ? error.message : String(error);

        console.error(
          `[AI Analysis] Ошибка: ${vacancy.title}: ${message}`,
        );
      }
    }
  }

  return {
    analyzed,
    failed,
  };
}