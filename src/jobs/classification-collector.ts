import { getVacanciesForClassification } from "../db/vacancies.js";
import { classifyVacancyById } from "../ai/agents/vacancy-classifier/vacancy-classifier.service.js";

const MIN_REQUEST_INTERVAL_MS = 60_000;

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function classifyPendingVacancies() {
  const vacancies = await getVacanciesForClassification();

  let classified = 0;
  let failed = 0;

  for (const [index, vacancy] of vacancies.entries()) {
    const requestStartedAt = Date.now();

    try {
      await classifyVacancyById(vacancy.id);
      classified++;
      console.log(
        `[Classifier] ${index + 1}/${vacancies.length} Классифицирована: ${vacancy.title}`,
      );
    } catch (error) {
      failed++;
      console.error(
        `[Classifier] ${index + 1}/${vacancies.length} Не удалось классифицировать ${vacancy.title}:`,
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      if (index < vacancies.length - 1) {
        const waitMs = Math.max(
          0,
          MIN_REQUEST_INTERVAL_MS - (Date.now() - requestStartedAt),
        );

        if (waitMs > 0) {
          console.log(
            `[Classifier] Пауза ${Math.ceil(waitMs / 1000)} сек. перед следующим запросом.`,
          );
          await delay(waitMs);
        }
      }
    }
  }

  return {
    total: vacancies.length,
    classified,
    failed,
  };
}
