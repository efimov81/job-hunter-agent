import { searchHHVacanciesBatch } from "./jobs/search.js";

const result = await searchHHVacanciesBatch({
  queries: [
    "Node.js TypeScript",
    "Backend разработчик",
    "AI Integration",
    "AI Automation",
    "LLM разработчик",
    "MCP разработчик",
    "n8n автоматизация",
    "сценарист YouTube",
  ],
  perQuery: 10,
});

console.log("Уникальных вакансий:", result.totalUnique);
console.log(JSON.stringify(result.searches, null, 2));
console.log(JSON.stringify(result.items, null, 2));