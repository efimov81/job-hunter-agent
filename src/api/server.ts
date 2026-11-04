import "dotenv/config";

import Fastify from "fastify";
import cors from "@fastify/cors";

import { vacanciesRoutes } from "./routes/vacancies.routes.js";
import { analysesRoutes } from "./routes/analyses.routes.js";
import { profileRoutes } from "./routes/profile.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";
import { historyRoutes } from "./routes/history.routes.js";
import { workflowRoutes } from "./routes/workflow.routes.js";

const app = Fastify({
  logger: true,
});

async function start() {
  await app.register(cors, {
    origin: [
      "http://localhost:4200",
      "http://127.0.0.1:4200",
    ],
  });

  await app.register(vacanciesRoutes);
  await app.register(analysesRoutes);
  await app.register(profileRoutes);
  await app.register(dashboardRoutes);
  await app.register(historyRoutes);
  await app.register(workflowRoutes);

  const port = Number(process.env.API_PORT ?? 3000);

  try {
    await app.listen({
      port,
      host: "0.0.0.0",
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

start();