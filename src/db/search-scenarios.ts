
import { desc, eq } from "drizzle-orm";

import { db } from "./drizzle.js";
import { searchScenario } from "./schema/schema.js";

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
  return db
    .select()
    .from(searchScenario)
    .orderBy(desc(searchScenario.createdAt));
}

export async function getSearchScenarioById(id: string) {
  const [scenario] = await db
    .select()
    .from(searchScenario)
    .where(eq(searchScenario.id, id))
    .limit(1);

  return scenario ?? null;
}

export async function createSearchScenario(
  data: CreateSearchScenarioInput,
) {
  const [scenario] = await db
    .insert(searchScenario)
    .values({
      name: data.name,
      description: data.description ?? null,
      queries: data.queries,
      perQuery: data.perQuery ?? 10,
      isActive: data.isActive ?? true,
      updatedAt: new Date(),
    })
    .returning();

  return scenario;
}

export async function updateSearchScenario(
  id: string,
  data: UpdateSearchScenarioInput,
) {
  const [scenario] = await db
    .update(searchScenario)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(searchScenario.id, id))
    .returning();

  if (!scenario) {
    throw new Error(`Search scenario not found: ${id}`);
  }

  return scenario;
}
