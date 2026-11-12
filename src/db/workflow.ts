
import { desc, eq } from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  vacancy,
  humanReview,
  application,
  applicationEvent,
} from "./schema/schema.js";

export type HumanDecision =
  | "INTERESTED"
  | "MAYBE"
  | "NOT_INTERESTED";

export type ApplicationStatus =
  | "APPLIED"
  | "WAITING_RESPONSE"
  | "INTERVIEW"
  | "REJECTED"
  | "OFFER"
  | "ACCEPTED"
  | "WITHDRAWN"
  | "ARCHIVED";

export async function createHumanReview(
  vacancyId: string,
  decision: HumanDecision,
  score?: number,
  notes?: string,
) {
  const [existingVacancy] = await db
    .select({ id: vacancy.id })
    .from(vacancy)
    .where(eq(vacancy.id, vacancyId))
    .limit(1);

  if (!existingVacancy) {
    return null;
  }

  const [review] = await db
    .insert(humanReview)
    .values({
      vacancyId,
      decision,
      score: score ?? null,
      notes: notes ?? null,
      reviewedAt: new Date(),
    })
    .returning();

  return review ?? null;
}

export async function updateVacancyApplication(
  vacancyId: string,
  status: ApplicationStatus,
  note?: string,
) {
  return db.transaction(async (tx) => {
    const [existingVacancy] = await tx
      .select({ id: vacancy.id })
      .from(vacancy)
      .where(eq(vacancy.id, vacancyId))
      .limit(1);

    if (!existingVacancy) {
      return null;
    }

    const [current] = await tx
      .select()
      .from(application)
      .where(eq(application.vacancyId, vacancyId))
      .limit(1);

    let applicationId: string;

    if (!current) {
      const [created] = await tx
        .insert(application)
        .values({
          vacancyId,
          status,
          notes: note ?? null,
        })
        .returning({
          id: application.id,
        });

      if (!created) {
        throw new Error("Failed to create application");
      }

      applicationId = created.id;

      await tx.insert(applicationEvent).values({
        applicationId,
        fromStatus: null,
        toStatus: status,
        note: note ?? null,
      });
    } else {
      const [updated] = await tx
        .update(application)
        .set({
          status,
          notes: note ?? current.notes,
        })
        .where(eq(application.id, current.id))
        .returning({
          id: application.id,
        });

      if (!updated) {
        throw new Error("Failed to update application");
      }

      applicationId = updated.id;

      if (current.status !== status) {
        await tx.insert(applicationEvent).values({
          applicationId,
          fromStatus: current.status,
          toStatus: status,
          note: note ?? null,
        });
      }
    }

    const [result] = await tx
      .select()
      .from(application)
      .where(eq(application.id, applicationId))
      .limit(1);

    if (!result) {
      return null;
    }

    const events = await tx
      .select()
      .from(applicationEvent)
      .where(eq(applicationEvent.applicationId, applicationId))
      .orderBy(desc(applicationEvent.occurredAt));

    return {
      ...result,
      events,
    };
  });
}
