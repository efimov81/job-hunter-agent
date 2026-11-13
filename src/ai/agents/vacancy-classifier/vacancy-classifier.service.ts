import { ProviderManager } from "../../providers/provider-manager.js";
import { LlmProvidersUnavailableError } from "../../../db/llm-providers.js";
import {
  createTag,
  getTags,
  replaceAiVacancyTags,
} from "../../../db/tags.js";
import { getVacancyById } from "../../../db/vacancies.js";
import {
  completeVacancyClassification,
  createVacancyClassificationRun,
  failVacancyClassification,
  retryVacancyClassification,
} from "../../../db/classifications.js";
import { classifyVacancy } from "./vacancy-classifier.agent.js";
import { VACANCY_CLASSIFIER_PROMPT_VERSION } from "./vacancy-classifier.prompt.js";

const providerManager = new ProviderManager();

export async function classifyVacancyById(vacancyId: string) {
  const [vacancy, tags] = await Promise.all([
    getVacancyById(vacancyId),
    getTags(),
  ]);

  const run = await createVacancyClassificationRun({
    vacancyId,
    provider: "pending",
    model: "pending",
    promptVersion: VACANCY_CLASSIFIER_PROMPT_VERSION,
  });

  try {
    const classification = await classifyVacancy({
      vacancy: {
        title: vacancy.title,
        company: vacancy.company,
        description: vacancy.description,
      },
      tags: tags.map(({ id, name }) => ({ id, name })),
      providerManager,
    });

    const existingTagIds = new Set(tags.map((tag) => tag.id));
    const invalidTagId = classification.result.selectedTagIds.find(
      (id) => !existingTagIds.has(id),
    );

    if (invalidTagId) {
      throw new Error("Classifier selected an unknown tag ID");
    }

    const aiTagIds = new Set(classification.result.selectedTagIds);

    if (aiTagIds.size === 0) {
      const tagsByName = new Map(
        tags.map((tag) => [tag.name.trim().toLocaleLowerCase(), tag.id]),
      );

      for (const suggestedTag of classification.result.suggestedTags) {
        const name = suggestedTag.trim();
        const normalizedName = name.toLocaleLowerCase();

        if (!name) {
          continue;
        }

        const existingTagId = tagsByName.get(normalizedName);

        if (existingTagId) {
          aiTagIds.add(existingTagId);
          continue;
        }

        const createdTag = await createTag(name);
        aiTagIds.add(createdTag.id);
        tagsByName.set(normalizedName, createdTag.id);
      }
    }

    await replaceAiVacancyTags(vacancyId, [...aiTagIds]);

    const completedRun = await completeVacancyClassification({
      runId: run.id,
      provider: classification.provider,
      model: classification.model,
      promptVersion: classification.promptVersion,
      result: classification.result,
      inputTokens: classification.usage.inputTokens,
      outputTokens: classification.usage.outputTokens,
      totalTokens: classification.usage.totalTokens,
      durationMs: classification.durationMs,
    });

    return {
      success: true,
      classificationId: completedRun.id,
      vacancyId: completedRun.vacancyId,
      result: classification.result,
    };
  } catch (error) {
    if (error instanceof LlmProvidersUnavailableError) {
      await retryVacancyClassification(run.id, error);
    } else {
      await failVacancyClassification(run.id, error);
    }

    throw error;
  }
}