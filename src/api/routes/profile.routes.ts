import type { FastifyInstance } from "fastify";

import {
  getCandidateProfile,
  updateCandidateProfile,
  getProfileVersions
} from "../../db/profile.js";

export async function profileRoutes(app: FastifyInstance) {
  // Получение текущего профиля
  app.get("/api/profile", async () => {
    return getCandidateProfile();
  });

  // Обновление профиля с созданием новой версии
  app.put<{ Body: Record<string, unknown> }>(
    "/api/profile",
    async (request, reply) => {
      const updates = request.body;

      if (
        typeof updates !== "object" ||
        updates === null ||
        Array.isArray(updates)
      ) {
        return reply.code(400).send({
          error: "Request body must be a JSON object",
        });
      }

      return updateCandidateProfile(updates);
    },
  );

  app.get("/api/profile/versions", async () => {
  return getProfileVersions();
});
}