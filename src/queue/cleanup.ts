
import "dotenv/config";
import { PgBoss } from "pg-boss";

const QUEUES = [
  "collect-vacancies",
  "fetch-vacancy-details",
  "analyze-vacancies",
  "sync-gmail",
];

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const boss = new PgBoss({
    connectionString,
    schema: "pgboss",
    schedule: false,
  });

  let started = false;

  try {
    await boss.start();
    started = true;

    const queues = await boss.getQueues();
    const schedules = await boss.getSchedules();

    console.log("=== CURRENT QUEUES ===");

    for (const name of QUEUES) {
      const queue = queues.find((item) => item.name === name);

      console.log(name, queue
        ? {
            queued: queue.queuedCount,
            active: queue.activeCount,
            failed: queue.failedCount,
            total: queue.totalCount,
          }
        : "QUEUE NOT FOUND",
      );
    }

    console.log("\n=== CURRENT SCHEDULES ===");
    console.log(
      JSON.stringify(
        schedules.map(({ name, key, cron, timezone }) => ({
          name,
          key,
          cron,
          timezone,
        })),
        null,
        2,
      ),
    );

    if (process.env.PGBOSS_CLEANUP_CONFIRM !== "YES") {
      console.log("\nDRY RUN: nothing was deleted.");
      console.log("For actual cleanup run with PGBOSS_CLEANUP_CONFIRM=YES");
      return;
    }

    const activeQueues = QUEUES.filter((name) => {
      const queue = queues.find((item) => item.name === name);
      return queue && queue.activeCount > 0;
    });

    if (activeQueues.length > 0) {
      throw new Error(
        `Active jobs detected in: ${activeQueues.join(", ")}. Cleanup aborted.`,
      );
    }

    console.log("\n=== REMOVING SCHEDULES ===");

    for (const name of QUEUES) {
      await boss.unschedule(name);
      console.log(`Schedules removed: ${name}`);
    }

    console.log("\n=== DELETING JOBS ===");

    for (const name of QUEUES) {
      const deleted = await boss.deleteAllJobs(name);
      console.log(`${name}: deleted ${deleted ?? "all"} jobs`);
    }

    console.log("\nCleanup completed.");
  } finally {
    if (started) {
      await boss.stop();
    }
  }
}

main().catch((error) => {
  console.error("Cleanup failed:", error);
  process.exitCode = 1;
});
