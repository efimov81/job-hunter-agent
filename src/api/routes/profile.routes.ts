
import type { FastifyInstance } from "fastify";

import {
  getCandidateProfile,
  updateCandidateProfile,
  getProfileVersions,
} from "../../db/profile.js";

const errorSchema = {
  type: "object",
  properties: {
    error: { type: "string" },
  },
  required: ["error"],
} as const;

const skillSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    level: { type: "string" },
    details: { type: "string" },
    commercial: { type: "boolean" },
    experience: { type: "string" },
  },
} as const;

const profileSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    skills: {
      type: "array",
      items: skillSchema,
    },
    preferences: {
      type: "object",
      properties: {
        freelance: { type: "string" },
        employment: {
          type: "array",
          items: { type: "string" },
        },
        riskTolerance: { type: "string" },
      },
    },
    careerDirections: {
      type: "object",
      properties: {
        primary: {
          type: "array",
          items: { type: "string" },
        },
        excluded: {
          type: "array",
          items: { type: "string" },
        },
        secondary: {
          type: "array",
          items: { type: "string" },
        },
      },
    },
    professionalSummary: { type: "string" },
    profileCompleteness: {
      type: "object",
      properties: {
        englishLevel: {
          type: "object",
          properties: {
            level: { type: "string" },
            details: { type: "string" },
            writing: { type: "string" },
            speaking: { type: "string" },
            confidence: { type: "string" },
          },
        },
        employmentHistory: {
          type: "array",
          items: {
            type: "object",
            properties: {
              team: { type: "string" },
              client: { type: "string" },
              period: { type: "string" },
              company: { type: "string" },
              duration: { type: "string" },
              position: { type: "string" },
              technologies: {
                type: "array",
                items: { type: "string" },
              },
              workingLanguage: { type: "string" },
              responsibilities: {
                type: "array",
                items: { type: "string" },
              },
            },
          },
        },
        yearsOfExperience: { type: "string" },
        salaryExpectations: {
          type: "object",
          properties: {
            period: { type: "string" },
            target: { type: "number" },
            currency: { type: "string" },
            grossNet: { type: "string" },
            evaluation: { type: "string" },
            strictMinimum: { type: "boolean" },
          },
        },
        locationPreferences: {
          type: "object",
          properties: {
            city: { type: "string" },
            country: { type: "string" },
            preferredFormat: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
      },
    },
    experienceLimitations: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

const profileVersionSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    version: { type: "integer" },
    label: { type: "string" },
    createdAt: { type: "string", format: "date-time" },
  },
  required: ["id", "version", "label", "createdAt"],
} as const;

const profileResponseSchema = {
  ...profileSchema,
  properties: {
    ...profileSchema.properties,
    version: { type: "integer" },
    label: { type: "string" },
    updatedAt: { type: "string", format: "date-time" },
  },
} as const;

const profileVersionsResponseSchema = {
  type: "array",
  items: profileVersionSchema,
} as const;

export async function profileRoutes(app: FastifyInstance) {
  // Получение текущего профиля
  app.get(
    "/api/profile",
    {
      schema: {
        tags: ["Profile"],
        summary: "Get current candidate profile",
        response: {
          200: profileResponseSchema,
        },
      },
    },
    async () => {
      return getCandidateProfile();
    },
  );

  // Обновление профиля с созданием новой версии
  app.put<{ Body: Record<string, unknown> }>(
    "/api/profile",
    {
      schema: {
        tags: ["Profile"],
        summary: "Update candidate profile",
        body: {
          ...profileSchema,
          additionalProperties: false,
        },
        response: {
          200: profileResponseSchema,
          400: errorSchema,
        },
      },
    },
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

  // История версий профиля
  app.get(
    "/api/profile/versions",
    {
      schema: {
        tags: ["Profile"],
        summary: "Get candidate profile versions",
        response: {
          200: profileVersionsResponseSchema,
        },
      },
    },
    async () => {
      return getProfileVersions();
    },
  );
}
