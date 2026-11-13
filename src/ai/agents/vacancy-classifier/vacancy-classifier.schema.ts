import { z } from "zod/v4";

export const vacancyClassifierSchema = z.object({
  summary: z.string().min(1).max(280),
  selectedTagIds: z.array(z.string().uuid()),
  suggestedTags: z.array(z.string().min(1).max(48)).max(3),
  markers: z.array(z.string().min(1).max(48)).max(8),
});

export type VacancyClassifierResult = z.infer<
  typeof vacancyClassifierSchema
>;

export const vacancyClassifierJsonSchema = z.toJSONSchema(
  vacancyClassifierSchema,
);