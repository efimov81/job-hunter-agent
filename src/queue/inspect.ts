import "dotenv/config";
import { PgBoss } from "pg-boss";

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

  try {
    await boss.start();

    console.log("\n=== QUEUES ===");
    console.log(JSON.stringify(await boss.getQueues(), null, 2));

    console.log("\n=== SCHEDULES ===");
    console.log(JSON.stringify(await boss.getSchedules(), null, 2));
  } finally {
    await boss.stop();
  }
}

main().catch(console.error);