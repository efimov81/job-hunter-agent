import type { ProviderManager } from "../../providers/provider-manager.js";
import {
  buildVacancyClassifierMessages,
  VACANCY_CLASSIFIER_PROMPT_VERSION,
  type ClassifierTag,
  type ClassifierVacancy,
} from "./vacancy-classifier.prompt.js";
import {
  vacancyClassifierJsonSchema,
  vacancyClassifierSchema,
  type VacancyClassifierResult,
} from "./vacancy-classifier.schema.js";

interface ClassifyVacancyParams {
  vacancy: ClassifierVacancy;
  tags: ClassifierTag[];
  providerManager: ProviderManager;
}

export async function classifyVacancy(
  params: ClassifyVacancyParams,
): Promise<{
  result: VacancyClassifierResult;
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
  const managedResponse = await params.providerManager.generate({
    messages: buildVacancyClassifierMessages(
      params.vacancy,
      params.tags,
    ),
    responseSchema: vacancyClassifierJsonSchema,
  });

  let parsedOutput: unknown;

  try {
    parsedOutput = JSON.parse(managedResponse.response.content);
  } catch {
    throw new Error("LLM returned invalid JSON");
  }

  const result = vacancyClassifierSchema.parse(parsedOutput);

  return {
    result,
    provider: managedResponse.provider,
    model: managedResponse.model,
    promptVersion: VACANCY_CLASSIFIER_PROMPT_VERSION,
    usage: managedResponse.response.usage,
    durationMs: managedResponse.response.durationMs,
  };
}