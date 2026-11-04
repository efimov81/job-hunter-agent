import type { FastifyInstance } from "fastify";
import { getDashboardStats } from "../../db/dashboard.js";

export async function dashboardRoutes(app: FastifyInstance) {
  app.get("/api/dashboard/stats", async () => {
    return getDashboardStats();
  });
}