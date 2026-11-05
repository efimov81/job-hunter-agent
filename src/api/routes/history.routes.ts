
import type { FastifyInstance } from "fastify";
import { getHistory } from "../../db/history.js";

interface HistoryQuery {
  limit?: string;
}

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
} as const;

const vacancyReferenceSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    title: { type: "string" },
    company: { type: ["string", "null"] },
  },
  required: ["id", "title"],
} as const;

const collectionDataSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    status: { type: "string" },
    searchedCount: { type: "integer" },
    foundCount: { type: "integer" },
    collectedCount: { type: "integer" },
    failedCount: { type: "integer" },
    startedAt: { type: "string", format: "date-time" },
    finishedAt: {
      type: ["string", "null"],
      format: "date-time",
    },
    scenario: {
      anyOf: [
        {
          type: "object",
          properties: {
            name: { type: "string" },
          },
          required: ["name"],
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
    "finishedAt",
    "scenario",
  ],
} as const;

const aiAnalysisDataSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    status: { type: "string" },
    recommendation: { type: ["string", "null"] },
    score: { type: ["number", "null"] },
    createdAt: { type: "string", format: "date-time" },
    completedAt: {
      type: ["string", "null"],
      format: "date-time",
    },
    vacancy: vacancyReferenceSchema,
  },
  required: [
    "id",
    "status",
    "recommendation",
    "score",
    "createdAt",
    "completedAt",
    "vacancy",
  ],
} as const;

const humanReviewDataSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    decision: { type: "string" },
    score: { type: ["number", "null"] },
    notes: { type: ["string", "null"] },
    reviewedAt: { type: "string", format: "date-time" },
    vacancy: vacancyReferenceSchema,
  },
  required: ["id", "decision", "reviewedAt", "vacancy"],
} as const;

const applicationStatusChangedDataSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    fromStatus: { type: ["string", "null"] },
    toStatus: { type: "string" },
    note: { type: ["string", "null"] },
    occurredAt: { type: "string", format: "date-time" },
    application: {
      type: "object",
      properties: {
        vacancy: vacancyReferenceSchema,
      },
      required: ["vacancy"],
    },
  },
  required: [
    "id",
    "fromStatus",
    "toStatus",
    "occurredAt",
    "application",
  ],
} as const;

const historyEventSchema = {
  oneOf: [
    {
      type: "object",
      properties: {
        id: { type: "string" },
        type: { const: "COLLECTION" },
        date: { type: "string", format: "date-time" },
        data: collectionDataSchema,
      },
      required: ["id", "type", "date", "data"],
    },
    {
      type: "object",
      properties: {
        id: { type: "string" },
        type: { const: "AI_ANALYSIS" },
        date: { type: "string", format: "date-time" },
        data: aiAnalysisDataSchema,
      },
      required: ["id", "type", "date", "data"],
    },
    {
      type: "object",
      properties: {
        id: { type: "string" },
        type: { const: "HUMAN_REVIEW" },
        date: { type: "string", format: "date-time" },
        data: humanReviewDataSchema,
      },
      required: ["id", "type", "date", "data"],
    },
    {
      type: "object",
      properties: {
        id: { type: "string" },
        type: { const: "APPLICATION_STATUS_CHANGED" },
        date: { type: "string", format: "date-time" },
        data: applicationStatusChangedDataSchema,
      },
      required: ["id", "type", "date", "data"],
    },
  ],
} as const;

export async function historyRoutes(app: FastifyInstance) {
  app.get<{ Querystring: HistoryQuery }>(
    "/api/history",
    {
      schema: {
        tags: ["History"],
        summary: "Get activity history",
        querystring: {
          type: "object",
          properties: {
            limit: { type: "string", pattern: "^[1-9]\\d*$" },
          },
        },
        response: {
          200: {
            type: "array",
            items: historyEventSchema,
          },
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const limit = Number(request.query.limit ?? 50);

      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return reply.code(400).send({
          error: "limit must be an integer between 1 and 100",
        });
      }

      return getHistory(limit);
    },
  );
}
