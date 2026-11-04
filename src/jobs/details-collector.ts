import { getVacancyDetails } from "./hh.js";

import {
  getPendingVacancies,
  saveVacancyDetails,
  markVacancyFetchFailed,
  getVacancyStats,
} from "../db/vacancies.js";

import { prisma } from "../db/prisma.js";

interface DetailsCollectorOptions {
  runId: string;
  detailsLimit?: number;
}

export async function collectVacancyDetails({
  runId,
  detailsLimit = 10,
}: DetailsCollectorOptions) {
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

  await prisma.collectionRun.update({
    where: { id: runId },
    data: {
      status: "COMPLETED",
      collectedCount: collected,
      failedCount: failed,
      finishedAt: new Date(),
    },
  });

  return {
    runId,
    attempted: pending.length,
    collected,
    failed,
    remaining: (await getPendingVacancies(1000)).length,
    stats: await getVacancyStats(),
  };
}