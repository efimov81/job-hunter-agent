import type { FastifyInstance } from "fastify";

import { getEmails } from "../../db/emails.js";
import { syncGmailEmails } from "../../gmail/sync.js";

type EmailsQuery = {
  page?: number;
  limit?: number;
};

export async function emailsRoutes(app: FastifyInstance) {
  app.get<{ Querystring: EmailsQuery }>(
    "/api/emails",
    {
      schema: {
        tags: ["Emails"],
        summary: "Get saved emails",
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100 },
          },
        },
      },
    },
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

      return getEmails(page, limit);
    },
  );

  app.post(
    "/api/emails/sync",
    {
      schema: {
        tags: ["Emails"],
        summary: "Synchronize emails from Gmail",
      },
    },
    async () => {
      return syncGmailEmails();
    },
  );
}