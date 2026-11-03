
import db from "./database.js";

export interface VacancyAnalysis {
  vacancyId: string;
  score: number;
  recommendation: "apply" | "consider" | "skip";
  reasons: string[];
  risks: string[];
  missingSkills: string[];
  summary: string;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS vacancy_analyses (
    vacancy_id TEXT PRIMARY KEY,
    score INTEGER NOT NULL,
    recommendation TEXT NOT NULL,
    reasons TEXT NOT NULL DEFAULT '[]',
    risks TEXT NOT NULL DEFAULT '[]',
    missing_skills TEXT NOT NULL DEFAULT '[]',
    summary TEXT NOT NULL DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vacancy_id) REFERENCES vacancies(id)
      ON DELETE CASCADE
  );
`);

export function saveVacancyAnalysis(analysis: VacancyAnalysis) {
  if (!Number.isInteger(analysis.score) ||
      analysis.score < 0 ||
      analysis.score > 100) {
    throw new Error("Score must be an integer from 0 to 100");
  }

  if (!["apply", "consider", "skip"].includes(analysis.recommendation)) {
    throw new Error("Invalid recommendation");
  }

  const vacancy = db.prepare(
    "SELECT id FROM vacancies WHERE id = ?",
  ).get(analysis.vacancyId);

  if (!vacancy) {
    throw new Error(`Vacancy ${analysis.vacancyId} not found`);
  }

  db.prepare(`
    INSERT INTO vacancy_analyses (
      vacancy_id, score, recommendation,
      reasons, risks, missing_skills, summary
    )
    VALUES (
      @vacancyId, @score, @recommendation,
      @reasons, @risks, @missingSkills, @summary
    )
    ON CONFLICT(vacancy_id) DO UPDATE SET
      score = excluded.score,
      recommendation = excluded.recommendation,
      reasons = excluded.reasons,
      risks = excluded.risks,
      missing_skills = excluded.missing_skills,
      summary = excluded.summary,
      updated_at = CURRENT_TIMESTAMP
  `).run({
    ...analysis,
    reasons: JSON.stringify(analysis.reasons),
    risks: JSON.stringify(analysis.risks),
    missingSkills: JSON.stringify(analysis.missingSkills),
  });

  db.prepare(`
    UPDATE vacancies
    SET analyzed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(analysis.vacancyId);

  return { success: true, vacancyId: analysis.vacancyId };
}

export function getVacancyAnalysisStats() {
  return db.prepare(`
    SELECT
      recommendation,
      COUNT(*) AS count,
      ROUND(AVG(score), 1) AS average_score
    FROM vacancy_analyses
    GROUP BY recommendation
  `).all();
}
