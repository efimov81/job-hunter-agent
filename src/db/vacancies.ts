import db from "./database.js";

export interface VacancyCard {
  id: string;
  url: string;
  title: string | null;
  company: string | null;
  salary: string | null;
  area: string | null;
  workFormat: string | null;
  publishedAt: string | null;
  requirement: string | null;
  responsibility: string | null;
  cardText: string | null;
  matchedQueries: string[];
}


export function saveVacancyCard(vacancy: VacancyCard) {
  const existing = db.prepare(
    "SELECT matched_queries FROM vacancies WHERE id = ?",
  ).get(vacancy.id) as { matched_queries: string } | undefined;

  const previousQueries: string[] = existing
    ? JSON.parse(existing.matched_queries || "[]")
    : [];

  const matchedQueries = [
    ...new Set([...previousQueries, ...vacancy.matchedQueries]),
  ];

  db.prepare(`
    INSERT INTO vacancies (
      id, url, title, company, salary, area,
      work_format, published_at, requirement,
      responsibility, card_text, matched_queries
    )
    VALUES (
      @id, @url, @title, @company, @salary, @area,
      @workFormat, @publishedAt, @requirement,
      @responsibility, @cardText, @matchedQueries
    )
    ON CONFLICT(id) DO UPDATE SET
      url = excluded.url,
      title = COALESCE(excluded.title, vacancies.title),
      company = COALESCE(excluded.company, vacancies.company),
      salary = COALESCE(excluded.salary, vacancies.salary),
      area = COALESCE(excluded.area, vacancies.area),
      work_format = COALESCE(excluded.work_format, vacancies.work_format),
      published_at = COALESCE(excluded.published_at, vacancies.published_at),
      requirement = COALESCE(excluded.requirement, vacancies.requirement),
      responsibility = COALESCE(excluded.responsibility, vacancies.responsibility),
      card_text = COALESCE(excluded.card_text, vacancies.card_text),
      matched_queries = excluded.matched_queries,
      updated_at = CURRENT_TIMESTAMP
  `).run({
    ...vacancy,
    matchedQueries: JSON.stringify(matchedQueries),
  });
}

export function saveVacancyDetails(
  id: string,
  details: {
    title: string;
    company: string;
    salary: string;
    description: string;
  },
) {
  db.prepare(`
    UPDATE vacancies SET
      title = COALESCE(NULLIF(@title, ''), title),
      company = COALESCE(NULLIF(@company, ''), company),
      salary = COALESCE(NULLIF(@salary, ''), salary),
      description = @description,
      status = 'collected',
      fetched_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run({ id, ...details });
}

export function markVacancyFetchFailed(id: string) {
  db.prepare(`
    UPDATE vacancies
    SET status = 'fetch_failed',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(id);
}

export function getPendingVacancies(limit = 20) {
  return db.prepare(`
    SELECT id, url, title
    FROM vacancies
    WHERE status IN ('found', 'fetch_failed')
    ORDER BY created_at ASC
    LIMIT ?
  `).all(limit) as Array<{
    id: string;
    url: string;
    title: string | null;
  }>;
}

export function getVacancyStats() {
  return db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM vacancies
    GROUP BY status
  `).all() as Array<{
    status: string;
    count: number;
  }>;
}

export function getVacanciesForAnalysis(limit = 5) {
  return db.prepare(`
    SELECT
      v.id,
      v.url,
      v.title,
      v.company,
      v.salary,
      v.work_format,
      v.description,
      v.matched_queries
    FROM vacancies v
    LEFT JOIN vacancy_analyses a ON a.vacancy_id = v.id
    WHERE v.status = 'collected'
      AND a.vacancy_id IS NULL
      AND v.description IS NOT NULL
      AND v.description != ''
    ORDER BY v.created_at ASC
    LIMIT ?
  `).all(limit);
}