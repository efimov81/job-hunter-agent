
import { prisma } from "./prisma.js";

// Получить все теги
export async function getTags() {
  return prisma.tag.findMany({
    orderBy: {
      name: "asc",
    },
    include: {
      _count: {
        select: {
          vacancies: true,
        },
      },
    },
  });
}

// Создать тег
export async function createTag(
  name: string,
  color?: string | null,
) {
  return prisma.tag.create({
    data: {
      name: name.trim(),
      color: color ?? null,
    },
  });
}

// Обновить тег
export async function updateTag(
  id: string,
  name: string,
  color?: string | null,
) {
  return prisma.tag.update({
    where: { id },
    data: {
      name: name.trim(),
      color: color ?? null,
    },
  });
}

// Удалить тег
export async function deleteTag(id: string) {
  return prisma.tag.delete({
    where: { id },
  });
}

// Получить теги вакансии
export async function getVacancyTags(vacancyId: string) {
  const relations = await prisma.vacancyTag.findMany({
    where: { vacancyId },
    include: {
      tag: true,
    },
    orderBy: {
      tag: {
        name: "asc",
      },
    },
  });

  return relations.map(({ tag }) => tag);
}

// Полностью заменить набор тегов вакансии
export async function setVacancyTags(
  vacancyId: string,
  tagIds: string[],
) {
  const uniqueTagIds = [...new Set(tagIds)];

  return prisma.$transaction(async (tx) => {
    const vacancy = await tx.vacancy.findUnique({
      where: { id: vacancyId },
      select: { id: true },
    });

    if (!vacancy) {
      throw new Error(`Vacancy not found: ${vacancyId}`);
    }

    if (uniqueTagIds.length > 0) {
      const count = await tx.tag.count({
        where: {
          id: { in: uniqueTagIds },
        },
      });

      if (count !== uniqueTagIds.length) {
        throw new Error("One or more tags not found");
      }
    }

    await tx.vacancyTag.deleteMany({
      where: { vacancyId },
    });

    if (uniqueTagIds.length > 0) {
      await tx.vacancyTag.createMany({
        data: uniqueTagIds.map((tagId) => ({
          vacancyId,
          tagId,
        })),
      });
    }

    const assignedTags = await tx.vacancyTag.findMany({
      where: { vacancyId },
      include: {
        tag: true,
      },
    });

    return assignedTags.map(({ tag }) => tag);
  });
}
