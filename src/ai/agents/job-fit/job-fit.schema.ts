import { z } from "zod/v4";

export const jobFitSchema = z.object({
  score: z.number().int().min(0).max(100),
  recommendation: z.enum(["apply", "consider", "skip"]),
  summary: z.string(),
  reasons: z.array(z.string()),
  risks: z.array(z.string()),
  missingSkills: z.array(z.string()),
});

export type JobFitResult = z.infer<typeof jobFitSchema>;
export const jobFitJsonSchema = z.toJSONSchema(jobFitSchema);