
import { getVacancyDetails } from "./hh.js";

import {
  getPendingVacancies,
  saveVacancyDetails,
  markVacancyFetchFailed,
  getVacancyStats,
} from "../db/vacancies.js";

import { prisma } from "../db/prisma.js";

interface DetailsCollectorOptions {
  detailsLimit?: number;
  runId?: string;
}

export async function collectVacancyDetails({
  detailsLimit = 10,
  runId,
}: DetailsCollectorOptions = {}) {
  const pending = await getPendingVacancies(detailsLimit, runId);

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

  // Сохраняем результаты обработки для конкретного запуска.
  if (runId) {
    await prisma.collectionRun.update({
      where: { id: runId },
      data: {
        collectedCount: collected,
        failedCount: failed,
      },
    });
  }

  return {
    runId,
    attempted: pending.length,
    collected,
    failed,
    remaining: (await getPendingVacancies(1000)).length,
    stats: await getVacancyStats(),
  };
}
