import type { FastifyInstance } from "fastify";

import {
  createHumanReview,
  updateVacancyApplication,
  type HumanDecision,
  type ApplicationStatus,
} from "../../db/workflow.js";

const HUMAN_DECISIONS: HumanDecision[] = [
  "INTERESTED",
  "MAYBE",
  "NOT_INTERESTED",
];

const APPLICATION_STATUSES: ApplicationStatus[] = [
  "APPLIED",
  "WAITING_RESPONSE",
  "INTERVIEW",
  "REJECTED",
  "OFFER",
  "ACCEPTED",
  "WITHDRAWN",
  "ARCHIVED",
];

interface ReviewBody {
  decision: HumanDecision;
  score?: number;
  notes?: string;
}

interface ApplicationBody {
  status: ApplicationStatus;
  note?: string;
}

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
  additionalProperties: false,
} as const;

const vacancyIdParamsSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
  },
  required: ["id"],
  additionalProperties: false,
} as const;

const humanReviewSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    vacancyId: { type: "string" },
    decision: {
      type: "string",
      enum: HUMAN_DECISIONS,
    },
    score: {
      type: "integer",
      nullable: true,
    },
    notes: {
      type: "string",
      nullable: true,
    },
    viewedAt: {
      type: "string",
      format: "date-time",
      nullable: true,
    },
    reviewedAt: {
      type: "string",
      format: "date-time",
    },
  },
  required: [
    "id",
    "vacancyId",
    "decision",
    "score",
    "notes",
    "viewedAt",
    "reviewedAt",
  ],
  additionalProperties: false,
} as const;

const applicationEventSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    applicationId: { type: "string" },
    fromStatus: {
      type: "string",
      enum: APPLICATION_STATUSES,
      nullable: true,
    },
    toStatus: {
      type: "string",
      enum: APPLICATION_STATUSES,
    },
    note: {
      type: "string",
      nullable: true,
    },
    occurredAt: {
      type: "string",
      format: "date-time",
    },
  },
  required: [
    "id",
    "applicationId",
    "fromStatus",
    "toStatus",
    "note",
    "occurredAt",
  ],
  additionalProperties: false,
} as const;

const applicationSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    vacancyId: { type: "string" },
    status: {
      type: "string",
      enum: APPLICATION_STATUSES,
    },
    appliedAt: {
      type: "string",
      format: "date-time",
      nullable: true,
    },
    notes: {
      type: "string",
      nullable: true,
    },
    createdAt: {
      type: "string",
      format: "date-time",
    },
    updatedAt: {
      type: "string",
      format: "date-time",
    },
    events: {
      type: "array",
      items: applicationEventSchema,
    },
  },
  required: [
    "id",
    "vacancyId",
    "status",
    "appliedAt",
    "notes",
    "createdAt",
    "updatedAt",
    "events",
  ],
  additionalProperties: false,
} as const;

const reviewBodySchema = {
  type: "object",
  properties: {
    decision: {
      type: "string",
      enum: HUMAN_DECISIONS,
    },
    score: {
      type: "integer",
      minimum: 0,
      maximum: 100,
    },
    notes: {
      type: "string",
    },
  },
  required: ["decision"],
  additionalProperties: false,
} as const;

const applicationBodySchema = {
  type: "object",
  properties: {
    status: {
      type: "string",
      enum: APPLICATION_STATUSES,
    },
    note: {
      type: "string",
    },
  },
  required: ["status"],
  additionalProperties: false,
} as const;

export async function workflowRoutes(app: FastifyInstance) {
  // Ручная оценка вакансии
  app.post<{
    Params: { id: string };
    Body: ReviewBody;
  }>(
    "/api/vacancies/:id/review",
    {
      schema: {
        tags: ["Workflow"],
        summary: "Create human review",
        description: "Create a manual review for a vacancy",
        params: vacancyIdParamsSchema,
        body: reviewBodySchema,
        response: {
          201: humanReviewSchema,
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { decision, score, notes } = request.body ?? {};

      if (!HUMAN_DECISIONS.includes(decision)) {
        return reply.code(400).send({
          error: "Invalid decision",
        });
      }

      if (
        score !== undefined &&
        (!Number.isInteger(score) || score < 0 || score > 100)
      ) {
        return reply.code(400).send({
          error: "score must be an integer between 0 and 100",
        });
      }

      if (notes !== undefined && typeof notes !== "string") {
        return reply.code(400).send({
          error: "notes must be a string",
        });
      }

      const review = await createHumanReview(
        request.params.id,
        decision,
        score,
        notes,
      );

      if (!review) {
        return reply.code(404).send({
          error: "Vacancy not found",
        });
      }

      return reply.code(201).send(review);
    },
  );

  // Создание или изменение статуса отклика
  app.put<{
    Params: { id: string };
    Body: ApplicationBody;
  }>(
    "/api/vacancies/:id/application",
    {
      schema: {
        tags: ["Workflow"],
        summary: "Update vacancy application",
        description: "Create or update an application status for a vacancy",
        params: vacancyIdParamsSchema,
        body: applicationBodySchema,
        response: {
          200: applicationSchema,
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { status, note } = request.body ?? {};

      if (!APPLICATION_STATUSES.includes(status)) {
        return reply.code(400).send({
          error: "Invalid application status",
        });
      }

      if (note !== undefined && typeof note !== "string") {
        return reply.code(400).send({
          error: "note must be a string",
        });
      }

      const application = await updateVacancyApplication(
        request.params.id,
        status,
        note,
      );

      if (!application) {
        return reply.code(404).send({
          error: "Vacancy not found",
        });
      }

      return application;
    },
  );
}
