
import { prisma } from "./prisma.js";

interface CreateSearchScenarioInput {
  name: string;
  description?: string | null;
  queries: string[];
  perQuery?: number;
  isActive?: boolean;
}

interface UpdateSearchScenarioInput {
  name?: string;
  description?: string | null;
  queries?: string[];
  perQuery?: number;
  isActive?: boolean;
}

export async function getSearchScenarios() {
  return prisma.searchScenario.findMany({
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getSearchScenarioById(id: string) {
  return prisma.searchScenario.findUnique({
    where: { id },
  });
}

export async function createSearchScenario(
  data: CreateSearchScenarioInput,
) {
  return prisma.searchScenario.create({
    data: {
      name: data.name,
      description: data.description ?? null,
      queries: data.queries,
      perQuery: data.perQuery ?? 10,
      isActive: data.isActive ?? true,
    },
  });
}

export async function updateSearchScenario(
  id: string,
  data: UpdateSearchScenarioInput,
) {
  return prisma.searchScenario.update({
    where: { id },
    data,
  });
}
