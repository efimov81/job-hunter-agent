
import { createBoss } from "./queue/boss.js";
import {
  COLLECT_VACANCIES_QUEUE,
  defaultCollectionOptions,
} from "./queue/tasks.js";

async function main() {
  const boss = createBoss();

  try {
    await boss.start();

    await boss.createQueue(COLLECT_VACANCIES_QUEUE);

    const jobId = await boss.send(
      COLLECT_VACANCIES_QUEUE,
      defaultCollectionOptions,
      {
        retryLimit: 2,
        retryDelay: 60,
        retryBackoff: true,
      },
    );

    if (!jobId) {
      throw new Error("Не удалось поставить задачу в очередь");
    }

    console.log("Задача поставлена в очередь.");
    console.log("Job ID:", jobId);
  } finally {
    await boss.stop();
  }
}

main().catch((error) => {
  console.error("Ошибка постановки задачи:", error);
  process.exitCode = 1;
});
