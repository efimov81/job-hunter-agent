
import {
  count,
  desc,
  eq,
  inArray,
} from "drizzle-orm";

import { db } from "./drizzle.js";
import {
  vacancy,
  vacancyEmail,
} from "./schema/schema.js";

type EmailType =
  | "UNKNOWN"
  | "EMPLOYER_MESSAGE"
  | "REJECTION"
  | "INTERVIEW"
  | "OTHER";

type NewEmail = {
  gmailMessageId: string;
  sender: string;
  subject: string | null;
  receivedAt: Date | null;
  snippet: string | null;
  text: string | null;
  emailType: EmailType;
  vacancySourceId: string | null;
  vacancySource: "HH" | null;
};

type VacancyFolder = "REJECTED" | "INTERVIEWS";

export async function saveEmails(emails: NewEmail[]) {
  if (emails.length === 0) {
    return { created: 0, linked: 0, moved: 0 };
  }

  // Исключаем письма, которые уже есть в БД.
  const existing = await db
    .select({
      gmailMessageId: vacancyEmail.gmailMessageId,
    })
    .from(vacancyEmail)
    .where(
      inArray(
        vacancyEmail.gmailMessageId,
        emails.map(email => email.gmailMessageId),
      ),
    );

  const existingIds = new Set(
    existing.map(email => email.gmailMessageId),
  );

  const newEmails = emails.filter(
    email => !existingIds.has(email.gmailMessageId),
  );

  if (newEmails.length === 0) {
    return { created: 0, linked: 0, moved: 0 };
  }

  // Собираем ID вакансий отдельно для каждого источника.
  const sourceIds = [
    ...new Set(
      newEmails
        .filter(email => email.vacancySource === "HH")
        .map(email => email.vacancySourceId)
        .filter((id): id is string => id !== null),
    ),
  ];

  // Пока реализован поиск вакансий HH.
  const vacancies = sourceIds.length
    ? await db
      .select({
        id: vacancy.id,
        sourceId: vacancy.sourceId,
      })
      .from(vacancy)
      .where(
        inArray(vacancy.sourceId, sourceIds),
      )
    : [];

  // sourceId -> внутренний ID вакансии.
  const vacancyBySourceId = new Map(
    vacancies.map(item => [item.sourceId, item.id]),
  );

  // Подготавливаем записи для сохранения.
  const records = newEmails.map(
    ({ vacancySourceId, vacancySource, ...email }) => ({
      ...email,
      vacancyId:
        vacancySource === "HH" && vacancySourceId
          ? vacancyBySourceId.get(vacancySourceId) ?? null
          : null,
    }),
  );

  const inserted = await db
    .insert(vacancyEmail)
    .values(records)
    .onConflictDoNothing({
      target: vacancyEmail.gmailMessageId,
    })
    .returning({
      vacancyId: vacancyEmail.vacancyId,
    });

  // Определяем папки только по новым письмам.
  const folderByVacancyId = new Map<string, VacancyFolder>();

  const sortedEmails = [...newEmails].sort(
    (a, b) =>
      (a.receivedAt?.getTime() ?? 0) -
      (b.receivedAt?.getTime() ?? 0),
  );

  for (const email of sortedEmails) {
    if (email.vacancySource !== "HH" || !email.vacancySourceId) {
      continue;
    }

    const vacancyId = vacancyBySourceId.get(email.vacancySourceId);

    if (!vacancyId) continue;

    if (email.emailType === "REJECTION") {
      folderByVacancyId.set(vacancyId, "REJECTED");
    }

    if (email.emailType === "INTERVIEW") {
      folderByVacancyId.set(vacancyId, "INTERVIEWS");
    }
  }

  // Перемещаем вакансии в соответствующие папки.
  let moved = 0;

  for (const folder of ["REJECTED", "INTERVIEWS"] as const) {
    const ids = [...folderByVacancyId.entries()]
      .filter(([, targetFolder]) => targetFolder === folder)
      .map(([id]) => id);

    if (ids.length === 0) continue;

    const updated = await db
      .update(vacancy)
      .set({ folder })
      .where(inArray(vacancy.id, ids))
      .returning({ id: vacancy.id });

    moved += updated.length;
  }

  return {
    created: inserted.length,
    linked: inserted.filter(email => email.vacancyId !== null).length,
    moved,
  };
}

export async function getEmails(page = 1, limit = 20) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const offset = (safePage - 1) * safeLimit;

  const [totalResult, rows] = await Promise.all([
    db
      .select({ count: count() })
      .from(vacancyEmail),

    db
      .select({
        email: vacancyEmail,
        vacancy: {
          id: vacancy.id,
          title: vacancy.title,
          company: vacancy.company,
          url: vacancy.url,
          folder: vacancy.folder,
        },
      })
      .from(vacancyEmail)
      .leftJoin(
        vacancy,
        eq(vacancyEmail.vacancyId, vacancy.id),
      )
      .orderBy(
        desc(vacancyEmail.receivedAt),
        desc(vacancyEmail.createdAt),
      )
      .limit(safeLimit)
      .offset(offset),
  ]);

  const total = totalResult[0].count;

  return {
    items: rows.map(({ email, vacancy: linkedVacancy }) => ({
      ...email,
      vacancy: linkedVacancy?.id ? linkedVacancy : null,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}
