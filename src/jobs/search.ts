
import { chromium } from "playwright";

interface SearchOptions {
  text: string;
  // area?: string;
  page?: number;
  perPage?: number;
}

interface VacancySearchItem {
  title: string | null;
  url: string | null;
  company: string | null;
  salary: string | null;
  area: string | null;
  publishedAt: string | null;
  requirement: string | null;
  responsibility: string | null;
  workFormat: string;
  cardText: string;
}

type ValidVacancySearchItem = VacancySearchItem & {
  title: string;
  url: string;
};

interface BatchVacancy extends VacancySearchItem {
  id: string;
  matchedQueries: string[];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function searchHHVacancies({
  text,
  // area,
  page = 0,
  perPage = 20,
}: SearchOptions) {
  const params = new URLSearchParams({
    text,
    page: String(Math.max(0, page)),
    items_on_page: String(Math.min(Math.max(perPage, 1), 100)),
    schedule: "remote",
  });

  const url = `https://hh.ru/search/vacancy?${params}`;

  const browser = await chromium.launch({
    headless: true,
  });

  try {
    const browserPage = await browser.newPage({
      locale: "ru-RU",
      viewport: { width: 1440, height: 1000 },
    });

    await browserPage.setExtraHTTPHeaders({
      "Accept-Language": "ru-RU,ru;q=0.9",
    });

    const response = await browserPage.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    if (!response?.ok()) {
      throw new Error(
        `HH.ru returned HTTP ${response?.status() ?? "unknown"}`,
      );
    }

    await browserPage
      .locator('[data-qa="vacancy-serp__vacancy"]')
      .first()
      .waitFor({ timeout: 15000 });

    const vacancies = await browserPage.evaluate(() => {
      const cards = document.querySelectorAll<HTMLElement>(
        '[data-qa="vacancy-serp__vacancy"]',
      );

      const result: VacancySearchItem[] = [];

      for (const card of cards) {
        const titleLink = card.querySelector(
          '[data-qa="serp-item__title"]',
        );

        const href = titleLink?.getAttribute("href");
        const cardText = card.innerText;

        let workFormat = "не указан";

        if (/можно удал[её]нно|удал[её]нная работа/i.test(cardText)) {
          workFormat = "remote";
        } else if (/гибрид/i.test(cardText)) {
          workFormat = "hybrid";
        } else if (/на месте работодателя|офис/i.test(cardText)) {
          workFormat = "office";
        }

        result.push({
          title: titleLink?.textContent?.trim() ?? null,
          url: href ? new URL(href, "https://hh.ru").toString() : null,
          company:
            card.querySelector('[data-qa="vacancy-serp__vacancy-employer"]')
              ?.textContent?.trim() ?? null,
          salary:
            card.querySelector('[data-qa="vacancy-serp__vacancy-compensation"]')
              ?.textContent?.trim() ?? null,
          area:
            card.querySelector('[data-qa="vacancy-serp__vacancy-address"]')
              ?.textContent?.trim() ?? null,
          publishedAt:
            card.querySelector('[data-qa="vacancy-serp__vacancy-pubdate"]')
              ?.textContent?.trim() ?? null,
          requirement:
            card.querySelector(
              '[data-qa="vacancy-serp__vacancy_snippet_requirement"]',
            )?.textContent?.trim() ?? null,
          responsibility:
            card.querySelector(
              '[data-qa="vacancy-serp__vacancy_snippet_responsibility"]',
            )?.textContent?.trim() ?? null,
          workFormat,
          cardText,
        });
      }

      return result;
    });

    const totalText = await browserPage
      .locator('[data-qa="vacancies-search-header"]')
      .first()
      .textContent()
      .catch(() => null);

    return {
      query: text,
      searchUrl: url,
      page,
      foundText: totalText?.trim() ?? null,
      count: vacancies.length,
      items: vacancies.filter(
        (item): item is ValidVacancySearchItem =>
          Boolean(item.url && item.title),
      ),
    };
  } finally {
    await browser.close();
  }
}

export async function searchHHVacanciesBatch({
  queries,
  perQuery = 20,
}: {
  queries: string[];
  perQuery?: number;
}) {
  const uniqueQueries = [
    ...new Set(queries.map((q) => q.trim()).filter(Boolean)),
  ];

  const vacancies = new Map<string, BatchVacancy>();

  const searches = [];

  for (const query of uniqueQueries) {
    try {
      const result = await searchHHVacancies({
        text: query,
        perPage: perQuery,
      });

      searches.push({
        query,
        foundText: result.foundText,
        count: result.count,
      });

      for (const item of result.items) {
        const match = item.url?.match(/\/vacancy\/(\d+)/);

        if (!match) {
          continue;
        }

        const id = match[1];
        const existing = vacancies.get(id);

        if (existing) {
          if (!existing.matchedQueries.includes(query)) {
            existing.matchedQueries.push(query);
          }
        } else {
          vacancies.set(id, {
            ...item,
            id,
            matchedQueries: [query],
          });
        }
      }
    } catch (error) {
      searches.push({
        query,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }

     await delay(2000 + Math.random() * 3000);
  }

  return {
    queries: uniqueQueries,
    searches,
    totalUnique: vacancies.size,
    items: Array.from(vacancies.values()),
  };
}
