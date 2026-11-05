
import { searchHHVacanciesBatch } from "./search.js";
import { saveVacancyCard } from "../db/vacancies.js";
import { prisma } from "../db/prisma.js";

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
  const run = await prisma.collectionRun.create({
    data: {
      status: "RUNNING",
      scenarioId: scenarioId ?? undefined,
      querySnapshot: {
        queries,
        perQuery,
      },
    },
  });

  let searched = 0;
  let uniqueFound = 0;

  try {
    const searchResult = await searchHHVacanciesBatch({
      queries,
      perQuery,
    });

    searched = searchResult.items.length;
    uniqueFound = searchResult.totalUnique;

    for (const vacancy of searchResult.items) {
      if (!vacancy.url || !vacancy.title) continue;

      const vacancyId = await saveVacancyCard({
        ...vacancy,
        url: vacancy.url,
        title: vacancy.title,
        workFormat: vacancy.workFormat ?? null,
        cardText: vacancy.cardText ?? null,
      });

      await prisma.collectionResult.upsert({
        where: {
          collectionRunId_vacancyId: {
            collectionRunId: run.id,
            vacancyId,
          },
        },
        create: {
          collectionRunId: run.id,
          vacancyId,
          matchedQueries: vacancy.matchedQueries ?? [],
        },
        update: {
          matchedQueries: vacancy.matchedQueries ?? [],
        },
      });
    }

    await prisma.collectionRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        searchedCount: searched,
        foundCount: uniqueFound,
        finishedAt: new Date(),
      },
    });

    return {
      runId: run.id,
      searched,
      uniqueFound,
    };
  } catch (error) {
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        searchedCount: searched,
        foundCount: uniqueFound,
        error: error instanceof Error
          ? error.message
          : String(error),
        finishedAt: new Date(),
      },
    });

    throw error;
  }
}
