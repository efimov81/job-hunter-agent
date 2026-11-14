
import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";

import { createBoss } from "../queue/boss.js";
import {
  CLASSIFY_VACANCIES_QUEUE,
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
} from "../queue/tasks.js";

import { vacanciesRoutes } from "./routes/vacancies.routes.js";
import { analysesRoutes } from "./routes/analyses.routes.js";
import { profileRoutes } from "./routes/profile.routes.js";
import { dashboardRoutes } from "./routes/dashboard.routes.js";
import { historyRoutes } from "./routes/history.routes.js";
import { workflowRoutes } from "./routes/workflow.routes.js";
import { searchScenariosRoutes } from "./routes/search-scenarios.routes.js";
import { collectionsRoutes } from "./routes/collections.routes.js";
import { llmProvidersRoutes } from "./routes/llm-providers.routes.js";
import { emailsRoutes } from "./routes/emails.routes.js";
import { tagsRoutes } from "./routes/tags.routes.js";
import { jobsRoutes } from "./routes/jobs.routes.js";

const app = Fastify({
  logger: true,
});

async function start() {
  const boss = createBoss();

  try {
    await boss.start();

    await boss.createQueue(COLLECT_VACANCIES_QUEUE);
    await boss.createQueue(FETCH_VACANCY_DETAILS_QUEUE);
    await boss.createQueue(CLASSIFY_VACANCIES_QUEUE);

    app.addHook("onClose", async () => {
      await boss.stop();
    });

    await app.register(cors, {
      origin: [
        "http://localhost:4200",
        "http://127.0.0.1:4200",
      ],
       methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    });

    await app.register(swagger, {
      openapi: {
        openapi: "3.0.3",
        info: {
          title: "Job Hunter Agent API",
          description: "API for vacancy collection, AI analysis and job application tracking",
          version: "1.0.0",
        },
        servers: [
          {
            url: "http://localhost:3000",
            description: "Local development",
          },
        ],
      },
    });

    await app.register(swaggerUi, {
      routePrefix: "/documentation",
    });

    await app.register(vacanciesRoutes, { boss });
    await app.register(analysesRoutes);
    await app.register(profileRoutes);
    await app.register(dashboardRoutes);
    await app.register(historyRoutes);
    await app.register(workflowRoutes);
    await app.register(searchScenariosRoutes, {
      boss,
    });
    await app.register(collectionsRoutes);
    await app.register(llmProvidersRoutes);
    await app.register(emailsRoutes);
    await app.register(tagsRoutes);
    await app.register(jobsRoutes, { boss });

    const port = Number(process.env.API_PORT ?? 3000);

    await app.listen({
      port,
      host: "0.0.0.0",
    });

    app.log.info("API server started");
  } catch (error) {
    app.log.error(error);
    await boss.stop();
    process.exit(1);
  }
}

start();
