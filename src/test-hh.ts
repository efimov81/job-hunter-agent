import { getVacancyDetails } from "./jobs/hh.js";

const result = await getVacancyDetails(
  "https://hh.ru/vacancy/138645124",
);

console.log(JSON.stringify(result, null, 2));