
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  notExists,
  sql,
} from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  vacancy,
  vacancyFolder,
  collectionResult,
  aiAnalysisRun,
  vacancyClassificationRun,
  humanReview,
  application,
  applicationEvent,
  vacancyTag,
  tag,
} from "./schema/schema.js";

export interface VacancyCard {
  id: string;
  url: string;
  title: string;
  company: string | null;
  salary: string | null;
  area: string | null;
  workFormat: string | null;
  publishedAt: string | null;
  requirement: string | null;
  responsibility: string | null;
  cardText: string | null;
  matchedQueries: string[];
  source?: "HH" | "RABOTA_RU";
}

export type VacancyFolder = (typeof vacancyFolder.enumValues)[number];

interface VacancyDetails {
  title: string;
  company: string;
  salary: string;
  description: string;
}

/**
 * Преобразует дату публикации HH в Date.
 * Не пытается интерпретировать произвольные русские строки
 * через new Date().
 */
function parseHHDate(value: string | null): Date | null {
  if (!value?.trim()) return null;

  const input = value.trim().toLowerCase();
  const now = new Date();

  const makeDate = (
    year: number,
    month: number,
    day: number,
    hour = 0,
    minute = 0,
  ) => new Date(year, month, day, hour, minute);

  const relativeMatch = input.match(
    /^(сегодня|вчера)(?:\s+в\s+(\d{1,2}):(\d{2}))?$/,
  );

  if (relativeMatch) {
    const date = new Date(now);

    if (relativeMatch[1] === "вчера") {
      date.setDate(date.getDate() - 1);
    }

    if (relativeMatch[2]) {
      date.setHours(
        Number(relativeMatch[2]),
        Number(relativeMatch[3]),
        0,
        0,
      );
    } else {
      date.setHours(0, 0, 0, 0);
    }

    return date;
  }

  const numericMatch = input.match(
    /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+в\s+(\d{1,2}):(\d{2}))?$/,
  );

  if (numericMatch) {
    return makeDate(
      Number(numericMatch[3]),
      Number(numericMatch[2]) - 1,
      Number(numericMatch[1]),
      Number(numericMatch[4] ?? 0),
      Number(numericMatch[5] ?? 0),
    );
  }

  const months: Record<string, number> = {
    января: 0,
    янв: 0,
    февраля: 1,
    фев: 1,
    марта: 2,
    мар: 2,
    апреля: 3,
    апр: 3,
    мая: 4,
    май: 4,
    июня: 5,
    июн: 5,
    июля: 6,
    июл: 6,
    августа: 7,
    авг: 7,
    сентября: 8,
    сен: 8,
    октября: 9,
    окт: 9,
    ноября: 10,
    ноя: 10,
    декабря: 11,
    дек: 11,
  };

  const monthMatch = input.match(
    /^(\d{1,2})\s+([а-яё]+)\.?(?:\s+(\d{4}))?(?:\s+в\s+(\d{1,2}):(\d{2}))?$/,
  );

  if (monthMatch) {
    const day = Number(monthMatch[1]);
    const month = months[monthMatch[2]];

    if (month === undefined) return null;

    let year = Number(monthMatch[3] ?? now.getFullYear());

    let date = makeDate(
      year,
      month,
      day,
      Number(monthMatch[4] ?? 0),
      Number(monthMatch[5] ?? 0),
    );

    if (!monthMatch[3] && date.getTime() > now.getTime()) {
      year--;
      date = makeDate(
        year,
        month,
        day,
        Number(monthMatch[4] ?? 0),
        Number(monthMatch[5] ?? 0),
      );
    }

    return date;
  }

  if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(input)) {
    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

/**
 * Создаёт или обновляет вакансию.
 * Возвращает внутренний Vacancy.id.
 */
export async function saveVacancyCard(
  vacancyCard: VacancyCard,
): Promise<string> {
  const source = vacancyCard.source ?? "HH";
  const publishedAt = parseHHDate(vacancyCard.publishedAt);

  const optionalFields = {
    company: vacancyCard.company || undefined,
    salary: vacancyCard.salary || undefined,
    area: vacancyCard.area || undefined,
    workFormat:
      vacancyCard.workFormat &&
        vacancyCard.workFormat !== "не указан"
        ? vacancyCard.workFormat
        : undefined,
    publishedAt: publishedAt ?? undefined,
    requirement: vacancyCard.requirement || undefined,
    responsibility: vacancyCard.responsibility || undefined,
    cardText: vacancyCard.cardText || undefined,
  };

  const [saved] = await db
    .insert(vacancy)
    .values({
      source,
      sourceId: vacancyCard.id,
      url: vacancyCard.url,
      title: vacancyCard.title,
      ...optionalFields,
    })
    .onConflictDoUpdate({
      target: [vacancy.source, vacancy.sourceId],
      set: {
        url: vacancyCard.url,
        title: vacancyCard.title,
        ...optionalFields,
      },
    })
    .returning({
      id: vacancy.id,
    });

  if (!saved) {
    throw new Error("Failed to save vacancy");
  }

  return saved.id;
}

/**
 * Сохраняет полное описание вакансии.
 * id — внутренний Vacancy.id, не ID HH.
 */
export async function saveVacancyDetails(
  id: string,
  details: VacancyDetails,
): Promise<void> {
  const [updated] = await db
    .update(vacancy)
    .set({
      title: details.title || undefined,
      company: details.company || undefined,
      salary: details.salary || undefined,
      description: details.description,
      collectionStatus: "COLLECTED",
      descriptionFetchedAt: new Date(),
      lastFetchError: null,
    })
    .where(eq(vacancy.id, id))
    .returning({ id: vacancy.id });

  if (!updated) {
    throw new Error(`Vacancy not found: ${id}`);
  }
}

/**
 * Фиксирует ошибку получения полного описания.
 */
export async function markVacancyFetchFailed(
  id: string,
  error?: string,
): Promise<void> {
  const [updated] = await db
    .update(vacancy)
    .set({
      collectionStatus: "FETCH_FAILED",
      lastFetchError: error ?? "Unknown error",
    })
    .where(eq(vacancy.id, id))
    .returning({ id: vacancy.id });

  if (!updated) {
    throw new Error(`Vacancy not found: ${id}`);
  }
}

/**
 * Получает вакансии, описание которых ещё нужно загрузить.
 */
export async function getPendingVacancies(
  limit = 20,
  runId?: string,
) {
  const conditions = [
    inArray(vacancy.collectionStatus, [
      "DISCOVERED",
      "FETCH_FAILED",
    ]),
  ];

  if (runId) {
    conditions.push(
      exists(
        db
          .select({ id: collectionResult.id })
          .from(collectionResult)
          .where(
            and(
              eq(collectionResult.vacancyId, vacancy.id),
              eq(collectionResult.collectionRunId, runId),
            ),
          ),
      ),
    );
  }

  return db
    .select({
      id: vacancy.id,
      url: vacancy.url,
      title: vacancy.title,
    })
    .from(vacancy)
    .where(and(...conditions))
    .orderBy(asc(vacancy.createdAt))
    .limit(limit);
}

function unclassifiedVacancyFilter() {
  const classificationConditions = [
    eq(vacancyClassificationRun.vacancyId, vacancy.id),
    inArray(vacancyClassificationRun.status, ["COMPLETED", "RUNNING"]),
  ];

  return and(
    eq(vacancy.collectionStatus, "COLLECTED"),
    eq(vacancy.folder, "INBOX"),
    isNotNull(vacancy.description),
    notExists(
      db
        .select({ id: vacancyClassificationRun.id })
        .from(vacancyClassificationRun)
        .where(and(...classificationConditions)),
    ),
  );
}

export async function getVacanciesForClassification() {
  return db
    .select({
      id: vacancy.id,
      title: vacancy.title,
    })
    .from(vacancy)
    .where(unclassifiedVacancyFilter())
    .orderBy(asc(vacancy.createdAt));
}

export async function countVacanciesForClassification() {
  const [result] = await db
    .select({ count: count() })
    .from(vacancy)
    .where(unclassifiedVacancyFilter());

  return result?.count ?? 0;
}

/**
 * Статистика по состояниям сбора.
 */
export async function getVacancyStats() {
  const groups = await db
    .select({
      status: vacancy.collectionStatus,
      count: count(),
    })
    .from(vacancy)
    .groupBy(vacancy.collectionStatus);

  return groups;
}

/**
 * Получает вакансии для AI-анализа.
 *
 * Исключает вакансии, которые этот агент уже успешно
 * проанализировал или сейчас анализирует.
 * FAILED также исключается, как и в прежней реализации.
 */
export async function getVacanciesForAnalysis(
  limit = 5,
  agentKey?: string,
) {
  const analysisConditions = [
    eq(aiAnalysisRun.vacancyId, vacancy.id),
    inArray(aiAnalysisRun.status, [
      "COMPLETED",
      "RUNNING",
      "FAILED",
    ]),
  ];

  if (agentKey) {
    analysisConditions.push(
      eq(aiAnalysisRun.agentKey, agentKey),
    );
  }

  const results = await db
    .select({
      id: vacancy.id,
      sourceId: vacancy.sourceId,
      url: vacancy.url,
      title: vacancy.title,
      company: vacancy.company,
      salary: vacancy.salary,
      workFormat: vacancy.workFormat,
      description: vacancy.description,
    })
    .from(vacancy)
    .where(
      and(
        eq(vacancy.collectionStatus, "COLLECTED"),
        isNotNull(vacancy.description),
        notExists(
          db
            .select({ id: aiAnalysisRun.id })
            .from(aiAnalysisRun)
            .where(and(...analysisConditions)),
        ),
      ),
    )
    .orderBy(asc(vacancy.createdAt))
    .limit(limit);

  if (results.length === 0) {
    return [];
  }

  const vacancyIds = results.map((item) => item.id);

  const collectionResults = await db
    .select({
      vacancyId: collectionResult.vacancyId,
      matchedQueries: collectionResult.matchedQueries,
    })
    .from(collectionResult)
    .where(inArray(collectionResult.vacancyId, vacancyIds));

  const queriesByVacancy = new Map<string, string[][]>();

  for (const item of collectionResults) {
    const queries = queriesByVacancy.get(item.vacancyId) ?? [];
    queries.push(item.matchedQueries ?? []);
    queriesByVacancy.set(item.vacancyId, queries);
  }

  return results.map((item) => ({
    ...item,
    collectionResults: (queriesByVacancy.get(item.id) ?? []).map(
      (matchedQueries) => ({ matchedQueries }),
    ),
  }));
}

export async function getVacancyById(id: string) {
  const [result] = await db
    .select({
      id: vacancy.id,
      sourceId: vacancy.sourceId,
      url: vacancy.url,
      title: vacancy.title,
      company: vacancy.company,
      salary: vacancy.salary,
      workFormat: vacancy.workFormat,
      description: vacancy.description,
    })
    .from(vacancy)
    .where(eq(vacancy.id, id))
    .limit(1);

  if (!result) {
    throw new Error(`Vacancy not found: ${id}`);
  }

  if (result.description === null) {
    throw new Error(`Vacancy has no description: ${id}`);
  }

  return {
    ...result,
    description: result.description,
  };
}

export async function getVacancies(
  page = 1,
  limit = 20,
  folder?: VacancyFolder,
  filters?: {
    tagIds?: string[];
    tagMode?: "OR" | "AND";
    untagged?: boolean;
  },
) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const skip = (safePage - 1) * safeLimit;

  const tagIds = [...new Set(filters?.tagIds ?? [])];

  const conditions = [];

  if (folder) {
    conditions.push(eq(vacancy.folder, folder));
  }

  if (filters?.untagged) {
    conditions.push(
      notExists(
        db
          .select({ vacancyId: vacancyTag.vacancyId })
          .from(vacancyTag)
          .where(eq(vacancyTag.vacancyId, vacancy.id)),
      ),
    );
  } else if (tagIds.length > 0) {
    if (filters?.tagMode === "AND") {
      for (const tagId of tagIds) {
        conditions.push(
          exists(
            db
              .select({ vacancyId: vacancyTag.vacancyId })
              .from(vacancyTag)
              .where(
                and(
                  eq(vacancyTag.vacancyId, vacancy.id),
                  eq(vacancyTag.tagId, tagId),
                ),
              ),
          ),
        );
      }
    } else {
      conditions.push(
        exists(
          db
            .select({ vacancyId: vacancyTag.vacancyId })
            .from(vacancyTag)
            .where(
              and(
                eq(vacancyTag.vacancyId, vacancy.id),
                inArray(vacancyTag.tagId, tagIds),
              ),
            ),
        ),
      );
    }
  }

  const whereClause = conditions.length
    ? and(...conditions)
    : undefined;

  const [totalResult, vacancies] = await Promise.all([
    db
      .select({ count: count() })
      .from(vacancy)
      .where(whereClause),

    db
      .select({
        id: vacancy.id,
        sourceId: vacancy.sourceId,
        url: vacancy.url,
        title: vacancy.title,
        company: vacancy.company,
        salary: vacancy.salary,
        area: vacancy.area,
        workFormat: vacancy.workFormat,
        publishedAt: vacancy.publishedAt,
        collectionStatus: vacancy.collectionStatus,
        folder: vacancy.folder,
      })
      .from(vacancy)
      .where(whereClause)
      .orderBy(
        desc(vacancy.publishedAt),
        desc(vacancy.createdAt),
      )
      .limit(safeLimit)
      .offset(skip),
  ]);

  const total = totalResult[0]?.count ?? 0;
  const vacancyIds = vacancies.map((item) => item.id);

  let tagsByVacancy = new Map<
    string,
    { id: string; name: string; color: string | null }[]
  >();

  let latestAnalysisByVacancy = new Map<
    string,
    {
      id: string;
      status: typeof aiAnalysisRun.$inferSelect.status;
      recommendation: typeof aiAnalysisRun.$inferSelect.recommendation;
      score: number | null;
      summary: string | null;
      createdAt: Date;
    }
  >();

  if (vacancyIds.length > 0) {
    const [tagRows, analysisRows] = await Promise.all([
      db
        .selectDistinct({
          vacancyId: vacancyTag.vacancyId,
          id: tag.id,
          name: tag.name,
          color: tag.color,
        })
        .from(vacancyTag)
        .innerJoin(tag, eq(vacancyTag.tagId, tag.id))
        .where(inArray(vacancyTag.vacancyId, vacancyIds)),

      db
        .select({
          id: aiAnalysisRun.id,
          vacancyId: aiAnalysisRun.vacancyId,
          status: aiAnalysisRun.status,
          recommendation: aiAnalysisRun.recommendation,
          score: aiAnalysisRun.score,
          summary: aiAnalysisRun.summary,
          createdAt: aiAnalysisRun.createdAt,
        })
        .from(aiAnalysisRun)
        .where(inArray(aiAnalysisRun.vacancyId, vacancyIds))
        .orderBy(desc(aiAnalysisRun.createdAt)),
    ]);

    for (const item of tagRows) {
      const current = tagsByVacancy.get(item.vacancyId) ?? [];
      current.push({
        id: item.id,
        name: item.name,
        color: item.color,
      });
      tagsByVacancy.set(item.vacancyId, current);
    }

    for (const item of analysisRows) {
      if (!latestAnalysisByVacancy.has(item.vacancyId)) {
        latestAnalysisByVacancy.set(item.vacancyId, {
          id: item.id,
          status: item.status,
          recommendation: item.recommendation,
          score: item.score,
          summary: item.summary,
          createdAt: item.createdAt,
        });
      }
    }
  }

  return {
    items: vacancies.map((item) => ({
      ...item,
      tags: tagsByVacancy.get(item.id) ?? [],
      latestAnalysis: latestAnalysisByVacancy.get(item.id) ?? null,
    })),

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

export async function getVacancyDetails(id: string) {
  const [vacancyResult, analyses, reviews, applicationResult, tags] =
    await Promise.all([
      db
        .select()
        .from(vacancy)
        .where(eq(vacancy.id, id))
        .limit(1),

      db
        .select()
        .from(aiAnalysisRun)
        .where(eq(aiAnalysisRun.vacancyId, id))
        .orderBy(desc(aiAnalysisRun.createdAt)),

      db
        .select()
        .from(humanReview)
        .where(eq(humanReview.vacancyId, id))
        .orderBy(desc(humanReview.reviewedAt)),

      db
        .select()
        .from(application)
        .where(eq(application.vacancyId, id))
        .limit(1),

      db
        .selectDistinct({
          id: tag.id,
          name: tag.name,
          color: tag.color,
        })
        .from(vacancyTag)
        .innerJoin(tag, eq(vacancyTag.tagId, tag.id))
        .where(eq(vacancyTag.vacancyId, id)),
    ]);

  const currentVacancy = vacancyResult[0];

  if (!currentVacancy) {
    return null;
  }

  const currentApplication = applicationResult[0];

  const events = currentApplication
    ? await db
      .select()
      .from(applicationEvent)
      .where(eq(applicationEvent.applicationId, currentApplication.id))
      .orderBy(desc(applicationEvent.occurredAt))
    : [];

  return {
    ...currentVacancy,
    analyses,
    reviews,
    application: currentApplication
      ? {
        ...currentApplication,
        events,
      }
      : null,
    tags,
  };
}

export async function moveVacancy(
  id: string,
  folder: VacancyFolder,
) {
  const [updated] = await db
    .update(vacancy)
    .set({ folder })
    .where(eq(vacancy.id, id))
    .returning({
      id: vacancy.id,
      folder: vacancy.folder,
    });

  return updated ?? null;
}
