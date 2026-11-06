import { prisma } from "./prisma.js";
import { encryptApiKey, decryptApiKey } from "../ai/providers/provider-crypto.js";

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
  const providers = await prisma.llmProvider.findMany({
    orderBy: [
      { priority: "asc" },
      { name: "asc" },
    ],
  });

  return providers.map(({ apiKeyEncrypted, ...provider }) => ({
    ...provider,
    hasApiKey: Boolean(apiKeyEncrypted),
  }));
}

export async function getLlmProviderById(id: string) {
  const provider = await prisma.llmProvider.findUnique({
    where: { id },
  });

  if (!provider) return null;

  const { apiKeyEncrypted, ...result } = provider;

  return {
    ...result,
    hasApiKey: Boolean(apiKeyEncrypted),
  };
}

export async function getLlmProviderCredentials(id: string) {
  const provider = await prisma.llmProvider.findUnique({
    where: { id },
  });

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
  const provider = await prisma.llmProvider.create({
    data: {
      name: input.name.trim().toLowerCase(),
      apiKeyEncrypted: encryptApiKey(input.apiKey),
      defaultModel: input.defaultModel,
      priority: input.priority ?? 1,
      dailyTokenLimit: input.dailyTokenLimit ?? null,
      enabled: input.enabled ?? true,
    },
  });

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

  const provider = await prisma.llmProvider.update({
    where: { id },
    data,
  });

  return getLlmProviderById(provider.id);
}

export async function deleteLlmProvider(id: string) {
  return prisma.llmProvider.delete({
    where: { id },
  });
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

  await prisma.$executeRaw`
    UPDATE "LlmProvider"
    SET
      "usedTokensToday" = CASE
        WHEN "usageDate" IS DISTINCT FROM ${today}::date
          THEN ${tokens}
        ELSE "usedTokensToday" + ${tokens}
      END,
      "usageDate" = ${today}::date,
      "updatedAt" = NOW()
    WHERE "id" = ${id}
  `;

  return prisma.llmProvider.findUniqueOrThrow({
    where: { id },
  });
}

export async function disableLlmProviderUntil(
  id: string,
  until: Date,
  error: string,
) {
  return prisma.llmProvider.update({
    where: { id },
    data: {
      disabledUntil: until,
      lastError: error,
      lastErrorAt: new Date(),
    },
  });
}

export async function recordLlmProviderError(
  id: string,
  error: string,
) {
  return prisma.llmProvider.update({
    where: { id },
    data: {
      lastError: error,
      lastErrorAt: new Date(),
    },
  });
}
export class LlmProvidersUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmProvidersUnavailableError";
  }
}