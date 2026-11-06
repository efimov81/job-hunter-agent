import {
  LlmProviderError,
  type LlmProvider,
  type LlmRequest,
  type LlmResponse,
} from "./llm-provider.js";

const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

export class GroqProvider implements LlmProvider {
  readonly name = "groq";

  constructor(
    private readonly apiKey: string,
  ) {
    if (!apiKey) {
      throw new Error("Groq API key is not configured");
    }
  }

  async generate(request: LlmRequest): Promise<LlmResponse> {
    const startedAt = Date.now();

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "vacancy_analysis",
            strict: true,
            schema: request.responseSchema,
          },
        },
      }),
    });

    const data: unknown = await response.json();

    if (!response.ok) {
      const message =
        typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "object" &&
          data.error !== null &&
          "message" in data.error
          ? String(data.error.message)
          : `Groq API error: HTTP ${response.status}`;

      const errorCode =
        typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "object" &&
          data.error !== null &&
          "code" in data.error
          ? String(data.error.code)
          : "";

      const normalizedMessage = message.toLowerCase();

      let type: "DAILY_LIMIT" | "RATE_LIMIT" | "UNAVAILABLE" | "AUTH" | "OTHER" =
        "OTHER";

      if (
        normalizedMessage.includes("tokens per day") ||
        normalizedMessage.includes("tpd")
      ) {
        type = "DAILY_LIMIT";
      } else if (response.status === 429) {
        type = "RATE_LIMIT";
      } else if (response.status === 401 || response.status === 403) {
        type = "AUTH";
      } else if (response.status >= 500) {
        type = "UNAVAILABLE";
      }

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterSeconds = retryAfterHeader
        ? Number(retryAfterHeader)
        : undefined;

      throw new LlmProviderError(
        `${message}${errorCode ? ` (${errorCode})` : ""}`,
        type,
        response.status,
        Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      );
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
      throw new Error("Invalid response structure from Groq API");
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

    return {
      content,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
      },
      durationMs: Date.now() - startedAt,
    };
  }
}