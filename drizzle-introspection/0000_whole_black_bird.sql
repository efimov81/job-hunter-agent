-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TYPE "public"."AiRecommendation" AS ENUM('APPLY', 'CONSIDER', 'SKIP');--> statement-breakpoint
CREATE TYPE "public"."AiRunStatus" AS ENUM('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."ApplicationStatus" AS ENUM('APPLIED', 'WAITING_RESPONSE', 'INTERVIEW', 'REJECTED', 'OFFER', 'ACCEPTED', 'WITHDRAWN', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."CollectionRunStatus" AS ENUM('RUNNING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."CollectionStatus" AS ENUM('DISCOVERED', 'COLLECTED', 'FETCH_FAILED');--> statement-breakpoint
CREATE TYPE "public"."HumanDecision" AS ENUM('INTERESTED', 'MAYBE', 'NOT_INTERESTED');--> statement-breakpoint
CREATE TYPE "public"."VacancyEmailType" AS ENUM('UNKNOWN', 'EMPLOYER_MESSAGE', 'REJECTION', 'INTERVIEW', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."VacancyFolder" AS ENUM('INBOX', 'WATCHLIST', 'ARCHIVE', 'REJECTED', 'INTERVIEWS');--> statement-breakpoint
CREATE TYPE "public"."VacancySource" AS ENUM('HH', 'RABOTA_RU');--> statement-breakpoint
CREATE TABLE "_prisma_migrations" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"checksum" varchar(64) NOT NULL,
	"finished_at" timestamp with time zone,
	"migration_name" varchar(255) NOT NULL,
	"logs" text,
	"rolled_back_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_steps_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AiAnalysisRun" (
	"id" text PRIMARY KEY NOT NULL,
	"vacancyId" text NOT NULL,
	"profileVersionId" text,
	"agentKey" text NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"promptVersion" text NOT NULL,
	"status" "AiRunStatus" DEFAULT 'QUEUED' NOT NULL,
	"recommendation" "AiRecommendation",
	"score" integer,
	"summary" text,
	"reasons" jsonb,
	"risks" jsonb,
	"missingSkills" jsonb,
	"rawOutput" jsonb,
	"inputTokens" integer,
	"outputTokens" integer,
	"totalTokens" integer,
	"costUsd" numeric(12, 6),
	"durationMs" integer,
	"error" text,
	"startedAt" timestamp(3),
	"completedAt" timestamp(3),
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CollectionResult" (
	"id" text PRIMARY KEY NOT NULL,
	"collectionRunId" text NOT NULL,
	"vacancyId" text NOT NULL,
	"matchedQueries" text[],
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CandidateProfileVersion" (
	"id" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"label" text,
	"profile" jsonb NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "HumanReview" (
	"id" text PRIMARY KEY NOT NULL,
	"vacancyId" text NOT NULL,
	"decision" "HumanDecision" NOT NULL,
	"score" integer,
	"notes" text,
	"viewedAt" timestamp(3),
	"reviewedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Application" (
	"id" text PRIMARY KEY NOT NULL,
	"vacancyId" text NOT NULL,
	"status" "ApplicationStatus" DEFAULT 'APPLIED' NOT NULL,
	"appliedAt" timestamp(3),
	"notes" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ApplicationEvent" (
	"id" text PRIMARY KEY NOT NULL,
	"applicationId" text NOT NULL,
	"fromStatus" "ApplicationStatus",
	"toStatus" "ApplicationStatus" NOT NULL,
	"note" text,
	"occurredAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Vacancy" (
	"id" text PRIMARY KEY NOT NULL,
	"source" "VacancySource" DEFAULT 'HH' NOT NULL,
	"sourceId" text NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"company" text,
	"salary" text,
	"area" text,
	"workFormat" text,
	"publishedAt" timestamp(3),
	"requirement" text,
	"responsibility" text,
	"cardText" text,
	"description" text,
	"collectionStatus" "CollectionStatus" DEFAULT 'DISCOVERED' NOT NULL,
	"descriptionFetchedAt" timestamp(3),
	"lastFetchError" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	"folder" "VacancyFolder" DEFAULT 'INBOX' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "SearchScenario" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"queries" text[],
	"perQuery" integer DEFAULT 10 NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CollectionRun" (
	"id" text PRIMARY KEY NOT NULL,
	"scenarioId" text,
	"status" "CollectionRunStatus" DEFAULT 'RUNNING' NOT NULL,
	"querySnapshot" jsonb,
	"searchedCount" integer DEFAULT 0 NOT NULL,
	"foundCount" integer DEFAULT 0 NOT NULL,
	"collectedCount" integer DEFAULT 0 NOT NULL,
	"failedCount" integer DEFAULT 0 NOT NULL,
	"error" text,
	"startedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"finishedAt" timestamp(3)
);
--> statement-breakpoint
CREATE TABLE "VacancyEmail" (
	"id" text PRIMARY KEY NOT NULL,
	"gmailMessageId" text NOT NULL,
	"sender" text NOT NULL,
	"subject" text,
	"receivedAt" timestamp(3),
	"snippet" text,
	"text" text,
	"emailType" "VacancyEmailType" DEFAULT 'UNKNOWN' NOT NULL,
	"vacancyId" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "LlmProvider" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"apiKeyEncrypted" text,
	"defaultModel" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"priority" integer DEFAULT 1 NOT NULL,
	"dailyTokenLimit" integer,
	"usedTokensToday" integer DEFAULT 0 NOT NULL,
	"usageDate" date,
	"disabledUntil" timestamp(3),
	"lastError" text,
	"lastErrorAt" timestamp(3),
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Tag" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"color" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "VacancyTag" (
	"vacancyId" text NOT NULL,
	"tagId" text NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "VacancyTag_pkey" PRIMARY KEY("vacancyId","tagId")
);
--> statement-breakpoint
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_profileVersionId_fkey" FOREIGN KEY ("profileVersionId") REFERENCES "public"."CandidateProfileVersion"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CollectionResult" ADD CONSTRAINT "CollectionResult_collectionRunId_fkey" FOREIGN KEY ("collectionRunId") REFERENCES "public"."CollectionRun"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CollectionResult" ADD CONSTRAINT "CollectionResult_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "HumanReview" ADD CONSTRAINT "HumanReview_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Application" ADD CONSTRAINT "Application_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "public"."Application"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CollectionRun" ADD CONSTRAINT "CollectionRun_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "public"."SearchScenario"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VacancyEmail" ADD CONSTRAINT "VacancyEmail_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VacancyTag" ADD CONSTRAINT "VacancyTag_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "public"."Vacancy"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VacancyTag" ADD CONSTRAINT "VacancyTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "public"."Tag"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "AiAnalysisRun_agentKey_status_idx" ON "AiAnalysisRun" USING btree ("agentKey" text_ops,"status" enum_ops);--> statement-breakpoint
CREATE INDEX "AiAnalysisRun_provider_model_idx" ON "AiAnalysisRun" USING btree ("provider" text_ops,"model" text_ops);--> statement-breakpoint
CREATE INDEX "AiAnalysisRun_vacancyId_createdAt_idx" ON "AiAnalysisRun" USING btree ("vacancyId" timestamp_ops,"createdAt" timestamp_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "CollectionResult_collectionRunId_vacancyId_key" ON "CollectionResult" USING btree ("collectionRunId" text_ops,"vacancyId" text_ops);--> statement-breakpoint
CREATE INDEX "CollectionResult_vacancyId_idx" ON "CollectionResult" USING btree ("vacancyId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "CandidateProfileVersion_version_key" ON "CandidateProfileVersion" USING btree ("version" int4_ops);--> statement-breakpoint
CREATE INDEX "HumanReview_decision_reviewedAt_idx" ON "HumanReview" USING btree ("decision" timestamp_ops,"reviewedAt" enum_ops);--> statement-breakpoint
CREATE INDEX "HumanReview_vacancyId_reviewedAt_idx" ON "HumanReview" USING btree ("vacancyId" timestamp_ops,"reviewedAt" timestamp_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "Application_vacancyId_key" ON "Application" USING btree ("vacancyId" text_ops);--> statement-breakpoint
CREATE INDEX "ApplicationEvent_applicationId_occurredAt_idx" ON "ApplicationEvent" USING btree ("applicationId" text_ops,"occurredAt" text_ops);--> statement-breakpoint
CREATE INDEX "Vacancy_collectionStatus_createdAt_idx" ON "Vacancy" USING btree ("collectionStatus" timestamp_ops,"createdAt" enum_ops);--> statement-breakpoint
CREATE INDEX "Vacancy_company_idx" ON "Vacancy" USING btree ("company" text_ops);--> statement-breakpoint
CREATE INDEX "Vacancy_folder_publishedAt_idx" ON "Vacancy" USING btree ("folder" enum_ops,"publishedAt" enum_ops);--> statement-breakpoint
CREATE INDEX "Vacancy_publishedAt_idx" ON "Vacancy" USING btree ("publishedAt" timestamp_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "Vacancy_source_sourceId_key" ON "Vacancy" USING btree ("source" enum_ops,"sourceId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "Vacancy_url_key" ON "Vacancy" USING btree ("url" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "SearchScenario_name_key" ON "SearchScenario" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "CollectionRun_status_startedAt_idx" ON "CollectionRun" USING btree ("status" timestamp_ops,"startedAt" timestamp_ops);--> statement-breakpoint
CREATE INDEX "VacancyEmail_emailType_receivedAt_idx" ON "VacancyEmail" USING btree ("emailType" timestamp_ops,"receivedAt" enum_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "VacancyEmail_gmailMessageId_key" ON "VacancyEmail" USING btree ("gmailMessageId" text_ops);--> statement-breakpoint
CREATE INDEX "VacancyEmail_vacancyId_receivedAt_idx" ON "VacancyEmail" USING btree ("vacancyId" timestamp_ops,"receivedAt" timestamp_ops);--> statement-breakpoint
CREATE INDEX "LlmProvider_enabled_priority_idx" ON "LlmProvider" USING btree ("enabled" int4_ops,"priority" int4_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "LlmProvider_name_key" ON "LlmProvider" USING btree ("name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "VacancyTag_tagId_idx" ON "VacancyTag" USING btree ("tagId" text_ops);
*/