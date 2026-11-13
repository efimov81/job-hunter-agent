CREATE TABLE "VacancyClassificationRun" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vacancyId" uuid NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"promptVersion" text NOT NULL,
	"status" "AiRunStatus" DEFAULT 'QUEUED' NOT NULL,
	"summary" text,
	"rawOutput" jsonb,
	"inputTokens" integer,
	"outputTokens" integer,
	"totalTokens" integer,
	"durationMs" integer,
	"error" text,
	"startedAt" timestamp (3),
	"completedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "VacancyClassificationRun" ADD CONSTRAINT "VacancyClassificationRun_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "VacancyClassificationRun_provider_model_idx" ON "VacancyClassificationRun" USING btree ("provider","model");--> statement-breakpoint
CREATE INDEX "VacancyClassificationRun_status_idx" ON "VacancyClassificationRun" USING btree ("status");--> statement-breakpoint
CREATE INDEX "VacancyClassificationRun_vacancyId_createdAt_idx" ON "VacancyClassificationRun" USING btree ("vacancyId","createdAt");