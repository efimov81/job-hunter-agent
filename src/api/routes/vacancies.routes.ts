
import type { FastifyPluginAsync } from "fastify";
import type { PgBoss } from "pg-boss";
import {
  countVacanciesForClassification,
  getVacancies,
  getVacancyDetails,
  moveVacancy,
} from "../../db/vacancies.js";
import { getLlmProviders } from "../../db/llm-providers.js";
import { CLASSIFY_VACANCIES_QUEUE } from "../../queue/tasks.js";
import { analyzeVacancy } from "../../ai/agents/job-fit/job-fit.service.js";
import { classifyVacancyById } from "../../ai/agents/vacancy-classifier/vacancy-classifier.service.js";
import { getVacancyAnalyses } from "../../db/analysis.js";
import { getVacancyClassificationRuns } from "../../db/classifications.js";
import type { vacancyFolder } from "../../db/schema/schema.js";

type VacancyFolder = (typeof vacancyFolder.enumValues)[number];

interface VacanciesQuery {
  page?: string;
  limit?: string;
  folder?: VacancyFolder;
  tagIds?: string;
  tagMode?: "OR" | "AND";
  untagged?: string;
}

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
    message: { type: "string" },
  },
  required: ["error"],
} as const;

const vacancyAnalysisProperties = {
  id: { type: "string" },
  agentKey: { type: "string" },
  provider: { type: "string" },
  model: { type: "string" },
  promptVersion: { type: "string" },
  status: { type: "string" },
  recommendation: { type: ["string", "null"] },
  score: { type: ["integer", "null"] },
  reasons: {
    type: ["array", "null"],
    items: { type: "string" },
  },
  risks: {
    type: ["array", "null"],
    items: { type: "string" },
  },
  missingSkills: {
    type: ["array", "null"],
    items: { type: "string" },
  },
  summary: { type: ["string", "null"] },
  inputTokens: { type: ["integer", "null"] },
  outputTokens: { type: ["integer", "null"] },
  totalTokens: { type: ["integer", "null"] },
  durationMs: { type: ["integer", "null"] },
  error: { type: ["string", "null"] },
  startedAt: { type: ["string", "null"], format: "date-time" },
  completedAt: { type: ["string", "null"], format: "date-time" },
  createdAt: { type: "string", format: "date-time" },
} as const;

const vacancyAnalysisListItemSchema = {
  type: "object",
  properties: vacancyAnalysisProperties,
} as const;

const vacancyListItemSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    sourceId: { type: "string" },
    title: { type: "string" },
    company: { type: ["string", "null"] },
    url: { type: "string" },
    salary: { type: ["string", "null"] },
    area: { type: ["string", "null"] },
    workFormat: { type: ["string", "null"] },
    publishedAt: { type: ["string", "null"], format: "date-time" },
    collectionStatus: { type: "string" },
    folder: { type: "string" },
    tags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          color: { type: ["string", "null"] },
        },
        required: ["id", "name", "color"],
      },
    },
    latestAnalysis: {
      type: ["object", "null"],
      properties: {
        id: { type: "string" },
        status: { type: "string" },
        recommendation: { type: ["string", "null"] },
        score: { type: ["integer", "null"] },
        summary: { type: ["string", "null"] },
        createdAt: { type: "string", format: "date-time" },
      },
      required: [
        "id",
        "status",
        "recommendation",
        "score",
        "summary",
        "createdAt",
      ],
    },
  },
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

const vacanciesResponseSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: vacancyListItemSchema,
    },
    pagination: paginationSchema,
  },
  required: ["items", "pagination"],
} as const;

const vacancyParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
} as const;

const vacancyDetailsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    title: { type: "string" },
    company: { type: ["string", "null"] },
    url: { type: "string" },
    area: { type: ["string", "null"] },
    publishedAt: { type: ["string", "null"], format: "date-time" },
    description: { type: ["string", "null"] },
    collectionStatus: { type: "string" },
    tags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          color: { type: ["string", "null"] },
        },
        required: ["id", "name"],
      },
    },
  },
  required: ["id"],
} as const;

const vacancyAnalysesResponseSchema = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: vacancyAnalysisListItemSchema,
    },
    pagination: paginationSchema,
  },
  required: ["items", "pagination"],
} as const;

const vacancyClassificationResultSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    selectedTagIds: { type: "array", items: { type: "string" } },
    suggestedTags: { type: "array", items: { type: "string" } },
    markers: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "selectedTagIds", "suggestedTags", "markers"],
} as const;

const vacancyClassificationRunSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    vacancyId: { type: "string" },
    provider: { type: "string" },
    model: { type: "string" },
    promptVersion: { type: "string" },
    status: { type: "string" },
    summary: { type: ["string", "null"] },
    rawOutput: {
      type: ["object", "null"],
      additionalProperties: true,
    },
    inputTokens: { type: ["integer", "null"] },
    outputTokens: { type: ["integer", "null"] },
    totalTokens: { type: ["integer", "null"] },
    durationMs: { type: ["integer", "null"] },
    error: { type: ["string", "null"] },
    startedAt: { type: ["string", "null"], format: "date-time" },
    completedAt: { type: ["string", "null"], format: "date-time" },
    createdAt: { type: "string", format: "date-time" },
  },
  required: [
    "id",
    "vacancyId",
    "provider",
    "model",
    "promptVersion",
    "status",
    "summary",
    "rawOutput",
    "inputTokens",
    "outputTokens",
    "totalTokens",
    "durationMs",
    "error",
    "startedAt",
    "completedAt",
    "createdAt",
  ],
} as const;

const vacancyClassificationResponseSchema = {
  type: "object",
  properties: {
    success: { type: "boolean" },
    classificationId: { type: "string" },
    vacancyId: { type: "string" },
    result: vacancyClassificationResultSchema,
  },
  required: ["success", "classificationId", "vacancyId", "result"],
} as const;

const analysisResponseSchema = {
  type: "object",
  properties: {
    success: { type: "boolean" },
    analysis: {
      type: "object",
      properties: {
        success: { type: "boolean" },
        analysisId: { type: "string" },
        vacancyId: { type: "string" },
      },
      required: ["success", "analysisId", "vacancyId"],
    },
  },
  required: ["success", "analysis"],
} as const;

const moveVacancyBodySchema = {
  type: "object",
  properties: {
    folder: {
      type: "string",
      enum: ["INBOX", "WATCHLIST", "REJECTED", "INTERVIEWS", "ARCHIVE"],
    },
  },
  required: ["folder"],
  additionalProperties: false,
} as const;

const moveVacancyResponseSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    folder: {
      type: "string",
      enum: ["INBOX", "WATCHLIST", "REJECTED", "INTERVIEWS", "ARCHIVE"],
    },
  },
  required: ["id", "folder"],
} as const;

export const vacanciesRoutes: FastifyPluginAsync<{
  boss: PgBoss;
}> = async (app, { boss }) => {
  app.get<{ Querystring: VacanciesQuery }>(
    "/api/vacancies",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Get vacancies",
        querystring: {
          type: "object",
          properties: {
            page: {
              type: "integer",
              minimum: 1,
            },
            limit: {
              type: "integer",
              minimum: 1,
              maximum: 100,
            },
            folder: {
              type: "string",
              enum: ["INBOX", "WATCHLIST", "REJECTED", "INTERVIEWS", "ARCHIVE"],
            },
            tagIds: {
              type: "string",
              description: "Comma-separated tag IDs",
            },
            tagMode: {
              type: "string",
              enum: ["OR", "AND"],
            },
            untagged: {
              type: "string",
              enum: ["true", "false"],
            },
          },
        },
        response: {
          200: vacanciesResponseSchema,
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const page = Number(request.query.page ?? 1);
      const limit = Number(request.query.limit ?? 20);
      const folder = request.query.folder;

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

      const tagIds = request.query.tagIds
        ?.split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      return getVacancies(page, limit, folder, {
        tagIds,
        tagMode: request.query.tagMode,
        untagged: request.query.untagged === "true",
      });
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/vacancies/:id",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Get vacancy details",
        params: vacancyParamsSchema,
        response: {
          200: vacancyDetailsSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const vacancy = await getVacancyDetails(request.params.id);

      if (!vacancy) {
        return reply.code(404).send({
          error: "Vacancy not found",
        });
      }

      return vacancy;
    },
  );

  app.get<{
    Params: { id: string };
    Querystring: VacanciesQuery;
  }>(
    "/api/vacancies/:id/analyses",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Get vacancy analysis history",
        params: vacancyParamsSchema,
        querystring: {
          type: "object",
          properties: {
            page: {
              type: "integer",
              minimum: 1,
            },
            limit: {
              type: "integer",
              minimum: 1,
              maximum: 100,
            },
          },
        },
        response: {
          200: vacancyAnalysesResponseSchema,
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const page = Number(request.query.page ?? 1);
      const limit = Number(request.query.limit ?? 10);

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

      const vacancy = await getVacancyDetails(request.params.id);

      if (!vacancy) {
        return reply.code(404).send({
          error: "Vacancy not found",
        });
      }

      return getVacancyAnalyses(request.params.id, page, limit);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/vacancies/:id/classifications",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Get vacancy classification history",
        params: vacancyParamsSchema,
        response: {
          200: {
            type: "array",
            items: vacancyClassificationRunSchema,
          },
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const vacancy = await getVacancyDetails(request.params.id);

      if (!vacancy) {
        return reply.code(404).send({ error: "Vacancy not found" });
      }

      return getVacancyClassificationRuns(request.params.id);
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/vacancies/:id/classify",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Classify vacancy with AI",
        params: vacancyParamsSchema,
        response: {
          200: vacancyClassificationResponseSchema,
          400: errorSchema,
          404: errorSchema,
          500: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        return await classifyVacancyById(request.params.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";

        if (message.startsWith("Vacancy not found")) {
          return reply.code(404).send({ error: message });
        }

        if (message.startsWith("Vacancy has no description")) {
          return reply.code(400).send({ error: message });
        }

        request.log.error(error);
        return reply.code(500).send({
          error: "Failed to classify vacancy",
          message: message || "Unknown error",
        });
      }
    },
  );

  app.post(
    "/api/vacancies/classify-pending",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Queue classification for pending vacancies",
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
              jobId: { type: ["string", "null"] },
              pendingCount: { type: "integer" },
            },
            required: ["success", "message", "jobId", "pendingCount"],
          },
          202: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
              jobId: { type: "string" },
              pendingCount: { type: "integer" },
            },
            required: ["success", "message", "jobId", "pendingCount"],
          },
          400: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (_request, reply) => {
      const pendingCount = await countVacanciesForClassification();

      if (pendingCount === 0) {
        return reply.code(200).send({
          success: true,
          message: "No collected vacancies are awaiting classification.",
          jobId: null,
          pendingCount: 0,
        });
      }

      const providers = await getLlmProviders();
      const hasConfiguredProvider = providers.some(
        (provider) =>
          provider.enabled &&
          provider.hasApiKey &&
          (provider.name === "groq" || provider.name === "openrouter"),
      );

      if (!hasConfiguredProvider) {
        return reply.code(400).send({
          error:
            "Enable Groq or OpenRouter and configure an API key on the Providers page.",
        });
      }

      const jobId = await boss.send(
        CLASSIFY_VACANCIES_QUEUE,
        {},
        {
          singletonKey: "classify-pending-vacancies",
          retryLimit: 0,
          expireInSeconds: 86400,
        },
      );

      if (!jobId) {
        return reply.code(409).send({
          error:
            "A vacancy classification job is already queued or could not be created.",
        });
      }

      return reply.code(202).send({
        success: true,
        message: `Classification job queued for ${pendingCount} vacancies.`,
        jobId,
        pendingCount,
      });
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/vacancies/:id/analyze",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Analyze vacancy with AI",
        params: vacancyParamsSchema,
        response: {
          200: analysisResponseSchema,
          500: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await analyzeVacancy(request.params.id);

        return {
          success: true,
          analysis: result,
        };
      } catch (error) {
        request.log.error(error);

        return reply.code(500).send({
          error: "Failed to analyze vacancy",
          message:
            error instanceof Error
              ? error.message
              : "Unknown error",
        });
      }
    },
  );

  app.patch<{
    Params: { id: string };
    Body: {
      folder: "INBOX" | "WATCHLIST" | "REJECTED" | "INTERVIEWS" | "ARCHIVE";
    };
  }>(
    "/api/vacancies/:id/folder",
    {
      schema: {
        tags: ["Vacancies"],
        summary: "Move vacancy to another folder",
        params: vacancyParamsSchema,
        body: moveVacancyBodySchema,
        response: {
          200: moveVacancyResponseSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await moveVacancy(
        request.params.id,
        request.body.folder,
      );

      if (!result) {
        return reply.code(404).send({
          error: "Vacancy not found",
        });
      }

      return result;
    }
  );

};
