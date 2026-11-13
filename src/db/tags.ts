
import {
  and,
  asc,
  countDistinct,
  eq,
  inArray,
} from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  tag,
  vacancy,
  vacancyTag,
} from "./schema/schema.js";

// Получить все теги с количеством вакансий
export async function getTags() {
  const rows = await db
    .select({
      id: tag.id,
      name: tag.name,
      color: tag.color,
      createdAt: tag.createdAt,
      updatedAt: tag.updatedAt,
      vacancyCount: countDistinct(vacancyTag.vacancyId),
    })
    .from(tag)
    .leftJoin(vacancyTag, eq(tag.id, vacancyTag.tagId))
    .groupBy(tag.id)
    .orderBy(asc(tag.name));

  return rows.map(({ vacancyCount, ...item }) => ({
    ...item,
    _count: {
      vacancies: vacancyCount,
    },
  }));
}

// Создать тег
export async function createTag(
  name: string,
  color?: string | null,
) {
  const [created] = await db
    .insert(tag)
    .values({
      name: name.trim(),
      color: color ?? null,
    })
    .returning();

  return created;
}

// Обновить тег
export async function updateTag(
  id: string,
  name: string,
  color?: string | null,
) {
  const [updated] = await db
    .update(tag)
    .set({
      name: name.trim(),
      color: color ?? null,
    })
    .where(eq(tag.id, id))
    .returning();

  if (!updated) {
    throw new Error(`Tag not found: ${id}`);
  }

  return updated;
}

// Удалить тег
export async function deleteTag(id: string) {
  const [deleted] = await db
    .delete(tag)
    .where(eq(tag.id, id))
    .returning();

  if (!deleted) {
    throw new Error(`Tag not found: ${id}`);
  }

  return deleted;
}

// Получить теги вакансии
export async function getVacancyTags(vacancyId: string) {
  return db
    .selectDistinct({
      id: tag.id,
      name: tag.name,
      color: tag.color,
      createdAt: tag.createdAt,
      updatedAt: tag.updatedAt,
    })
    .from(vacancyTag)
    .innerJoin(tag, eq(vacancyTag.tagId, tag.id))
    .where(eq(vacancyTag.vacancyId, vacancyId))
    .orderBy(asc(tag.name));
}

async function replaceVacancyTags(
  vacancyId: string,
  tagIds: string[],
  source: "MANUAL" | "AI",
) {
  const uniqueTagIds = [...new Set(tagIds)];

  return db.transaction(async (tx) => {
    const [existingVacancy] = await tx
      .select({ id: vacancy.id })
      .from(vacancy)
      .where(eq(vacancy.id, vacancyId))
      .limit(1);

    if (!existingVacancy) {
      throw new Error(`Vacancy not found: ${vacancyId}`);
    }

    if (uniqueTagIds.length > 0) {
      const existingTags = await tx
        .select({ id: tag.id })
        .from(tag)
        .where(inArray(tag.id, uniqueTagIds));

      if (existingTags.length !== uniqueTagIds.length) {
        throw new Error("One or more tags not found");
      }
    }

    await tx
      .delete(vacancyTag)
      .where(
        and(
          eq(vacancyTag.vacancyId, vacancyId),
          eq(vacancyTag.source, source),
        ),
      );

    if (uniqueTagIds.length > 0) {
      await tx
        .insert(vacancyTag)
        .values(
          uniqueTagIds.map((tagId) => ({
            vacancyId,
            tagId,
            source,
          })),
        );
    }

    return tx
      .selectDistinct({
        id: tag.id,
        name: tag.name,
        color: tag.color,
        createdAt: tag.createdAt,
        updatedAt: tag.updatedAt,
      })
      .from(vacancyTag)
      .innerJoin(tag, eq(vacancyTag.tagId, tag.id))
      .where(eq(vacancyTag.vacancyId, vacancyId))
      .orderBy(asc(tag.name));
  });
}

export async function setVacancyTags(
  vacancyId: string,
  tagIds: string[],
) {
  return replaceVacancyTags(vacancyId, tagIds, "MANUAL");
}

export async function replaceAiVacancyTags(
  vacancyId: string,
  tagIds: string[],
) {
  return replaceVacancyTags(vacancyId, tagIds, "AI");
}
