CREATE TYPE "public"."VacancyTagSource" AS ENUM('MANUAL', 'AI');--> statement-breakpoint
ALTER TABLE "VacancyTag" ADD COLUMN "source" "VacancyTagSource" DEFAULT 'MANUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "VacancyTag" DROP CONSTRAINT "VacancyTag_pkey";
--> statement-breakpoint
ALTER TABLE "VacancyTag" ADD CONSTRAINT "VacancyTag_pkey" PRIMARY KEY("vacancyId","tagId","source");