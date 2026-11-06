import type { FastifyInstance } from "fastify";

import {
  createLlmProvider,
  deleteLlmProvider,
  getLlmProviders,
  updateLlmProvider,
} from "../../db/llm-providers.js";

interface CreateProviderBody {
  name: string;
  apiKey: string;
  defaultModel: string;
  priority?: number;
  dailyTokenLimit?: number | null;
  enabled?: boolean;
}

interface UpdateProviderBody {
  apiKey?: string;
  defaultModel?: string;
  priority?: number;
  dailyTokenLimit?: number | null;
  enabled?: boolean;
}

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
  additionalProperties: false,
} as const;

const providerParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
  additionalProperties: false,
} as const;

const providerSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    defaultModel: { type: "string" },
    enabled: { type: "boolean" },
    priority: { type: "integer" },
    dailyTokenLimit: { type: "integer", nullable: true },
    usedTokensToday: { type: "integer" },
    usageDate: { type: "string", format: "date", nullable: true },
    disabledUntil: { type: "string", format: "date-time", nullable: true },
    lastError: { type: "string", nullable: true },
    lastErrorAt: { type: "string", format: "date-time", nullable: true },
    hasApiKey: { type: "boolean" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
  required: [
    "id",
    "name",
    "defaultModel",
    "enabled",
    "priority",
    "dailyTokenLimit",
    "usedTokensToday",
    "usageDate",
    "disabledUntil",
    "lastError",
    "lastErrorAt",
    "hasApiKey",
    "createdAt",
    "updatedAt",
  ],
  additionalProperties: false,
} as const;

const createProviderBodySchema = {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1 },
    apiKey: { type: "string", minLength: 1 },
    defaultModel: { type: "string", minLength: 1 },
    priority: { type: "integer", minimum: 1 },
    dailyTokenLimit: { type: "integer", minimum: 1, nullable: true },
    enabled: { type: "boolean" },
  },
  required: ["name", "apiKey", "defaultModel"],
  additionalProperties: false,
} as const;

const updateProviderBodySchema = {
  type: "object",
  properties: {
    apiKey: { type: "string", minLength: 1 },
    defaultModel: { type: "string", minLength: 1 },
    priority: { type: "integer", minimum: 1 },
    dailyTokenLimit: { type: "integer", minimum: 1, nullable: true },
    enabled: { type: "boolean" },
  },
  additionalProperties: false,
} as const;

export async function llmProvidersRoutes(app: FastifyInstance) {
  app.get(
    "/api/llm-providers",
    {
      schema: {
        tags: ["LLM Providers"],
        summary: "Get LLM providers",
        response: {
          200: {
            type: "array",
            items: providerSchema,
          },
        },
      },
    },
    async () => getLlmProviders(),
  );

  app.post<{ Body: CreateProviderBody }>(
    "/api/llm-providers",
    {
      schema: {
        tags: ["LLM Providers"],
        summary: "Create LLM provider",
        body: createProviderBodySchema,
        response: {
          201: providerSchema,
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const provider = await createLlmProvider(request.body);
        return reply.code(201).send(provider);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("Unique constraint")
        ) {
          return reply.code(400).send({
            error: "Provider with this name already exists",
          });
        }

        throw error;
      }
    },
  );

  app.patch<{
    Params: { id: string };
    Body: UpdateProviderBody;
  }>(
    "/api/llm-providers/:id",
    {
      schema: {
        tags: ["LLM Providers"],
        summary: "Update LLM provider",
        params: providerParamsSchema,
        body: updateProviderBodySchema,
        response: {
          200: providerSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const provider = await updateLlmProvider(
          request.params.id,
          request.body,
        );

        return provider;
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2025"
        ) {
          return reply.code(404).send({
            error: "LLM provider not found",
          });
        }

        throw error;
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/llm-providers/:id",
    {
      schema: {
        tags: ["LLM Providers"],
        summary: "Delete LLM provider",
        params: providerParamsSchema,
        response: {
          204: { type: "null" },
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        await deleteLlmProvider(request.params.id);
        return reply.code(204).send();
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2025"
        ) {
          return reply.code(404).send({
            error: "LLM provider not found",
          });
        }

        throw error;
      }
    },
  );
}