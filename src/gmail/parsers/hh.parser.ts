import { load } from "cheerio";
import type { EmailParser, ParsedEmail } from "./types.js";

function isHHSender(sender: string): boolean {
  const email = sender.match(/<([^>]+)>/)?.[1] ?? sender;
  const domain = email.trim().toLowerCase().split("@").pop();

  return domain === "hh.ru" || Boolean(domain?.endsWith(".hh.ru"));
}

function parseHHEmail(subject: string, html: string): ParsedEmail {
  const $ = load(html);

  const paragraphs = $('p[data-qa="mail__text"]')
    .map((_, element) => $(element).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean);

  const text = paragraphs.length
    ? paragraphs.join("\n")
    : $("body").text().replace(/\s+/g, " ").trim();

  let vacancySourceId: string | null = null;
  let vacancyUrl: string | null = null;

  for (const element of $("a[href]").toArray()) {
    const href = $(element).attr("href");
    if (!href) continue;

    try {
      const url = new URL(href);
      const isHH =
        url.hostname === "hh.ru" || url.hostname.endsWith(".hh.ru");
      const match = url.pathname.match(/^\/vacancy\/(\d+)/);

      if (isHH && match) {
        vacancySourceId = match[1];
        vacancyUrl = `https://hh.ru/vacancy/${vacancySourceId}`;
        break;
      }
    } catch {
      // Ignore invalid URLs.
    }
  }

  let emailType: ParsedEmail["emailType"] = "OTHER";

  if (/работодатель не готов пригласить вас/i.test(subject)) {
    emailType = "REJECTION";
  } else if (
    /приглашение.*собеседован|приглашает.*собеседован|собеседован.*приглаш/i.test(subject)
  ) {
    emailType = "INTERVIEW";
  } else if (/сообщение от работодателя/i.test(subject)) {
    emailType = "EMPLOYER_MESSAGE";
  }

  return {
    emailType,
    vacancySource: "HH",
    vacancySourceId,
    vacancyUrl,
    text: vacancyUrl ? `${text}\nСсылка на вакансию: ${vacancyUrl}` : text,
  };
}

export const hhEmailParser: EmailParser = {
  source: "HH",
  matchesSender: isHHSender,
  parse: parseHHEmail,
};
