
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
  FETCH_VACANCY_DETAILS_QUEUE,
} from "../../queue/tasks.js";


const scenarioSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    description: { type: ["string", "null"] },
    queries: {
      type: "array",
      items: { type: "string" },
    },
    perQuery: { type: "integer" },
    isActive: { type: "boolean" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
  required: [
    "id",
    "name",
    "queries",
    "perQuery",
    "isActive",
    "createdAt",
    "updatedAt",
  ],
};

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
};

const scenarioParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
};

const createScenarioSchema = {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    queries: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 },
    },
    perQuery: {
      type: "integer",
      minimum: 1,
      maximum: 100,
      default: 10,
    },
    isActive: { type: "boolean", default: true },
  },
  required: ["name", "queries"],
  additionalProperties: false,
};

const updateScenarioSchema = {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    queries: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 },
    },
    perQuery: {
      type: "integer",
      minimum: 1,
      maximum: 100,
    },
    isActive: { type: "boolean" },
  },
  additionalProperties: false,
};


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
  app.get("/api/search-scenarios",
    {
      schema: {
        tags: ["Search Scenarios"],
        summary: "Get all search scenarios",
        response: {
          200: {
            type: "array",
            items: scenarioSchema,
          },
        },
      },
    },
    async () => {
      return getSearchScenarios();
    });

  // Получение сценария
  app.get<{ Params: { id: string } }>(
    "/api/search-scenarios/:id",
    {
      schema: {
        tags: ["Search Scenarios"],
        summary: "Get search scenario by ID",
        params: scenarioParamsSchema,
        response: {
          200: scenarioSchema,
          404: errorSchema,
        },
      },
    },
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
    {
      schema: {
        tags: ["Search Scenarios"],
        summary: "Create search scenario",
        body: createScenarioSchema,
        response: {
          201: scenarioSchema,
          400: errorSchema,
        },
      },
    },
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
    {
      schema: {
        tags: ["Search Scenarios"],
        summary: "Update search scenario",
        params: scenarioParamsSchema,
        body: updateScenarioSchema,
        response: {
          200: scenarioSchema,
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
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
    {
      schema: {
        tags: ["Search Scenarios"],
        summary: "Start search scenario",
        description: "Enqueues a vacancy collection job in pg-boss.",
        params: scenarioParamsSchema,
        response: {
          202: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
              jobId: { type: "string" },
              scenarioId: { type: "string" },
            },
            required: ["success", "message", "jobId", "scenarioId"],
          },
          400: errorSchema,
          404: errorSchema,
          503: errorSchema,
        },
      },
    },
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
          expireInSeconds: 3600,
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


  // Ручной запуск загрузки полных описаний
  app.post(
    "/api/vacancies/fetch-details",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Fetch full descriptions for pending vacancies",
        response: {
          202: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
              jobId: { type: "string" },
            },
            required: ["success", "message", "jobId"],
          },
          503: errorSchema,
        },
      },
    },
    async (_request, reply) => {
      const jobId = await boss.send(
        FETCH_VACANCY_DETAILS_QUEUE,
        {
          detailsLimit: 200,
        },
        {
          retryLimit: 1,
          retryDelay: 60,
          retryBackoff: true,
          expireInSeconds: 3600,
          singletonKey: "all-pending-vacancy-details",
        },
      );

      if (!jobId) {
        return reply.code(503).send({
          error: "A details job is already queued or could not be created",
        });
      }

      return reply.code(202).send({
        success: true,
        message: "Vacancy details job queued",
        jobId,
      });
    },
  );

};
