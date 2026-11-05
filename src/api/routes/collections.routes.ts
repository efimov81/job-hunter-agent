
import type { FastifyInstance } from "fastify";

import {
  getCollections,
  getCollectionById,
} from "../../db/collections.js";

interface CollectionsQuery {
  page?: string;
  limit?: string;
}

export async function collectionsRoutes(app: FastifyInstance) {
  // История запусков
  app.get<{ Querystring: CollectionsQuery }>(
    "/api/collections",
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

      return getCollections(page, limit);
    },
  );

  // Подробности конкретного запуска
  app.get<{ Params: { id: string } }>(
    "/api/collections/:id",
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
