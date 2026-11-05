
import type { FastifyInstance } from "fastify";
import { getDashboardStats } from "../../db/dashboard.js";

const dashboardStatsSchema = {
  type: "object",
  properties: {
    vacancies: {
      type: "object",
      properties: {
        total: { type: "integer" },
        byStatus: {
          type: "array",
          items: {
            type: "object",
            properties: {
              status: { type: "string" },
              count: { type: "integer" },
            },
            required: ["status", "count"],
          },
        },
      },
      required: ["total", "byStatus"],
    },
    analyses: {
      type: "object",
      properties: {
        total: { type: "integer" },
        byStatus: {
          type: "array",
          items: {
            type: "object",
            properties: {
              status: { type: "string" },
              count: { type: "integer" },
            },
            required: ["status", "count"],
          },
        },
        byRecommendation: {
          type: "array",
          items: {
            type: "object",
            properties: {
              recommendation: { type: "string" },
              count: { type: "integer" },
            },
            required: ["recommendation", "count"],
          },
        },
        averageScore: { type: ["number", "null"] },
      },
      required: ["total", "byStatus", "byRecommendation", "averageScore"],
    },
  },
  required: ["vacancies", "analyses"],
} as const;

export async function dashboardRoutes(app: FastifyInstance) {
  app.get(
    "/api/dashboard/stats",
    {
      schema: {
        tags: ["Dashboard"],
        summary: "Get dashboard statistics",
        response: {
          200: dashboardStatsSchema,
        },
      },
    },
    async () => {
      return getDashboardStats();
    },
  );
}
