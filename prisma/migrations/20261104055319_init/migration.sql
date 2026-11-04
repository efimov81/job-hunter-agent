-- CreateEnum
CREATE TYPE "CollectionStatus" AS ENUM ('DISCOVERED', 'COLLECTED', 'FETCH_FAILED');

-- CreateEnum
CREATE TYPE "CollectionRunStatus" AS ENUM ('RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AiRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AiRecommendation" AS ENUM ('APPLY', 'CONSIDER', 'SKIP');

-- CreateEnum
CREATE TYPE "HumanDecision" AS ENUM ('INTERESTED', 'MAYBE', 'NOT_INTERESTED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'WAITING_RESPONSE', 'INTERVIEW', 'REJECTED', 'OFFER', 'ACCEPTED', 'WITHDRAWN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "VacancySource" AS ENUM ('HH');

-- CreateTable
CREATE TABLE "Vacancy" (
    "id" TEXT NOT NULL,
    "source" "VacancySource" NOT NULL DEFAULT 'HH',
    "sourceId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT,
    "salary" TEXT,
    "area" TEXT,
    "workFormat" TEXT,
    "publishedAt" TIMESTAMP(3),
    "requirement" TEXT,
    "responsibility" TEXT,
    "cardText" TEXT,
    "description" TEXT,
    "collectionStatus" "CollectionStatus" NOT NULL DEFAULT 'DISCOVERED',
    "descriptionFetchedAt" TIMESTAMP(3),
    "lastFetchError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vacancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchScenario" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "queries" TEXT[],
    "perQuery" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SearchScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionRun" (
    "id" TEXT NOT NULL,
    "scenarioId" TEXT,
    "status" "CollectionRunStatus" NOT NULL DEFAULT 'RUNNING',
    "querySnapshot" JSONB,
    "searchedCount" INTEGER NOT NULL DEFAULT 0,
    "foundCount" INTEGER NOT NULL DEFAULT 0,
    "collectedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "CollectionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectionResult" (
    "id" TEXT NOT NULL,
    "collectionRunId" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "matchedQueries" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollectionResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateProfileVersion" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "label" TEXT,
    "profile" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateProfileVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiAnalysisRun" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "profileVersionId" TEXT,
    "agentKey" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "status" "AiRunStatus" NOT NULL DEFAULT 'QUEUED',
    "recommendation" "AiRecommendation",
    "score" INTEGER,
    "summary" TEXT,
    "reasons" JSONB,
    "risks" JSONB,
    "missingSkills" JSONB,
    "rawOutput" JSONB,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "totalTokens" INTEGER,
    "costUsd" DECIMAL(12,6),
    "durationMs" INTEGER,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAnalysisRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HumanReview" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "decision" "HumanDecision" NOT NULL,
    "score" INTEGER,
    "notes" TEXT,
    "viewedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HumanReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "appliedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationEvent" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "fromStatus" "ApplicationStatus",
    "toStatus" "ApplicationStatus" NOT NULL,
    "note" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vacancy_url_key" ON "Vacancy"("url");

-- CreateIndex
CREATE INDEX "Vacancy_collectionStatus_createdAt_idx" ON "Vacancy"("collectionStatus", "createdAt");

-- CreateIndex
CREATE INDEX "Vacancy_publishedAt_idx" ON "Vacancy"("publishedAt");

-- CreateIndex
CREATE INDEX "Vacancy_company_idx" ON "Vacancy"("company");

-- CreateIndex
CREATE UNIQUE INDEX "Vacancy_source_sourceId_key" ON "Vacancy"("source", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "SearchScenario_name_key" ON "SearchScenario"("name");

-- CreateIndex
CREATE INDEX "CollectionRun_status_startedAt_idx" ON "CollectionRun"("status", "startedAt");

-- CreateIndex
CREATE INDEX "CollectionResult_vacancyId_idx" ON "CollectionResult"("vacancyId");

-- CreateIndex
CREATE UNIQUE INDEX "CollectionResult_collectionRunId_vacancyId_key" ON "CollectionResult"("collectionRunId", "vacancyId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateProfileVersion_version_key" ON "CandidateProfileVersion"("version");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_vacancyId_createdAt_idx" ON "AiAnalysisRun"("vacancyId", "createdAt");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_provider_model_idx" ON "AiAnalysisRun"("provider", "model");

-- CreateIndex
CREATE INDEX "AiAnalysisRun_agentKey_status_idx" ON "AiAnalysisRun"("agentKey", "status");

-- CreateIndex
CREATE INDEX "HumanReview_vacancyId_reviewedAt_idx" ON "HumanReview"("vacancyId", "reviewedAt");

-- CreateIndex
CREATE INDEX "HumanReview_decision_reviewedAt_idx" ON "HumanReview"("decision", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Application_vacancyId_key" ON "Application"("vacancyId");

-- CreateIndex
CREATE INDEX "ApplicationEvent_applicationId_occurredAt_idx" ON "ApplicationEvent"("applicationId", "occurredAt");

-- AddForeignKey
ALTER TABLE "CollectionRun" ADD CONSTRAINT "CollectionRun_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "SearchScenario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionResult" ADD CONSTRAINT "CollectionResult_collectionRunId_fkey" FOREIGN KEY ("collectionRunId") REFERENCES "CollectionRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectionResult" ADD CONSTRAINT "CollectionResult_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiAnalysisRun" ADD CONSTRAINT "AiAnalysisRun_profileVersionId_fkey" FOREIGN KEY ("profileVersionId") REFERENCES "CandidateProfileVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HumanReview" ADD CONSTRAINT "HumanReview_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
