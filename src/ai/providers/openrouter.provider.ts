
import {
  LlmProviderError,
  type LlmProvider,
  type LlmRequest,
  type LlmResponse,
} from "./llm-provider.js";

const OPENROUTER_API_URL =
  "https://openrouter.ai/api/v1/chat/completions";

export class OpenRouterProvider implements LlmProvider {
  readonly name = "openrouter";

  constructor(private readonly apiKey: string) {
    if (!apiKey) {
      throw new Error("OpenRouter API key is not configured");
    }
  }

  async generate(request: LlmRequest): Promise<LlmResponse> {
    const startedAt = Date.now();

    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        max_tokens: 4096,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "job_fit_analysis",
            strict: true,
            schema: request.responseSchema,
          },
        },
        provider: {
          only: ["DeepInfra"],
          require_parameters: true,
        },
      }),
    });

    const data: unknown = await response.json();

    if (!response.ok) {

      if (!response.ok) {
        const error =
          typeof data === "object" &&
            data !== null &&
            "error" in data &&
            typeof data.error === "object" &&
            data.error !== null
            ? data.error
            : null;

        const message =
          error && "message" in error
            ? String(error.message)
            : `OpenRouter API error: HTTP ${response.status}`;

        const errorCode =
          error && "code" in error
            ? String(error.code)
            : "";

        const metadata =
          error && "metadata" in error &&
            typeof error.metadata === "object" &&
            error.metadata !== null
            ? error.metadata
            : null;

        const raw =
          metadata && "raw" in metadata
            ? String(metadata.raw)
            : "";

        const providerCode =
          metadata && "provider_code" in metadata
            ? String(metadata.provider_code)
            : "";

        const rateLimitRemaining =
          response.headers.get("x-ratelimit-remaining");

        const rateLimitReset =
          response.headers.get("x-ratelimit-reset");

        const retryAfterHeader =
          response.headers.get("retry-after");

        const retryAfterSeconds = retryAfterHeader
          ? Number(retryAfterHeader)
          : undefined;

        const details = [
          message,
          errorCode ? `code=${errorCode}` : "",
          providerCode ? `providerCode=${providerCode}` : "",
          raw ? `raw=${raw}` : "",
          rateLimitRemaining
            ? `remaining=${rateLimitRemaining}`
            : "",
          rateLimitReset ? `reset=${rateLimitReset}` : "",
        ].filter(Boolean).join("; ");

        let type:
          | "DAILY_LIMIT"
          | "RATE_LIMIT"
          | "UNAVAILABLE"
          | "AUTH"
          | "OTHER" = "OTHER";

        const normalized = `${message} ${raw}`.toLowerCase();

        if (
          normalized.includes("per day") ||
          normalized.includes("daily") ||
          normalized.includes("quota")
        ) {
          type = "DAILY_LIMIT";
        } else if (response.status === 429) {
          type = "RATE_LIMIT";
        } else if (
          response.status === 401 ||
          response.status === 403
        ) {
          type = "AUTH";
        } else if (response.status >= 500) {
          type = "UNAVAILABLE";
        }

        throw new LlmProviderError(
          details,
          type,
          response.status,
          Number.isFinite(retryAfterSeconds)
            ? retryAfterSeconds
            : undefined,
        );
      }

    }

    if (
      typeof data !== "object" ||
      data === null ||
      !("choices" in data) ||
      !Array.isArray(data.choices) ||
      !data.choices[0] ||
      typeof data.choices[0] !== "object" ||
      !("message" in data.choices[0]) ||
      typeof data.choices[0].message !== "object" ||
      data.choices[0].message === null ||
      !("content" in data.choices[0].message) ||
      typeof data.choices[0].message.content !== "string"
    ) {
      throw new Error("Invalid response structure from OpenRouter API");
    }

    const content = data.choices[0].message.content;

    const usage =
      "usage" in data &&
        typeof data.usage === "object" &&
        data.usage !== null
        ? data.usage
        : null;

    const inputTokens =
      usage && "prompt_tokens" in usage
        ? Number(usage.prompt_tokens)
        : 0;

    const outputTokens =
      usage && "completion_tokens" in usage
        ? Number(usage.completion_tokens)
        : 0;

    const totalTokens =
      usage && "total_tokens" in usage
        ? Number(usage.total_tokens)
        : inputTokens + outputTokens;

    return {
      content,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
      },
      durationMs: Date.now() - startedAt,
    };
  }
}
