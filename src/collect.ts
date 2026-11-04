import { collectHHVacancies } from "./jobs/collector.js";

const result = await collectHHVacancies({
  queries: [
    "Node.js TypeScript",
    "AI Integration",
    "AI Automation",
    "MCP разработчик",
  ],
  perQuery: 10,
  detailsLimit: 10,
});

console.log("\nРезультат сбора:");
console.log(JSON.stringify(result, null, 2));