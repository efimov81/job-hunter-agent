import type { LlmProvider } from "../../providers/llm-provider.js";

import {
  jobFitJsonSchema,
  jobFitSchema,
  type JobFitResult,
} from "./job-fit.schema.js";

import {
  buildJobFitMessages,
  JOB_FIT_PROMPT_VERSION
} from "./job-fit.prompt.js";

import type { JobFitVacancy } from "./job-fit.prompt.js";

interface AnalyzeJobFitParams {
  profile: unknown;
  vacancy: JobFitVacancy;
  provider: LlmProvider;
  model: string;
}

export async function analyzeJobFit(
  params: AnalyzeJobFitParams,
): Promise<{
  result: JobFitResult;
  provider: string;
  model: string;
  promptVersion: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  durationMs: number;
}> {
  const messages = buildJobFitMessages(
    params.profile,
    params.vacancy,
  );

  const response = await params.provider.generate({
    model: params.model,
    messages,
    responseSchema: jobFitJsonSchema,
  });

  let parsedOutput: unknown;

  try {
    parsedOutput = JSON.parse(response.content);
  } catch {
    throw new Error("LLM returned invalid JSON");
  }

  const result = jobFitSchema.parse(parsedOutput);

  return {
    result,
    provider: params.provider.name,
    model: params.model,
    promptVersion: JOB_FIT_PROMPT_VERSION,
    usage: response.usage,
    durationMs: response.durationMs,
  };
}