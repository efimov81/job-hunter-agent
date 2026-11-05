
import { prisma } from "./prisma.js";

export async function getCollections(
  page = 1,
  limit = 20,
) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    prisma.collectionRun.findMany({
      skip,
      take: safeLimit,
      orderBy: {
        startedAt: "desc",
      },
      include: {
        scenario: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            results: true,
          },
        },
      },
    }),

    prisma.collectionRun.count(),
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

export async function getCollectionById(id: string) {
  return prisma.collectionRun.findUnique({
    where: { id },
    include: {
      scenario: {
        select: {
          id: true,
          name: true,
        },
      },
      results: {
        orderBy: {
          createdAt: "desc",
        },
        include: {
          vacancy: {
            select: {
              id: true,
              title: true,
              company: true,
              url: true,
              area: true,
              publishedAt: true,
              collectionStatus: true,
            },
          },
        },
      },
    },
  });
}
