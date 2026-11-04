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

export async function workflowRoutes(app: FastifyInstance) {
  // Ручная оценка вакансии
  app.post<{
    Params: { id: string };
    Body: ReviewBody;
  }>("/api/vacancies/:id/review", async (request, reply) => {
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
  });

  // Создание или изменение статуса отклика
  app.put<{
    Params: { id: string };
    Body: ApplicationBody;
  }>("/api/vacancies/:id/application", async (request, reply) => {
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
  });
}