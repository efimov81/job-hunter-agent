import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve("data");

fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(
  path.join(dataDir, "jobs.sqlite"),
);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS vacancies (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL UNIQUE,

    title TEXT,
    company TEXT,
    salary TEXT,
    area TEXT,
    work_format TEXT,
    published_at TEXT,

    requirement TEXT,
    responsibility TEXT,
    card_text TEXT,
    description TEXT,

    matched_queries TEXT DEFAULT '[]',

    status TEXT DEFAULT 'found',
    fetched_at TEXT,
    analyzed_at TEXT,

    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_vacancies_status
  ON vacancies(status);

  CREATE INDEX IF NOT EXISTS idx_vacancies_fetched
  ON vacancies(fetched_at);
`);

export default db;