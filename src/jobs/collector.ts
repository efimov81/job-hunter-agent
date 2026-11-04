import { searchHHVacanciesBatch } from "./search.js";
import { getVacancyDetails } from "./hh.js";

import {
  saveVacancyCard,
  saveVacancyDetails,
  markVacancyFetchFailed,
  getPendingVacancies,
  getVacancyStats,
} from "../db/vacancies.js";

import { prisma } from "../db/prisma.js";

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
  // 1. Создаём запись о запуске сбора.
  const run = await prisma.collectionRun.create({
    data: {
      status: "RUNNING",
      querySnapshot: {
        queries,
        perQuery,
        detailsLimit,
      },
    },
  });

  let searched = 0;
  let uniqueFound = 0;
  let collected = 0;
  let failed = 0;

  try {
    // 2. Ищем вакансии.
    const searchResult = await searchHHVacanciesBatch({
      queries,
      perQuery,
    });

    searched = searchResult.items.length;
    uniqueFound = searchResult.totalUnique;

    // 3. Сохраняем карточки и связываем их с запуском.
    for (const vacancy of searchResult.items) {
      if (!vacancy.url || !vacancy.title) continue;

      const vacancyId = await saveVacancyCard({
        ...vacancy,
        url: vacancy.url,
        title: vacancy.title,
        workFormat: vacancy.workFormat ?? null,
        cardText: vacancy.cardText ?? null,
      });

      await prisma.collectionResult.upsert({
        where: {
          collectionRunId_vacancyId: {
            collectionRunId: run.id,
            vacancyId,
          },
        },
        create: {
          collectionRunId: run.id,
          vacancyId,
          matchedQueries: vacancy.matchedQueries ?? [],
        },
        update: {
          matchedQueries: vacancy.matchedQueries ?? [],
        },
      });
    }

    // 4. Загружаем полные описания из базы.
    const pending = await getPendingVacancies(detailsLimit);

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

        console.error(`Не удалось загрузить ${vacancy.url}:`, message);
      }

      // Небольшая пауза между страницами.
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }

    // 5. Завершаем запуск и сохраняем статистику.
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        searchedCount: searched,
        foundCount: uniqueFound,
        collectedCount: collected,
        failedCount: failed,
        finishedAt: new Date(),
      },
    });

    return {
      runId: run.id,
      searched,
      uniqueFound,
      collected,
      failed,
      remaining: (await getPendingVacancies(1000)).length,
      stats: await getVacancyStats(),
    };
  } catch (error) {
    // 6. При критической ошибке помечаем запуск как неудачный.
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        searchedCount: searched,
        foundCount: uniqueFound,
        collectedCount: collected,
        failedCount: failed,
        error: error instanceof Error ? error.message : String(error),
        finishedAt: new Date(),
      },
    });

    throw error;
  }
}
