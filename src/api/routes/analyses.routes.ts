import type { FastifyInstance } from "fastify";
import { getAnalyses, getAnalysisById } from "../../db/analysis.js";

interface AnalysesQuery {
  page?: string;
  limit?: string;
}

export async function analysesRoutes(app: FastifyInstance) {
  app.get<{ Querystring: AnalysesQuery }>(
    "/api/analyses",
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
