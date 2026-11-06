
import type { ProviderManager } from "../../providers/provider-manager.js";

import {
  jobFitJsonSchema,
  jobFitSchema,
  type JobFitResult,
} from "./job-fit.schema.js";

import {
  buildJobFitMessages,
  JOB_FIT_PROMPT_VERSION,
} from "./job-fit.prompt.js";

import type { JobFitVacancy } from "./job-fit.prompt.js";

interface AnalyzeJobFitParams {
  profile: unknown;
  vacancy: JobFitVacancy;
  providerManager: ProviderManager;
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

  const managedResponse = await params.providerManager.generate({
    messages,
    responseSchema: jobFitJsonSchema,
  });

  const response = managedResponse.response;

  console.log("[Job Fit] Raw LLM response:", response.content);
  
  let parsedOutput: unknown;

  try {
    parsedOutput = JSON.parse(response.content);
  } catch {
    throw new Error("LLM returned invalid JSON");
  }

  const result = jobFitSchema.parse(parsedOutput);

  return {
    result,
    provider: managedResponse.provider,
    model: managedResponse.model,
    promptVersion: JOB_FIT_PROMPT_VERSION,
    usage: response.usage,
    durationMs: response.durationMs,
  };
}
