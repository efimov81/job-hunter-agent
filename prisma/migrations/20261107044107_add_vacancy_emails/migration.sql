-- CreateEnum
CREATE TYPE "VacancyEmailType" AS ENUM ('UNKNOWN', 'EMPLOYER_MESSAGE', 'REJECTION', 'INTERVIEW', 'OTHER');

-- CreateTable
CREATE TABLE "VacancyEmail" (
    "id" TEXT NOT NULL,
    "gmailMessageId" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "subject" TEXT,
    "receivedAt" TIMESTAMP(3),
    "snippet" TEXT,
    "text" TEXT,
    "emailType" "VacancyEmailType" NOT NULL DEFAULT 'UNKNOWN',
    "vacancyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VacancyEmail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VacancyEmail_gmailMessageId_key" ON "VacancyEmail"("gmailMessageId");

-- CreateIndex
CREATE INDEX "VacancyEmail_vacancyId_receivedAt_idx" ON "VacancyEmail"("vacancyId", "receivedAt");

-- CreateIndex
CREATE INDEX "VacancyEmail_emailType_receivedAt_idx" ON "VacancyEmail"("emailType", "receivedAt");

-- AddForeignKey
ALTER TABLE "VacancyEmail" ADD CONSTRAINT "VacancyEmail_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
