import type { FastifyInstance } from "fastify";
import { getHistory } from "../../db/history.js";

interface HistoryQuery {
  limit?: string;
}

export async function historyRoutes(app: FastifyInstance) {
  app.get<{ Querystring: HistoryQuery }>(
    "/api/history",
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