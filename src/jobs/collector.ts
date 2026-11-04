import { searchHHVacanciesBatch } from "./search.js";
import { getVacancyDetails } from "./hh.js";

import {
  saveVacancyCard,
  saveVacancyDetails,
  markVacancyFetchFailed,
  getPendingVacancies,
  getVacancyStats,
} from "../db/vacancies.js";

interface CollectorOptions {
  queries: string[];
  perQuery?: number;
  detailsLimit?: number;
}

export async function collectHHVacancies({
  queries,
  perQuery = 10,
  detailsLimit = 20,
}: CollectorOptions) {
  // 1. Ищем вакансии.
  const searchResult = await searchHHVacanciesBatch({
    queries,
    perQuery,
  });

  // 2. Сохраняем все найденные карточки.
  for (const vacancy of searchResult.items) {
    if (!vacancy.url || !vacancy.title) continue;

    await saveVacancyCard({
      ...vacancy,
      url: vacancy.url,
      title: vacancy.title,
      workFormat: vacancy.workFormat ?? null,
      cardText: vacancy.cardText ?? null,
    });
  }

  // 3. Загружаем полные описания из базы.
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
      await markVacancyFetchFailed(
        vacancy.id,
        error instanceof Error ? error.message : String(error),
      );
      failed++;

      console.error(
        `Не удалось загрузить ${vacancy.url}:`,
        error instanceof Error ? error.message : error,
      );
    }

    // Небольшая пауза между страницами.
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }

  return {
    searched: searchResult.items.length,
    uniqueFound: searchResult.totalUnique,
    collected,
    failed,
    remaining: (await getPendingVacancies(1000)).length,
    stats: await getVacancyStats(),
  };
}