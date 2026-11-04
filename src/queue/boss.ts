
import "dotenv/config";
import { PgBoss } from "pg-boss";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

export function createBoss() {
  const boss = new PgBoss({
    connectionString,
    schema: "pgboss",
  });

  boss.on("error", (error) => {
    console.error("[pg-boss] Error:", error);
  });

  return boss;
}
