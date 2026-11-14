
import type { FastifyPluginAsync } from "fastify";
import type { PgBoss } from "pg-boss";

import {
  CLASSIFY_VACANCIES_QUEUE,
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
} from "../../queue/tasks.js";

const queues = [
  COLLECT_VACANCIES_QUEUE,
  FETCH_VACANCY_DETAILS_QUEUE,
  CLASSIFY_VACANCIES_QUEUE,
] as const;

const jobSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    queue: { type: "string" },
    state: { type: "string" },
    data: {},
    output: {},
    createdOn: { type: "string", format: "date-time" },
    startedOn: { type: ["string", "null"], format: "date-time" },
    completedOn: { type: ["string", "null"], format: "date-time" },
    retryCount: { type: "integer" },
    retryLimit: { type: "integer" },
  },
  required: ["id", "queue", "state", "createdOn", "retryCount", "retryLimit"],
};

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
};

const jobParamsSchema = {
  type: "object",
  properties: {
    queue: { type: "string" },
    id: { type: "string" },
  },
  required: ["queue", "id"],
};

export const jobsRoutes: FastifyPluginAsync<{
  boss: PgBoss;
}> = async (app, { boss }) => {
  // Список фоновых задач
  app.get<{ Querystring: { limit?: number } }>(
    "/api/jobs",
    {
      schema: {
        tags: ["Jobs"],
        summary: "Get background jobs",
        querystring: {
          type: "object",
          properties: {
            limit: {
              type: "integer",
              minimum: 1,
              maximum: 500,
              default: 100,
            },
          },
        },
        response: {
          200: {
            type: "array",
            items: jobSchema,
          },
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const limit = request.query.limit ?? 100;

      if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
        return reply.code(400).send({
          error: "limit must be between 1 and 500",
        });
      }

      const jobsByQueue = await Promise.all(
        queues.map(async (queue) => {
          const jobs = await boss.findJobs(queue, { limit });

          return jobs.map((job) => ({
            id: job.id,
            queue,
            state: job.state,
            data: job.data,
            output: job.output,
            createdOn: job.createdOn,
            startedOn: job.startedOn,
            completedOn: job.completedOn,
            retryCount: job.retryCount,
            retryLimit: job.retryLimit,
          }));
        }),
      );

      return jobsByQueue
        .flat()
        .sort(
          (a, b) =>
            b.createdOn.getTime() - a.createdOn.getTime(),
        );
    },
  );

  // Удаление ожидающей задачи
  app.delete<{
    Params: { queue: string; id: string };
  }>(
    "/api/jobs/:queue/:id",
    {
      schema: {
        tags: ["Jobs"],
        summary: "Delete queued job",
        params: jobParamsSchema,
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
            required: ["success", "message"],
          },
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { queue, id } = request.params;

      if (!queues.includes(queue as (typeof queues)[number])) {
        return reply.code(400).send({
          error: "Unknown queue",
        });
      }

      const [job] = await boss.findJobs(queue, { id });

      if (!job) {
        return reply.code(404).send({
          error: "Job not found",
        });
      }

      if (job.state !== "created" && job.state !== "cancelled") {
        return reply.code(400).send({
          error: "Only created or cancelled jobs can be deleted",
        });
      }

      await boss.deleteJob(queue, id);

      return {
        success: true,
        message: "Job deleted",
      };
    },
  );

  // Повтор неудачной задачи
  app.post<{
    Params: { queue: string; id: string };
  }>(
    "/api/jobs/:queue/:id/retry",
    {
      schema: {
        tags: ["Jobs"],
        summary: "Retry failed job",
        params: jobParamsSchema,
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
            },
            required: ["success", "message"],
          },
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { queue, id } = request.params;

      if (!queues.includes(queue as (typeof queues)[number])) {
        return reply.code(400).send({
          error: "Unknown queue",
        });
      }

      const [job] = await boss.findJobs(queue, { id });

      if (!job) {
        return reply.code(404).send({
          error: "Job not found",
        });
      }

      if (job.state !== "failed") {
        return reply.code(400).send({
          error: "Only failed jobs can be retried",
        });
      }

      await boss.retry(queue, id);

      return {
        success: true,
        message: "Job queued for retry",
      };
    },
  );
};
