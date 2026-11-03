
import * as cheerio from "cheerio";

export async function getVacancyDetails(url: string) {
  const parsedUrl = new URL(url);

  // Пока разрешаем только публичные вакансии hh.ru
  if (
    parsedUrl.protocol !== "https:" ||
    !(
      parsedUrl.hostname === "hh.ru" ||
      parsedUrl.hostname.endsWith(".hh.ru")
    ) ||
    !/^\/vacancy\/\d+/.test(parsedUrl.pathname)
  ) {
    throw new Error("Unsupported vacancy URL");
  }

  const response = await fetch(parsedUrl.toString(), {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; JobHunter/1.0)",
      "Accept-Language": "ru-RU,ru;q=0.9",
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`HH.ru returned HTTP ${response.status}`);
  }

  // Не позволяем редиректу увести запрос на посторонний сайт
  const finalUrl = new URL(response.url);

  if (
    finalUrl.protocol !== "https:" ||
    !(
      finalUrl.hostname === "hh.ru" ||
      finalUrl.hostname.endsWith(".hh.ru")
    )
  ) {
    throw new Error("Unexpected redirect destination");
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  const title = $("[data-qa='vacancy-title']").first().text().trim();

  const description = $("[data-qa='vacancy-description']")
    .first()
    .text()
    .trim();

  const salary = $("[data-qa='vacancy-salary']").first().text().trim();

  const company = $("[data-qa='vacancy-company-name']")
    .first()
    .text()
    .trim();

  return {
    url: finalUrl.toString(),
    title,
    company,
    salary,
    description,
  };
}
