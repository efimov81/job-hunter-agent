
import { eq } from "drizzle-orm";

import { searchHHVacanciesBatch } from "./search.js";
import { saveVacancyCard } from "../db/vacancies.js";
import { db } from "../db/drizzle.js";
import {
  collectionRun,
  collectionResult,
} from "../db/schema/schema.js";

interface SearchOptions {
  queries: string[];
  perQuery?: number;
  scenarioId?: string;
}

export async function searchHHVacancies({
  queries,
  perQuery = 10,
  scenarioId,
}: SearchOptions) {
  const [run] = await db
    .insert(collectionRun)
    .values({
      status: "RUNNING",
      scenarioId: scenarioId ?? null,
      querySnapshot: {
        queries,
        perQuery,
      },
    })
    .returning({
      id: collectionRun.id,
    });

  if (!run) {
    throw new Error("Failed to create collection run");
  }

  let searched = 0;
  let uniqueFound = 0;

  try {
    const searchResult = await searchHHVacanciesBatch({
      queries,
      perQuery,
    });

    searched = searchResult.items.length;
    uniqueFound = searchResult.totalUnique;

    for (const vacancyItem of searchResult.items) {
      if (!vacancyItem.url || !vacancyItem.title) continue;

      const vacancyId = await saveVacancyCard({
        ...vacancyItem,
        url: vacancyItem.url,
        title: vacancyItem.title,
        workFormat: vacancyItem.workFormat ?? null,
        cardText: vacancyItem.cardText ?? null,
      });

      await db
        .insert(collectionResult)
        .values({
          collectionRunId: run.id,
          vacancyId,
          matchedQueries: vacancyItem.matchedQueries ?? [],
        })
        .onConflictDoUpdate({
          target: [
            collectionResult.collectionRunId,
            collectionResult.vacancyId,
          ],
          set: {
            matchedQueries: vacancyItem.matchedQueries ?? [],
          },
        });
    }

    await db
      .update(collectionRun)
      .set({
        status: "COMPLETED",
        searchedCount: searched,
        foundCount: uniqueFound,
        finishedAt: new Date(),
      })
      .where(eq(collectionRun.id, run.id));

    return {
      runId: run.id,
      searched,
      uniqueFound,
    };
  } catch (error) {
    await db
      .update(collectionRun)
      .set({
        status: "FAILED",
        searchedCount: searched,
        foundCount: uniqueFound,
        error: error instanceof Error
          ? error.message
          : String(error),
        finishedAt: new Date(),
      })
      .where(eq(collectionRun.id, run.id));

    throw error;
  }
}
