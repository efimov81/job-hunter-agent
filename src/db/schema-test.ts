import { searchScenario } from "./schema/schema.js";

type ScenarioInsert = typeof searchScenario.$inferInsert;

const test: ScenarioInsert = {
  name: "Test",
  queries: ["Node.js"],
  updatedAt: new Date(),
};

console.log(test);