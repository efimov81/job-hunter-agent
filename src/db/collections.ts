
import { count, desc, eq, inArray } from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  collectionRun,
  searchScenario,
  collectionResult,
} from "./schema/schema.js";

import { vacancy } from "./schema/schema.js";

export async function getCollections(page = 1, limit = 20) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const offset = (safePage - 1) * safeLimit;

  const [items, totalResult] = await Promise.all([
    db
      .select({
        id: collectionRun.id,
        scenarioId: collectionRun.scenarioId,
        status: collectionRun.status,
        querySnapshot: collectionRun.querySnapshot,
        searchedCount: collectionRun.searchedCount,
        foundCount: collectionRun.foundCount,
        collectedCount: collectionRun.collectedCount,
        failedCount: collectionRun.failedCount,
        error: collectionRun.error,
        startedAt: collectionRun.startedAt,
        finishedAt: collectionRun.finishedAt,
        scenario: {
          id: searchScenario.id,
          name: searchScenario.name,
        },
      })
      .from(collectionRun)
      .leftJoin(
        searchScenario,
        eq(collectionRun.scenarioId, searchScenario.id),
      )
      .orderBy(desc(collectionRun.startedAt))
      .limit(safeLimit)
      .offset(offset),

    db.select({ count: count() }).from(collectionRun),
  ]);

  const runIds = items.map((item) => item.id);

  const resultCounts = runIds.length
    ? await db
        .select({
          collectionRunId: collectionResult.collectionRunId,
          count: count(),
        })
        .from(collectionResult)
        .where(
          inArray(collectionResult.collectionRunId, runIds),
        )
        .groupBy(collectionResult.collectionRunId)
    : [];

  const countsByRunId = new Map(
    resultCounts.map((item) => [item.collectionRunId, item.count]),
  );

  return {
    items: items.map((item) => ({
      ...item,
      scenario: item.scenario?.id ? item.scenario : null,
      _count: {
        results: countsByRunId.get(item.id) ?? 0,
      },
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: totalResult[0].count,
      totalPages: Math.ceil(totalResult[0].count / safeLimit),
    },
  };
}

export async function getCollectionById(id: string) {
  const [run] = await db
    .select({
      id: collectionRun.id,
      scenarioId: collectionRun.scenarioId,
      status: collectionRun.status,
      querySnapshot: collectionRun.querySnapshot,
      searchedCount: collectionRun.searchedCount,
      foundCount: collectionRun.foundCount,
      collectedCount: collectionRun.collectedCount,
      failedCount: collectionRun.failedCount,
      error: collectionRun.error,
      startedAt: collectionRun.startedAt,
      finishedAt: collectionRun.finishedAt,
      scenario: {
        id: searchScenario.id,
        name: searchScenario.name,
      },
    })
    .from(collectionRun)
    .leftJoin(
      searchScenario,
      eq(collectionRun.scenarioId, searchScenario.id),
    )
    .where(eq(collectionRun.id, id))
    .limit(1);

  if (!run) return null;

  const results = await db
    .select({
      id: collectionResult.id,
      collectionRunId: collectionResult.collectionRunId,
      vacancyId: collectionResult.vacancyId,
      matchedQueries: collectionResult.matchedQueries,
      createdAt: collectionResult.createdAt,
      vacancy: {
        id: vacancy.id,
        title: vacancy.title,
        company: vacancy.company,
        url: vacancy.url,
        area: vacancy.area,
        publishedAt: vacancy.publishedAt,
        collectionStatus: vacancy.collectionStatus,
      },
    })
    .from(collectionResult)
    .innerJoin(vacancy, eq(collectionResult.vacancyId, vacancy.id))
    .where(eq(collectionResult.collectionRunId, id))
    .orderBy(desc(collectionResult.createdAt));

  return {
    ...run,
    scenario: run.scenario?.id ? run.scenario : null,
    results,
  };
}
