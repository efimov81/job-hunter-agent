import type { FastifyInstance } from "fastify";
import {
  getVacancies,
  getVacancyDetails
} from "../../db/vacancies.js";
import { analyzeVacancy } from "../../ai/agents/job-fit/job-fit.service.js";

interface VacanciesQuery {
  page?: string;
  limit?: string;
}

export async function vacanciesRoutes(app: FastifyInstance) {
  app.get<{ Querystring: VacanciesQuery }>(
    "/api/vacancies",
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

      return getVacancies(page, limit);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/vacancies/:id",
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

  app.post<{ Params: { id: string } }>(
    "/api/vacancies/:id/analyze",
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
}