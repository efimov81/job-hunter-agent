
import { getVacancyDetails } from "./hh.js";

import {
  getPendingVacancies,
  saveVacancyDetails,
  markVacancyFetchFailed,
  getVacancyStats,
} from "../db/vacancies.js";

interface DetailsCollectorOptions {
  detailsLimit?: number;
}

export async function collectVacancyDetails({
  detailsLimit = 10,
}: DetailsCollectorOptions = {}) {
  const pending = await getPendingVacancies(detailsLimit);

  let collected = 0;
  let failed = 0;

  for (const vacancy of pending) {
    try {
      const details = await getVacancyDetails(vacancy.url);

      if (!details.description?.trim()) {
        throw new Error("Vacancy description is empty");
      }

      await saveVacancyDetails(vacancy.id, details);
      collected++;

      console.log(
        `[${collected + failed}/${pending.length}] Сохранена: ${vacancy.title}`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);

      await markVacancyFetchFailed(vacancy.id, message);
      failed++;

      console.error(
        `Не удалось загрузить ${vacancy.url}:`,
        message,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  return {
    attempted: pending.length,
    collected,
    failed,
    remaining: (await getPendingVacancies(1000)).length,
    stats: await getVacancyStats(),
  };
}
