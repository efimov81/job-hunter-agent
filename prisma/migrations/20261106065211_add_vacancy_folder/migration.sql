-- CreateEnum
CREATE TYPE "VacancyFolder" AS ENUM ('INBOX', 'WATCHLIST', 'ARCHIVE');

-- AlterTable
ALTER TABLE "Vacancy" ADD COLUMN     "folder" "VacancyFolder" NOT NULL DEFAULT 'INBOX';

-- CreateIndex
CREATE INDEX "Vacancy_folder_publishedAt_idx" ON "Vacancy"("folder", "publishedAt");
