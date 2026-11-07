import { searchHHVacancies } from "./jobs/search-collector.js";
import { collectVacancyDetails } from "./jobs/details-collector.js";
import { collectVacanciesForAnalysis } from "./jobs/analysis-collector.js";
import { syncGmailEmails } from "./gmail/sync.js";
import { createBoss } from "./queue/boss.js";

import {
  ANALYZE_VACANCIES_QUEUE,
  AnalyzeVacanciesJobData,
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
  SYNC_GMAIL_QUEUE,
  type CollectVacanciesJobData,
  type FetchVacancyDetailsJobData,
  type SyncGmailJobData,
} from "./queue/tasks.js";

async function main() {
  const boss = createBoss();

  await boss.start();

  await boss.createQueue(COLLECT_VACANCIES_QUEUE);
  await boss.createQueue(FETCH_VACANCY_DETAILS_QUEUE);
  await boss.createQueue(ANALYZE_VACANCIES_QUEUE);
  await boss.createQueue(SYNC_GMAIL_QUEUE);

  // Очередь 1: поиск вакансий.
  await boss.work<CollectVacanciesJobData>(
    COLLECT_VACANCIES_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Поиск. Job ID: ${job.id}`);

      const result = await searchHHVacancies({
        queries: job.data.queries,
        perQuery: job.data.perQuery,
        scenarioId: job.data.scenarioId,
      });

      console.log("[Worker] Поиск завершён:");
      console.log(JSON.stringify(result, null, 2));

      try {
        const detailsJobId = await boss.send(
          FETCH_VACANCY_DETAILS_QUEUE,
          {
            detailsLimit: job.data.detailsLimit,
            runId: result.runId,
          },
          {
            retryLimit: 2,
            retryDelay: 60,
            retryBackoff: true,
          },
        );

        if (detailsJobId) {
          console.log(
            `[Worker] Задача загрузки описаний поставлена: ${detailsJobId}`,
          );
        } else {
          console.log(
            "[Worker] Задача загрузки уже существует или не была поставлена.",
          );
        }
      } catch (error) {
        console.error(
          "[Worker] Поиск завершён, но не удалось поставить загрузку описаний:",
          error,
        );
      }
    },
  );

  // Очередь 2: загрузка полных описаний.
  await boss.work<FetchVacancyDetailsJobData>(
    FETCH_VACANCY_DETAILS_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Загрузка описаний. Job ID: ${job.id}`);

      const result = await collectVacancyDetails(job.data);

      const analysisJobId = await boss.send(
        ANALYZE_VACANCIES_QUEUE,
        {
          batchSize: 5,
        },
        {
          retryLimit: 2,
          retryDelay: 60,
          retryBackoff: true,
        },
      );

      console.log(
        `[Worker] Задача AI-анализа поставлена: ${analysisJobId}`,
      );

      console.log("[Worker] Загрузка описаний завершена:");
      console.log(JSON.stringify(result, null, 2));
    },
  );

  // Очередь 3: AI-анализ вакансий.
  await boss.work<AnalyzeVacanciesJobData>(
    ANALYZE_VACANCIES_QUEUE,
    async ([job]) => {
      console.log(`[Worker] AI-анализ. Job ID: ${job.id}`);

      const result = await collectVacanciesForAnalysis();

      console.log("[Worker] AI-анализ завершён:");
      console.log(JSON.stringify(result, null, 2));
    },
  );

  // Очередь 4: синхронизация Gmail.
  await boss.work<SyncGmailJobData>(
    SYNC_GMAIL_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Синхронизация Gmail. Job ID: ${job.id}`);

      const result = await syncGmailEmails();

      console.log("[Worker] Синхронизация Gmail завершена:");
      console.log(JSON.stringify(result, null, 2));
    },
  );

  console.log("[Worker] Запущен. Ожидаю задачи...");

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