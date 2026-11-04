import { collectHHVacancies } from "./jobs/collector.js";
import { createBoss } from "./queue/boss.js";
import {
  COLLECT_VACANCIES_QUEUE,
  type CollectVacanciesJobData,
} from "./queue/tasks.js";

async function main() {
  const boss = createBoss();

  await boss.start();

  await boss.createQueue(COLLECT_VACANCIES_QUEUE);

  await boss.work<CollectVacanciesJobData>(
    COLLECT_VACANCIES_QUEUE,
    async ([job]) => {
      console.log(`[Worker] Начинаем сбор. Job ID: ${job.id}`);

      const result = await collectHHVacancies(job.data);

      console.log("[Worker] Сбор завершён:");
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
