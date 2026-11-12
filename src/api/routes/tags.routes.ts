
import type { FastifyInstance } from "fastify";

import {
  getTags,
  createTag,
  updateTag,
  deleteTag,
  setVacancyTags,
  getVacancyTags,
} from "../../db/tags.js";

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
    message: { type: "string" },
  },
  required: ["error"],
} as const;

const tagParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
} as const;

const tagBodySchema = {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1 },
    color: { type: ["string", "null"] },
  },
  required: ["name"],
  additionalProperties: false,
} as const;


const tagResponseSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    color: { type: ["string", "null"] },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
  required: ["id", "name", "color", "createdAt", "updatedAt"],
} as const;

const tagListResponseSchema = {
  type: "array",
  items: {
    type: "object",
    properties: {
      ...tagResponseSchema.properties,
      _count: {
        type: "object",
        properties: {
          vacancies: { type: "integer" },
        },
        required: ["vacancies"],
      },
    },
    required: [
      ...tagResponseSchema.required,
      "_count",
    ],
  },
} as const;

const vacancyTagsResponseSchema = {
  type: "array",
  items: tagResponseSchema,
} as const;

const setVacancyTagsBodySchema = {
  type: "object",
  properties: {
    tagIds: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["tagIds"],
  additionalProperties: false,
} as const;

export async function tagsRoutes(app: FastifyInstance) {
  // Получить все теги
  app.get(
    "/api/tags",
    {
      schema: {
        tags: ["Tags"],
        summary: "Get all tags",
        response: {
          200: tagListResponseSchema,
        },
      },
    },
    async () => getTags(),
  );

  // Создать тег
  app.post<{ Body: { name: string; color?: string | null } }>(
    "/api/tags",
    {
      schema: {
        tags: ["Tags"],
        summary: "Create tag",
        body: tagBodySchema,
        response: {
          201: tagResponseSchema,
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const name = request.body.name.trim();

      if (!name) {
        return reply.code(400).send({
          error: "Tag name cannot be empty",
        });
      }

      const tag = await createTag(name, request.body.color);

      return reply.code(201).send(tag);
    },
  );

  // Обновить тег
  app.patch<{
    Params: { id: string };
    Body: { name: string; color?: string | null };
  }>(
    "/api/tags/:id",
    {
      schema: {
        tags: ["Tags"],
        summary: "Update tag",
        params: tagParamsSchema,
        body: tagBodySchema,
        response: {
          200: tagResponseSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const name = request.body.name.trim();

        if (!name) {
          return reply.code(400).send({
            error: "Tag name cannot be empty",
          });
        }

        return await updateTag(
          request.params.id,
          name,
          request.body.color,
        );
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "P2025"
        ) {
          return reply.code(404).send({
            error: "Tag not found",
          });
        }

        throw error;
      }
    },
  );

  // Удалить тег
  app.delete<{ Params: { id: string } }>(
    "/api/tags/:id",
    {
      schema: {
        tags: ["Tags"],
        summary: "Delete tag",
        params: tagParamsSchema,
        response: {
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        await deleteTag(request.params.id);

        return reply.code(204).send();
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "P2025"
        ) {
          return reply.code(404).send({
            error: "Tag not found",
          });
        }

        throw error;
      }
    },
  );

  // Get tags assigned to a vacancy
  app.get<{
    Params: { id: string };
  }>(
    "/api/vacancies/:id/tags",
    {
      schema: {
        tags: ["Tags"],
        summary: "Get tags assigned to a vacancy",
        params: tagParamsSchema,
        response: {
          200: vacancyTagsResponseSchema,
          500: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        return await getVacancyTags(request.params.id);
      } catch (error) {
        request.log.error(error);
        return reply.code(500).send({
          error: "Failed to get vacancy tags",
        });
      }
    },
  );

  // Replace all tags assigned to a vacancy
  app.put<{
    Params: { id: string };
    Body: { tagIds: string[] };
  }>(
    "/api/vacancies/:id/tags",
    {
      schema: {
        tags: ["Tags"],
        summary: "Replace tags assigned to a vacancy",
        params: tagParamsSchema,
        body: setVacancyTagsBodySchema,
        response: {
          200: vacancyTagsResponseSchema,
          400: errorSchema,
          404: errorSchema,
          500: errorSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        return await setVacancyTags(request.params.id, request.body.tagIds);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";

        if (message.startsWith("Vacancy not found")) {
          return reply.code(404).send({ error: message });
        }

        if (message === "One or more tags not found") {
          return reply.code(400).send({ error: message });
        }

        request.log.error(error);
        return reply.code(500).send({
          error: "Failed to update vacancy tags",
        });
      }
    },
  );
}
