
export const COLLECT_VACANCIES_QUEUE = "collect-vacancies";

export interface CollectVacanciesJobData {
  queries: string[];
  perQuery: number;
  detailsLimit: number;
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
