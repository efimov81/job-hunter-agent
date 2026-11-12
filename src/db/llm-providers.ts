import { asc, eq, sql } from "drizzle-orm";

import { db } from "./drizzle.js";
import { llmProvider } from "./schema/schema.js";

import {
  encryptApiKey,
  decryptApiKey,
} from "../ai/providers/provider-crypto.js";

export interface CreateLlmProviderInput {
  name: string;
  apiKey: string;
  defaultModel: string;
  priority?: number;
  dailyTokenLimit?: number | null;
  enabled?: boolean;
}

export interface UpdateLlmProviderInput {
  apiKey?: string;
  defaultModel?: string;
  priority?: number;
  dailyTokenLimit?: number | null;
  enabled?: boolean;
}

export async function getLlmProviders() {
  const providers = await db
    .select()
    .from(llmProvider)
    .orderBy(
      asc(llmProvider.priority),
      asc(llmProvider.name),
    );

  return providers.map(({ apiKeyEncrypted, ...provider }) => ({
    ...provider,
    hasApiKey: Boolean(apiKeyEncrypted),
  }));
}

export async function getLlmProviderById(id: string) {
  const [provider] = await db
    .select()
    .from(llmProvider)
    .where(eq(llmProvider.id, id))
    .limit(1);

  if (!provider) return null;

  const { apiKeyEncrypted, ...result } = provider;

  return {
    ...result,
    hasApiKey: Boolean(apiKeyEncrypted),
  };
}

export async function getLlmProviderCredentials(id: string) {
  const [provider] = await db
    .select()
    .from(llmProvider)
    .where(eq(llmProvider.id, id))
    .limit(1);

  if (!provider) {
    throw new Error("LLM provider not found");
  }

  if (!provider.apiKeyEncrypted) {
    throw new Error(`API key is not configured for ${provider.name}`);
  }

  return {
    ...provider,
    apiKey: decryptApiKey(provider.apiKeyEncrypted),
  };
}

export async function createLlmProvider(
  input: CreateLlmProviderInput,
) {
  const [provider] = await db
    .insert(llmProvider)
    .values({
      name: input.name.trim().toLowerCase(),
      apiKeyEncrypted: encryptApiKey(input.apiKey),
      defaultModel: input.defaultModel,
      priority: input.priority ?? 1,
      dailyTokenLimit: input.dailyTokenLimit ?? null,
      enabled: input.enabled ?? true,
    })
    .returning({ id: llmProvider.id });

  return getLlmProviderById(provider.id);
}

export async function updateLlmProvider(
  id: string,
  input: UpdateLlmProviderInput,
) {
  const data = {
    ...(input.apiKey !== undefined
      ? { apiKeyEncrypted: encryptApiKey(input.apiKey) }
      : {}),
    ...(input.defaultModel !== undefined
      ? { defaultModel: input.defaultModel }
      : {}),
    ...(input.priority !== undefined
      ? { priority: input.priority }
      : {}),
    ...(input.dailyTokenLimit !== undefined
      ? { dailyTokenLimit: input.dailyTokenLimit }
      : {}),
    ...(input.enabled !== undefined
      ? { enabled: input.enabled }
      : {}),
  };

  if (Object.keys(data).length === 0) {
    const existing = await getLlmProviderById(id);

    if (!existing) {
      throw new Error(`LLM provider not found: ${id}`);
    }

    return existing;
  }

  const [provider] = await db
    .update(llmProvider)
    .set(data)
    .where(eq(llmProvider.id, id))
    .returning({ id: llmProvider.id });

  if (!provider) {
    throw new Error(`LLM provider not found: ${id}`);
  }

  return getLlmProviderById(provider.id);
}

export async function deleteLlmProvider(id: string) {
  const [deleted] = await db
    .delete(llmProvider)
    .where(eq(llmProvider.id, id))
    .returning();

  if (!deleted) {
    throw new Error(`LLM provider not found: ${id}`);
  }

  return deleted;
}

export async function addProviderTokenUsage(
  id: string,
  tokens: number,
) {
  if (!Number.isInteger(tokens) || tokens < 0) {
    throw new Error("Token count must be a non-negative integer");
  }

  // Дата учёта — UTC. Счётчик обнуляется при первом запросе нового дня.
  const today = new Date().toISOString().slice(0, 10);

  await db.execute(sql`
    UPDATE "LlmProvider"
    SET
      "usedTokensToday" = CASE
        WHEN "usageDate" IS DISTINCT FROM ${today}::date
          THEN ${tokens}
        ELSE "usedTokensToday" + ${tokens}
      END,
      "usageDate" = ${today}::date
    WHERE "id" = ${id}
  `);

  const [provider] = await db
    .select()
    .from(llmProvider)
    .where(eq(llmProvider.id, id))
    .limit(1);

  if (!provider) {
    throw new Error(`LLM provider not found: ${id}`);
  }

  return provider;
}

export async function disableLlmProviderUntil(
  id: string,
  until: Date,
  error: string,
) {
  const [provider] = await db
    .update(llmProvider)
    .set({
      disabledUntil: until,
      lastError: error,
      lastErrorAt: new Date(),
    })
    .where(eq(llmProvider.id, id))
    .returning();

  if (!provider) {
    throw new Error(`LLM provider not found: ${id}`);
  }

  return provider;
}

export async function recordLlmProviderError(
  id: string,
  error: string,
) {
  const [provider] = await db
    .update(llmProvider)
    .set({
      lastError: error,
      lastErrorAt: new Date(),
    })
    .where(eq(llmProvider.id, id))
    .returning();

  if (!provider) {
    throw new Error(`LLM provider not found: ${id}`);
  }

  return provider;
}

export class LlmProvidersUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmProvidersUnavailableError";
  }
}