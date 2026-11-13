
import { searchHHVacancies } from "./jobs/search-collector.js";
import { collectVacancyDetails } from "./jobs/details-collector.js";
import { createBoss } from "./queue/boss.js";

import {
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
  type CollectVacanciesJobData,
  type FetchVacancyDetailsJobData,
} from "./queue/tasks.js";

async function main() {
  const boss = createBoss();

  await boss.start();

  await boss.createQueue(COLLECT_VACANCIES_QUEUE);
  await boss.createQueue(FETCH_VACANCY_DETAILS_QUEUE);

  // Поиск вакансий
  await boss.work<CollectVacanciesJobData>(
    COLLECT_VACANCIES_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Поиск. Job ID: ${job.id}`);
      console.log(`[Worker] Запросов: ${job.data.queries.length}`);

      const result = await searchHHVacancies({
        queries: job.data.queries,
        perQuery: job.data.perQuery,
        scenarioId: job.data.scenarioId,
      });

      console.log("[Worker] Поиск завершён:");
      console.log(JSON.stringify(result, null, 2));
    },
  );

  // Загрузка полных описаний
  await boss.work<FetchVacancyDetailsJobData>(
    FETCH_VACANCY_DETAILS_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Загрузка описаний. Job ID: ${job.id}`);

      const result = await collectVacancyDetails({
        detailsLimit: job.data.detailsLimit,
        runId: job.data.runId,
      });

      console.log("[Worker] Загрузка описаний завершена:");
      console.log(JSON.stringify(result, null, 2));
    },
  );

  console.log("[Worker] Запущен. Обрабатываю поиск и загрузку описаний.");

  const shutdown = async () => {
    console.log("\n[Worker] Останавливаюсь...");
    await boss.stop();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

main().catch((error) => {
  console.error("[Worker] Критическая ошибка:", error);
  process.exitCode = 1;
});
