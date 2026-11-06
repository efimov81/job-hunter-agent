
import {
  getLlmProviders,
  getLlmProviderCredentials,
  addProviderTokenUsage,
  disableLlmProviderUntil,
  recordLlmProviderError,
  LlmProvidersUnavailableError,
} from "../../db/llm-providers.js";

import {
  LlmProviderError,
  type LlmProvider,
  type LlmRequest,
  type LlmResponse,
} from "./llm-provider.js";

import { GroqProvider } from "./groq.provider.js";
import { OpenRouterProvider } from "./openrouter.provider.js";

type LlmRequestInput = Omit<LlmRequest, "model">;

export interface ManagedLlmResponse {
  response: LlmResponse;
  provider: string;
  model: string;
}

function getNextUtcMidnight(): Date {
  const now = new Date();

  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
    ),
  );
}

function createProvider(
  name: string,
  apiKey: string,
): LlmProvider | null {
  switch (name) {
    case "groq":
      return new GroqProvider(apiKey);

    case "openrouter":
      return new OpenRouterProvider(apiKey);

    default:
      return null;
  }
}

export class ProviderManager {
  async generate(
    request: LlmRequestInput,
  ): Promise<ManagedLlmResponse> {
    const providers = await getLlmProviders();
    const now = new Date();
    const today = now.toISOString().slice(0, 10);

    const errors: string[] = [];

    let enabledProviders = 0;
    let temporarilyUnavailable = 0;
    let temporaryFailure = false;

    for (const provider of providers) {
      if (!provider.enabled) {
        continue;
      }

      enabledProviders++;

      if (provider.disabledUntil && provider.disabledUntil > now) {
        temporarilyUnavailable++;
        continue;
      }

      if (provider.dailyTokenLimit !== null) {
        const usageDate = provider.usageDate
          ?.toISOString()
          .slice(0, 10);

        const usedTokens =
          usageDate === today ? provider.usedTokensToday : 0;

        if (usedTokens >= provider.dailyTokenLimit) {
          await disableLlmProviderUntil(
            provider.id,
            getNextUtcMidnight(),
            "Local daily token limit reached",
          );

          temporarilyUnavailable++;
          continue;
        }
      }

      try {
        const credentials = await getLlmProviderCredentials(
          provider.id,
        );

        const adapter = createProvider(
          provider.name,
          credentials.apiKey,
        );

        if (!adapter) {
          errors.push(
            `${provider.name}: unsupported provider`,
          );
          continue;
        }

        const response: LlmResponse = await adapter.generate({
          ...request,
          model: provider.defaultModel,
        });

        await addProviderTokenUsage(
          provider.id,
          response.usage.totalTokens,
        );

        return {
          response,
          provider: provider.name,
          model: provider.defaultModel,
        };
      } catch (error) {
        const providerError =
          error instanceof LlmProviderError
            ? error
            : new LlmProviderError(
                error instanceof Error
                  ? error.message
                  : String(error),
                "OTHER",
              );

        errors.push(
          `${provider.name}: ${providerError.message}`,
        );

        switch (providerError.type) {
          case "DAILY_LIMIT":
            await disableLlmProviderUntil(
              provider.id,
              getNextUtcMidnight(),
              providerError.message,
            );

            temporaryFailure = true;
            break;

          case "RATE_LIMIT": {
            const seconds = Math.max(
              1,
              providerError.retryAfterSeconds ?? 60,
            );

            await disableLlmProviderUntil(
              provider.id,
              new Date(Date.now() + seconds * 1000),
              providerError.message,
            );

            temporaryFailure = true;
            break;
          }

          case "UNAVAILABLE":
            await disableLlmProviderUntil(
              provider.id,
              new Date(Date.now() + 5 * 60 * 1000),
              providerError.message,
            );

            temporaryFailure = true;
            break;

          case "AUTH":
          case "OTHER":
            await recordLlmProviderError(
              provider.id,
              providerError.message,
            );
            break;
        }
      }
    }

    const message =
      errors.length > 0
        ? `All LLM providers failed: ${errors.join("; ")}`
        : "No available LLM providers";

    if (
      temporaryFailure ||
      (errors.length === 0 &&
        enabledProviders > 0 &&
        temporarilyUnavailable > 0)
    ) {
      throw new LlmProvidersUnavailableError(message);
    }

    throw new Error(message);
  }
}
