
import type { FastifyPluginAsync } from "fastify";
import type { PgBoss } from "pg-boss";

import {
  getSearchScenarios,
  getSearchScenarioById,
  createSearchScenario,
  updateSearchScenario,
} from "../../db/search-scenarios.js";

import {
  COLLECT_VACANCIES_QUEUE,
} from "../../queue/tasks.js";

interface CreateScenarioBody {
  name: string;
  description?: string | null;
  queries: string[];
  perQuery?: number;
  isActive?: boolean;
}

interface UpdateScenarioBody {
  name?: string;
  description?: string | null;
  queries?: string[];
  perQuery?: number;
  isActive?: boolean;
}

export const searchScenariosRoutes: FastifyPluginAsync<{
  boss: PgBoss;
}> = async (app, { boss }) => {
  // Список сценариев
  app.get("/api/search-scenarios", async () => {
    return getSearchScenarios();
  });

  // Получение сценария
  app.get<{ Params: { id: string } }>(
    "/api/search-scenarios/:id",
    async (request, reply) => {
      const scenario = await getSearchScenarioById(request.params.id);

      if (!scenario) {
        return reply.code(404).send({
          error: "Search scenario not found",
        });
      }

      return scenario;
    },
  );

  // Создание сценария
  app.post<{ Body: CreateScenarioBody }>(
    "/api/search-scenarios",
    async (request, reply) => {
      const { name, description, queries, perQuery, isActive } = request.body;

      if (!name?.trim()) {
        return reply.code(400).send({
          error: "name is required",
        });
      }

      if (
        !Array.isArray(queries) ||
        queries.length === 0 ||
        queries.some(
          (query) => typeof query !== "string" || !query.trim(),
        )
      ) {
        return reply.code(400).send({
          error: "queries must contain at least one non-empty string",
        });
      }

      if (
        perQuery !== undefined &&
        (!Number.isInteger(perQuery) || perQuery < 1 || perQuery > 100)
      ) {
        return reply.code(400).send({
          error: "perQuery must be an integer between 1 and 100",
        });
      }

      const scenario = await createSearchScenario({
        name: name.trim(),
        description,
        queries: queries.map((query) => query.trim()),
        perQuery,
        isActive,
      });

      return reply.code(201).send(scenario);
    },
  );

  // Обновление сценария
  app.put<{
    Params: { id: string };
    Body: UpdateScenarioBody;
  }>(
    "/api/search-scenarios/:id",
    async (request, reply) => {
      const { name, description, queries, perQuery, isActive } = request.body;

      const existing = await getSearchScenarioById(request.params.id);

      if (!existing) {
        return reply.code(404).send({
          error: "Search scenario not found",
        });
      }

      if (name !== undefined && !name.trim()) {
        return reply.code(400).send({
          error: "name cannot be empty",
        });
      }

      if (
        queries !== undefined &&
        (
          !Array.isArray(queries) ||
          queries.length === 0 ||
          queries.some(
            (query) => typeof query !== "string" || !query.trim(),
          )
        )
      ) {
        return reply.code(400).send({
          error: "queries must contain at least one non-empty string",
        });
      }

      if (
        perQuery !== undefined &&
        (!Number.isInteger(perQuery) || perQuery < 1 || perQuery > 100)
      ) {
        return reply.code(400).send({
          error: "perQuery must be an integer between 1 and 100",
        });
      }

      const scenario = await updateSearchScenario(request.params.id, {
        name: name?.trim(),
        description,
        queries: queries?.map((query) => query.trim()),
        perQuery,
        isActive,
      });

      return scenario;
    },
  );

  // Запуск сценария через pg-boss
  app.post<{ Params: { id: string } }>(
    "/api/search-scenarios/:id/run",
    async (request, reply) => {
      const scenario = await getSearchScenarioById(request.params.id);

      if (!scenario) {
        return reply.code(404).send({
          error: "Search scenario not found",
        });
      }

      if (!scenario.isActive) {
        return reply.code(400).send({
          error: "Search scenario is inactive",
        });
      }

      const jobId = await boss.send(
        COLLECT_VACANCIES_QUEUE,
        {
          queries: scenario.queries,
          perQuery: scenario.perQuery,
          detailsLimit: 10,
          scenarioId: scenario.id,
        },
        {
          retryLimit: 2,
          retryDelay: 60,
          retryBackoff: true,
        },
      );

      if (!jobId) {
        return reply.code(503).send({
          error: "Failed to enqueue collection job",
        });
      }

      return reply.code(202).send({
        success: true,
        message: "Collection job queued",
        jobId,
        scenarioId: scenario.id,
      });
    },
  );
};
