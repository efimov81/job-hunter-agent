
import type { FastifyInstance } from "fastify";

import {
  getCollections,
  getCollectionById,
} from "../../db/collections.js";

const collectionRunSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    scenarioId: { type: ["string", "null"] },
    status: { type: "string", enum: ["RUNNING", "COMPLETED", "FAILED"] },
    querySnapshot: { type: ["object", "null"], additionalProperties: true },
    searchedCount: { type: "integer" },
    foundCount: { type: "integer" },
    collectedCount: { type: "integer" },
    failedCount: { type: "integer" },
    error: { type: ["string", "null"] },
    startedAt: { type: "string", format: "date-time" },
    finishedAt: { type: ["string", "null"], format: "date-time" },
    scenario: {
      anyOf: [
        {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
          },
          required: ["id", "name"],
        },
        { type: "null" },
      ],
    },
  },
  required: [
    "id",
    "status",
    "searchedCount",
    "foundCount",
    "collectedCount",
    "failedCount",
    "startedAt",
  ],
} as const;

const paginationSchema = {
  type: "object",
  properties: {
    page: { type: "integer" },
    limit: { type: "integer" },
    total: { type: "integer" },
    totalPages: { type: "integer" },
  },
  required: ["page", "limit", "total", "totalPages"],
} as const;

export async function collectionsRoutes(app: FastifyInstance) {
  // История запусков
  app.get(
    "/api/collections",
    {
      schema: {
        tags: ["Collections"],
        summary: "Get collection history",
        description: "Returns paginated collection runs, ordered by start date.",
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
        },
        response: {
          200: {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: collectionRunSchema,
              },
              pagination: paginationSchema,
            },
            required: ["items", "pagination"],
          },
        },
      },
    },
    async (request) => {
      const { page = 1, limit = 20 } = request.query as {
        page?: number;
        limit?: number;
      };

      return getCollections(page, limit);
    },
  );

  // Подробности конкретного запуска
  app.get<{ Params: { id: string } }>(
    "/api/collections/:id",
    {
      schema: {
        tags: ["Collections"],
        summary: "Get collection details",
        description: "Returns a collection run with its scenario and found vacancies.",
        params: {
          type: "object",
          properties: {
            id: { type: "string" },
          },
          required: ["id"],
        },
        response: {
          200: {
            ...collectionRunSchema,
            properties: {
              ...collectionRunSchema.properties,
              results: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    collectionRunId: { type: "string" },
                    vacancyId: { type: "string" },
                    matchedQueries: {
                      type: "array",
                      items: { type: "string" },
                    },
                    createdAt: { type: "string", format: "date-time" },
                    vacancy: {
                      type: ["object", "null"],
                      properties: {
                        id: { type: "string" },
                        title: { type: "string" },
                        company: { type: ["string", "null"] },
                        url: { type: "string" },
                        area: { type: ["string", "null"] },
                        publishedAt: {
                          type: ["string", "null"],
                          format: "date-time",
                        },
                        collectionStatus: {
                          type: "string",
                          enum: ["DISCOVERED", "COLLECTED", "FETCH_FAILED"],
                        },
                      },
                    },
                  },
                },
              },
            },
            required: ["results"],
          },
          404: {
            type: "object",
            properties: {
              error: { type: "string" },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const collection = await getCollectionById(request.params.id);

      if (!collection) {
        return reply.code(404).send({
          error: "Collection run not found",
        });
      }

      return collection;
    },
  );
}
