export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmRequest {
  model: string;
  messages: LlmMessage[];
  responseSchema: object;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface LlmResponse {
  content: string;
  usage: LlmUsage;
  durationMs: number;
}

export interface LlmProvider {
  readonly name: string;

  generate(request: LlmRequest): Promise<LlmResponse>;
}

export type LlmProviderErrorType =
  | "DAILY_LIMIT"
  | "RATE_LIMIT"
  | "UNAVAILABLE"
  | "AUTH"
  | "OTHER";

export class LlmProviderError extends Error {
  constructor(
    message: string,
    public readonly type: LlmProviderErrorType,
    public readonly status?: number,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "LlmProviderError";
  }
}