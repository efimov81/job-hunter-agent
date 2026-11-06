
import type { FastifyInstance } from "fastify";
import { getAnalyses, getAnalysisById } from "../../db/analysis.js";
import { historyRoutes } from "./history.routes.js";

interface AnalysesQuery {
  page?: string;
  limit?: string;
}

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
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

// Элемент списка анализов
const analysisListItemSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    vacancyId: { type: "string" },
    agentKey: { type: "string" },
    provider: { type: "string" },
    model: { type: "string" },
    promptVersion: { type: "string" },
    status: { type: "string" },
    recommendation: { type: ["string", "null"] },
    createdAt: { type: "string", format: "date-time" },
  },
} as const;

const analysesResponseSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: analysisListItemSchema,
    },
    pagination: paginationSchema,
  },
  required: ["items", "pagination"],
} as const;

const analysisParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
} as const;

// Структура AI-результата
const rawOutputSchema = {
  type: "object",
  properties: {
    score: { type: "number" },
    summary: { type: "string" },
    recommendation: { type: "string" },
    reasons: {
      type: "array",
      items: { type: "string" },
    },
    risks: {
      type: "array",
      items: { type: "string" },
    },
    missingSkills: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

const vacancySchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    sourceId: { type: "string" },
    url: { type: "string" },
    title: { type: "string" },
    company: { type: ["string", "null"] },
    salary: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "null" },
      ],
    },
    area: { type: ["string", "null"] },
    workFormat: { type: ["string", "null"] },
    publishedAt: {
      type: ["string", "null"],
      format: "date-time",
    },
    description: { type: ["string", "null"] },
  },
} as const;

const profileVersionSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    version: { type: "integer" },
    label: { type: ["string", "null"] },
    createdAt: { type: "string", format: "date-time" },
  },
} as const;

// Полный ответ одного анализа
const analysisDetailsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    vacancyId: { type: "string" },
    profileVersionId: { type: ["string", "null"] },
    agentKey: { type: "string" },
    provider: { type: "string" },
    model: { type: "string" },
    promptVersion: { type: "string" },
    status: { type: "string" },
    recommendation: { type: ["string", "null"] },
    score: { type: ["number", "null"] },
    summary: { type: ["string", "null"] },
    reasons: {
      type: "array",
      items: { type: "string" },
    },
    risks: {
      type: "array",
      items: { type: "string" },
    },
    missingSkills: {
      type: "array",
      items: { type: "string" },
    },
    rawOutput: {
      anyOf: [
        rawOutputSchema,
        { type: "null" },
      ],
    },
    inputTokens: { type: ["integer", "null"] },
    outputTokens: { type: ["integer", "null"] },
    totalTokens: { type: ["integer", "null"] },
    costUsd: { type: ["number", "null"] },
    durationMs: { type: ["integer", "null"] },
    error: { type: ["string", "null"] },
    startedAt: { type: "string", format: "date-time" },
    completedAt: {
      type: ["string", "null"],
      format: "date-time",
    },
    createdAt: { type: "string", format: "date-time" },
    vacancy: vacancySchema,
    profileVersion: {
      anyOf: [
        profileVersionSchema,
        { type: "null" },
      ],
    },
  },
} as const;

export async function analysesRoutes(app: FastifyInstance) {
  app.get<{ Querystring: AnalysesQuery }>(
    "/api/analyses",
    {
      schema: {
        tags: ["Analyses"],
        summary: "Get AI analyses",
        querystring: {
          type: "object",
          properties: {
            page: { type: "string", pattern: "^[1-9]\\d*$" },
            limit: { type: "string", pattern: "^[1-9]\\d*$" },
          },
        },
        response: {
          200: analysesResponseSchema,
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const page = Number(request.query.page ?? 1);
      const limit = Number(request.query.limit ?? 20);

      if (!Number.isInteger(page) || page < 1) {
        return reply.code(400).send({
          error: "page must be a positive integer",
        });
      }

      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return reply.code(400).send({
          error: "limit must be an integer between 1 and 100",
        });
      }

      return getAnalyses(page, limit);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/analyses/:id",
    {
      schema: {
        tags: ["Analyses"],
        summary: "Get AI analysis details",
        params: analysisParamsSchema,
        response: {
          200: analysisDetailsSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const analysis = await getAnalysisById(request.params.id);

      if (!analysis) {
        return reply.code(404).send({
          error: "Analysis not found",
        });
      }

      return analysis;
    },
  );
}
