import { prisma } from "./prisma.js";

export interface VacancyCard {
  id: string; // Внешний ID вакансии HH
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

export type VacancyFolder =
  | "INBOX"
  | "WATCHLIST"
  | "REJECTED"
  | "INTERVIEWS"
  | "ARCHIVE";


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

  // Сегодня / вчера.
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

  // Формат 03.11.2026 или 03.11.2026 в 14:30.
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

  // Русские названия месяцев.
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

    // Если дата без года оказалась в будущем,
    // вероятно, публикация была в прошлом году.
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

  // ISO-даты и другие однозначные числовые форматы.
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
  vacancy: VacancyCard,
): Promise<string> {
  const source = vacancy.source ?? "HH";
  const publishedAt = parseHHDate(vacancy.publishedAt);

  const optionalFields = {
    company: vacancy.company || undefined,
    salary: vacancy.salary || undefined,
    area: vacancy.area || undefined,
    workFormat:
      vacancy.workFormat && vacancy.workFormat !== "не указан"
        ? vacancy.workFormat
        : undefined,
    publishedAt: publishedAt ?? undefined,
    requirement: vacancy.requirement || undefined,
    responsibility: vacancy.responsibility || undefined,
    cardText: vacancy.cardText || undefined,
  };

  const saved = await prisma.vacancy.upsert({
    where: {
      source_sourceId: {
        source,
        sourceId: vacancy.id,
      },
    },
    create: {
      source,
      sourceId: vacancy.id,
      url: vacancy.url,
      title: vacancy.title,
      ...optionalFields,
    },
    update: {
      url: vacancy.url,
      title: vacancy.title,
      ...optionalFields,
    },
    select: {
      id: true,
    },
  });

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
  await prisma.vacancy.update({
    where: { id },
    data: {
      title: details.title || undefined,
      company: details.company || undefined,
      salary: details.salary || undefined,
      description: details.description,
      collectionStatus: "COLLECTED",
      descriptionFetchedAt: new Date(),
      lastFetchError: null,
    },
  });
}

/**
 * Фиксирует ошибку получения полного описания.
 */
export async function markVacancyFetchFailed(
  id: string,
  error?: string,
): Promise<void> {
  await prisma.vacancy.update({
    where: { id },
    data: {
      collectionStatus: "FETCH_FAILED",
      lastFetchError: error ?? "Unknown error",
    },
  });
}

/**
 * Получает вакансии, описание которых ещё нужно загрузить.
 */
export async function getPendingVacancies(
  limit = 20,
  runId?: string,
) {
  return prisma.vacancy.findMany({
    where: {
      collectionStatus: {
        in: ["DISCOVERED", "FETCH_FAILED"],
      },
      ...(runId
        ? {
          collectionResults: {
            some: {
              collectionRunId: runId,
            },
          },
        }
        : {}),
    },
    select: {
      id: true,
      url: true,
      title: true,
    },
    orderBy: {
      createdAt: "asc",
    },
    take: limit,
  });
}

/**
 * Статистика по состояниям сбора.
 */
export async function getVacancyStats() {
  const groups = await prisma.vacancy.groupBy({
    by: ["collectionStatus"],
    _count: {
      _all: true,
    },
  });

  return groups.map((group) => ({
    status: group.collectionStatus,
    count: group._count._all,
  }));
}

/**
 * Получает вакансии для AI-анализа.
 *
 * Если передан agentKey, исключает вакансии,
 * которые этот агент уже успешно проанализировал
 * или сейчас анализирует.
 */
export async function getVacanciesForAnalysis(
  limit = 5,
  agentKey?: string,
) {
  return prisma.vacancy.findMany({
    where: {
      collectionStatus: "COLLECTED",
      description: {
        not: null,
      },
      analyses: {
        none: agentKey
          ? {
            agentKey,
            status: {
              in: ["COMPLETED", "RUNNING", "FAILED"],
            },
          }
          : {
            status: {
              in: ["COMPLETED", "RUNNING", "FAILED"],
            },
          },
      },
    },
    select: {
      id: true,
      sourceId: true,
      url: true,
      title: true,
      company: true,
      salary: true,
      workFormat: true,
      description: true,
      collectionResults: {
        select: {
          matchedQueries: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
    take: limit,
  });
}

export async function getVacancyById(id: string) {
  const vacancy = await prisma.vacancy.findUnique({
    where: { id },
    select: {
      id: true,
      sourceId: true,
      url: true,
      title: true,
      company: true,
      salary: true,
      workFormat: true,
      description: true,
    },
  });

  if (!vacancy) {
    throw new Error(`Vacancy not found: ${id}`);
  }

  if (vacancy.description === null) {
    throw new Error(`Vacancy has no description: ${id}`);
  }

  return {
    ...vacancy,
    description: vacancy.description,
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

  const where = {
    ...(folder ? { folder } : {}),

    ...(filters?.untagged
      ? { tags: { none: {} } }
      : {}),

    ...(!filters?.untagged && tagIds.length > 0
      ? filters?.tagMode === "AND"
        ? {
          AND: tagIds.map((tagId) => ({
            tags: {
              some: { tagId },
            },
          })),
        }
        : {
          tags: {
            some: {
              tagId: { in: tagIds },
            },
          },
        }
      : {}),
  };

  const [total, vacancies] = await Promise.all([
    prisma.vacancy.count({ where }),

    prisma.vacancy.findMany({
      where,
      skip,
      take: safeLimit,

      orderBy: [
        { publishedAt: "desc" },
        { createdAt: "desc" },
      ],

      select: {
        id: true,
        sourceId: true,
        url: true,
        title: true,
        company: true,
        salary: true,
        area: true,
        workFormat: true,
        publishedAt: true,
        collectionStatus: true,
        folder: true,

        tags: {
          select: {
            tag: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },

        analyses: {
          take: 1,
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
            status: true,
            recommendation: true,
            score: true,
            summary: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  return {
    items: vacancies.map(({ analyses, tags, ...vacancy }) => ({
      ...vacancy,
      tags: tags.map(({ tag }) => tag),
      latestAnalysis: analyses[0] ?? null,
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
  const vacancy = await prisma.vacancy.findUnique({
    where: { id },

    include: {
      analyses: {
        orderBy: {
          createdAt: "desc",
        },
      },

      reviews: {
        orderBy: {
          reviewedAt: "desc",
        },
      },

      application: {
        include: {
          events: {
            orderBy: {
              occurredAt: "desc",
            },
          },
        },
      },

      tags: {
        include: {
          tag: true,
        },
      },
    },
  });

  if (!vacancy) {
    return null;
  }

  const { tags, ...vacancyData } = vacancy;

  return {
    ...vacancyData,
    tags: tags.map(({ tag }) => tag),
  };
}

export async function moveVacancy(
  id: string,
  folder: VacancyFolder,
) {
  return prisma.vacancy.update({
    where: { id },
    data: { folder },
    select: {
      id: true,
      folder: true,
    },
  });
}