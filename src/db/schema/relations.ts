import { relations } from "drizzle-orm/relations";
import {
	vacancy,
	aiAnalysisRun,
	vacancyClassificationRun,
	candidateProfileVersion,
	collectionRun,
	collectionResult,
	humanReview,
	application,
	applicationEvent,
	searchScenario,
	vacancyEmail,
	vacancyTag,
	tag
} from "./schema.js";

export const aiAnalysisRunRelations = relations(aiAnalysisRun, ({ one }) => ({
	vacancy: one(vacancy, {
		fields: [aiAnalysisRun.vacancyId],
		references: [vacancy.id]
	}),
	candidateProfileVersion: one(candidateProfileVersion, {
		fields: [aiAnalysisRun.profileVersionId],
		references: [candidateProfileVersion.id]
	}),
}));

export const vacancyClassificationRunRelations = relations(vacancyClassificationRun, ({ one }) => ({
	vacancy: one(vacancy, {
		fields: [vacancyClassificationRun.vacancyId],
		references: [vacancy.id]
	}),
}));

export const vacancyRelations = relations(vacancy, ({ many }) => ({
	aiAnalysisRuns: many(aiAnalysisRun),
	vacancyClassificationRuns: many(vacancyClassificationRun),
	collectionResults: many(collectionResult),
	humanReviews: many(humanReview),
	applications: many(application),
	vacancyEmails: many(vacancyEmail),
	vacancyTags: many(vacancyTag),
}));

export const candidateProfileVersionRelations = relations(candidateProfileVersion, ({ many }) => ({
	aiAnalysisRuns: many(aiAnalysisRun),
}));

export const collectionResultRelations = relations(collectionResult, ({ one }) => ({
	collectionRun: one(collectionRun, {
		fields: [collectionResult.collectionRunId],
		references: [collectionRun.id]
	}),
	vacancy: one(vacancy, {
		fields: [collectionResult.vacancyId],
		references: [vacancy.id]
	}),
}));

export const collectionRunRelations = relations(collectionRun, ({ one, many }) => ({
	collectionResults: many(collectionResult),
	searchScenario: one(searchScenario, {
		fields: [collectionRun.scenarioId],
		references: [searchScenario.id]
	}),
}));

export const humanReviewRelations = relations(humanReview, ({ one }) => ({
	vacancy: one(vacancy, {
		fields: [humanReview.vacancyId],
		references: [vacancy.id]
	}),
}));

export const applicationRelations = relations(application, ({ one, many }) => ({
	vacancy: one(vacancy, {
		fields: [application.vacancyId],
		references: [vacancy.id]
	}),
	applicationEvents: many(applicationEvent),
}));

export const applicationEventRelations = relations(applicationEvent, ({ one }) => ({
	application: one(application, {
		fields: [applicationEvent.applicationId],
		references: [application.id]
	}),
}));

export const searchScenarioRelations = relations(searchScenario, ({ many }) => ({
	collectionRuns: many(collectionRun),
}));

export const vacancyEmailRelations = relations(vacancyEmail, ({ one }) => ({
	vacancy: one(vacancy, {
		fields: [vacancyEmail.vacancyId],
		references: [vacancy.id]
	}),
}));

export const vacancyTagRelations = relations(vacancyTag, ({ one }) => ({
	vacancy: one(vacancy, {
		fields: [vacancyTag.vacancyId],
		references: [vacancy.id]
	}),
	tag: one(tag, {
		fields: [vacancyTag.tagId],
		references: [tag.id]
	}),
}));

export const tagRelations = relations(tag, ({ many }) => ({
	vacancyTags: many(vacancyTag),
}));