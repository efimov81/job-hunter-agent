import { createBoss } from "./queue/boss.js";
import {
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
  defaultCollectionOptions,
} from "./queue/tasks.js";

const TIMEZONE = "Asia/Irkutsk";

async function main() {
  const boss = createBoss();

  try {
    await boss.start();

    // Создаём обе очереди, если их ещё нет.
    await boss.createQueue(COLLECT_VACANCIES_QUEUE);
    await boss.createQueue(FETCH_VACANCY_DETAILS_QUEUE);

    // Ежедневный сбор в 14:00 по Иркутску.
    await boss.schedule(
      COLLECT_VACANCIES_QUEUE,
      "0 14 * * *",
      defaultCollectionOptions,
      {
        tz: TIMEZONE,
        key: "daily-14",
        retryLimit: 2,
        retryDelay: 60,
        retryBackoff: true,
        missed: "once",
      },
    );

    // Ежедневный сбор в 21:00 по Иркутску.
    await boss.schedule(
      COLLECT_VACANCIES_QUEUE,
      "0 21 * * *",
      defaultCollectionOptions,
      {
        tz: TIMEZONE,
        key: "daily-21",
        retryLimit: 2,
        retryDelay: 60,
        retryBackoff: true,
        missed: "once",
      },
    );

    // Загрузка описаний каждые 30 минут.
    await boss.schedule(
      FETCH_VACANCY_DETAILS_QUEUE,
      "*/30 * * * *",
      {
        detailsLimit: defaultCollectionOptions.detailsLimit,
      },
      {
        tz: TIMEZONE,
        key: "details-every-30-minutes",
        retryLimit: 2,
        retryDelay: 60,
        retryBackoff: true,
        missed: "once",
      },
    );

    console.log("[Scheduler] Расписание зарегистрировано:");

    for (const queue of [
      COLLECT_VACANCIES_QUEUE,
      FETCH_VACANCY_DETAILS_QUEUE,
    ]) {
      const schedules = await boss.getSchedules(queue);

      for (const schedule of schedules) {
        console.log(
          `  ${queue} | ${schedule.cron} | ${schedule.timezone} | ${schedule.key}`,
        );
      }
    }

    console.log("[Scheduler] Работаю. Ожидаю расписание...");

    const shutdown = async () => {
      console.log("\n[Scheduler] Останавливаюсь...");
      await boss.stop();
    };

    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
  } catch (error) {
    console.error("[Scheduler] Ошибка:", error);
    await boss.stop();
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("[Scheduler] Критическая ошибка:", error);
  process.exitCode = 1;
});