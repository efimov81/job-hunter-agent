export const COLLECT_VACANCIES_QUEUE = "collect-vacancies";
export const FETCH_VACANCY_DETAILS_QUEUE = "fetch-vacancy-details";
export const ANALYZE_VACANCIES_QUEUE = "analyze-vacancies";

export interface CollectVacanciesJobData {
  queries: string[];
  perQuery: number;
  detailsLimit: number;
  scenarioId?: string;
}

export interface FetchVacancyDetailsJobData {
  detailsLimit: number;
  runId?: string;
}

export interface AnalyzeVacanciesJobData {
  batchSize: number;
}

export const defaultCollectionOptions: CollectVacanciesJobData = {
  queries: [
    "Node.js TypeScript",
    "AI Integration",
    "AI Automation",
    "MCP разработчик",
  ],
  perQuery: 10,
  detailsLimit: 10,
};

export const defaultAnalysisOptions: AnalyzeVacanciesJobData = {
  batchSize: 5,
};
