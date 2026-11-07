
import { prisma } from "./prisma.js";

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
  const existing = await prisma.vacancyEmail.findMany({
    where: {
      gmailMessageId: {
        in: emails.map(email => email.gmailMessageId),
      },
    },
    select: {
      gmailMessageId: true,
    },
  });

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
    ? await prisma.vacancy.findMany({
      where: {
        source: "HH",
        sourceId: { in: sourceIds },
      },
      select: {
        id: true,
        sourceId: true,
      },
    })
    : [];

  // sourceId -> внутренний ID вакансии.
  const vacancyBySourceId = new Map(
    vacancies.map(vacancy => [vacancy.sourceId, vacancy.id]),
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

  const result = await prisma.vacancyEmail.createMany({
    data: records,
    skipDuplicates: true,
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

    const update = await prisma.vacancy.updateMany({
      where: {
        id: { in: ids },
      },
      data: { folder },
    });

    moved += update.count;
  }

  return {
    created: result.count,
    linked: records.filter(email => email.vacancyId !== null).length,
    moved,
  };
}

export async function getEmails(page = 1, limit = 20) {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const skip = (safePage - 1) * safeLimit;

  const [total, items] = await Promise.all([
    prisma.vacancyEmail.count(),

    prisma.vacancyEmail.findMany({
      skip,
      take: safeLimit,
      orderBy: [
        { receivedAt: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        vacancy: {
          select: {
            id: true,
            title: true,
            company: true,
            url: true,
            folder: true,
          },
        },
      },
    }),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}
