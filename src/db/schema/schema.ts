import {
	pgTable,
	uuid,
	timestamp,
	text,
	integer,
	index,
	foreignKey,
	jsonb,
	numeric,
	uniqueIndex,
	boolean,
	date,
	primaryKey,
	pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm"

export const aiRecommendation = pgEnum("AiRecommendation", ['APPLY', 'CONSIDER', 'SKIP'])
export const aiRunStatus = pgEnum("AiRunStatus", ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'])
export const applicationStatus = pgEnum("ApplicationStatus", ['APPLIED', 'WAITING_RESPONSE', 'INTERVIEW', 'REJECTED', 'OFFER', 'ACCEPTED', 'WITHDRAWN', 'ARCHIVED'])
export const collectionRunStatus = pgEnum("CollectionRunStatus", ['RUNNING', 'COMPLETED', 'FAILED'])
export const collectionStatus = pgEnum("CollectionStatus", ['DISCOVERED', 'COLLECTED', 'FETCH_FAILED'])
export const humanDecision = pgEnum("HumanDecision", ['INTERESTED', 'MAYBE', 'NOT_INTERESTED'])
export const vacancyEmailType = pgEnum("VacancyEmailType", ['UNKNOWN', 'EMPLOYER_MESSAGE', 'REJECTION', 'INTERVIEW', 'OTHER'])
export const vacancyFolder = pgEnum("VacancyFolder", ['INBOX', 'WATCHLIST', 'ARCHIVE', 'REJECTED', 'INTERVIEWS'])
export const vacancySource = pgEnum("VacancySource", ['HH', 'RABOTA_RU'])
export const vacancyTagSource = pgEnum("VacancyTagSource", ['MANUAL', 'AI'])


export const aiAnalysisRun = pgTable("AiAnalysisRun", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	vacancyId: uuid().notNull(),
	profileVersionId: uuid(),
	agentKey: text().notNull(),
	provider: text().notNull(),
	model: text().notNull(),
	promptVersion: text().notNull(),
	status: aiRunStatus().default('QUEUED').notNull(),
	recommendation: aiRecommendation(),
	score: integer(),
	summary: text(),
	reasons: jsonb(),
	risks: jsonb(),
	missingSkills: jsonb(),
	rawOutput: jsonb(),
	inputTokens: integer(),
	outputTokens: integer(),
	totalTokens: integer(),
	costUsd: numeric({ precision: 12, scale: 6 }),
	durationMs: integer(),
	error: text(),
	startedAt: timestamp({ precision: 3, mode: 'date' }),
	completedAt: timestamp({ precision: 3, mode: 'date' }),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("AiAnalysisRun_agentKey_status_idx").using("btree", table.agentKey.asc().nullsLast(), table.status.asc().nullsLast()),
	index("AiAnalysisRun_provider_model_idx").using("btree", table.provider.asc().nullsLast(), table.model.asc().nullsLast()),
	index("AiAnalysisRun_vacancyId_createdAt_idx").using("btree", table.vacancyId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "AiAnalysisRun_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
		columns: [table.profileVersionId],
		foreignColumns: [candidateProfileVersion.id],
		name: "AiAnalysisRun_profileVersionId_fkey"
	}).onUpdate("cascade").onDelete("set null"),
]);

export const vacancyClassificationRun = pgTable("VacancyClassificationRun", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	vacancyId: uuid().notNull(),
	provider: text().notNull(),
	model: text().notNull(),
	promptVersion: text().notNull(),
	status: aiRunStatus().default('QUEUED').notNull(),
	summary: text(),
	rawOutput: jsonb(),
	inputTokens: integer(),
	outputTokens: integer(),
	totalTokens: integer(),
	durationMs: integer(),
	error: text(),
	startedAt: timestamp({ precision: 3, mode: 'date' }),
	completedAt: timestamp({ precision: 3, mode: 'date' }),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("VacancyClassificationRun_provider_model_idx").using("btree", table.provider.asc().nullsLast(), table.model.asc().nullsLast()),
	index("VacancyClassificationRun_status_idx").using("btree", table.status.asc().nullsLast()),
	index("VacancyClassificationRun_vacancyId_createdAt_idx").using("btree", table.vacancyId.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "VacancyClassificationRun_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
]);

export const collectionResult = pgTable("CollectionResult", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	collectionRunId: uuid().notNull(),
	vacancyId: uuid().notNull(),
	matchedQueries: text().array(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("CollectionResult_collectionRunId_vacancyId_key").using("btree", table.collectionRunId.asc().nullsLast(), table.vacancyId.asc().nullsLast()),
	index("CollectionResult_vacancyId_idx").using("btree", table.vacancyId.asc().nullsLast()),
	foreignKey({
		columns: [table.collectionRunId],
		foreignColumns: [collectionRun.id],
		name: "CollectionResult_collectionRunId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "CollectionResult_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
]);

export const candidateProfileVersion = pgTable("CandidateProfileVersion", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	version: integer().notNull(),
	label: text(),
	profile: jsonb().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("CandidateProfileVersion_version_key").using("btree", table.version.asc().nullsLast()),
]);

export const humanReview = pgTable("HumanReview", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	vacancyId: uuid().notNull(),
	decision: humanDecision().notNull(),
	score: integer(),
	notes: text(),
	viewedAt: timestamp({ precision: 3, mode: 'date' }),
	reviewedAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("HumanReview_decision_reviewedAt_idx").using("btree", table.decision.asc().nullsLast(), table.reviewedAt.asc().nullsLast()),
	index("HumanReview_vacancyId_reviewedAt_idx").using("btree", table.vacancyId.asc().nullsLast(), table.reviewedAt.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "HumanReview_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
]);

export const application = pgTable("Application", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	vacancyId: uuid().notNull(),
	status: applicationStatus().default('APPLIED').notNull(),
	appliedAt: timestamp({ precision: 3, mode: 'date' }),
	notes: text(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'date' })
  .defaultNow()
  .notNull(),
}, (table) => [
	uniqueIndex("Application_vacancyId_key").using("btree", table.vacancyId.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "Application_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
]);

export const applicationEvent = pgTable("ApplicationEvent", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	applicationId: uuid().notNull(),
	fromStatus: applicationStatus(),
	toStatus: applicationStatus().notNull(),
	note: text(),
	occurredAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("ApplicationEvent_applicationId_occurredAt_idx").using("btree", table.applicationId.asc().nullsLast(), table.occurredAt.asc().nullsLast()),
	foreignKey({
		columns: [table.applicationId],
		foreignColumns: [application.id],
		name: "ApplicationEvent_applicationId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
]);

export const vacancy = pgTable("Vacancy", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	source: vacancySource().default('HH').notNull(),
	sourceId: text().notNull(),
	url: text().notNull(),
	title: text().notNull(),
	company: text(),
	salary: text(),
	area: text(),
	workFormat: text(),
	publishedAt: timestamp({ precision: 3, mode: 'date' }),
	requirement: text(),
	responsibility: text(),
	cardText: text(),
	description: text(),
	collectionStatus: collectionStatus().default('DISCOVERED').notNull(),
	descriptionFetchedAt: timestamp({ precision: 3, mode: 'date' }),
	lastFetchError: text(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'date' })
  .defaultNow()
  .notNull(),
	folder: vacancyFolder().default('INBOX').notNull(),
}, (table) => [
	index("Vacancy_collectionStatus_createdAt_idx").using("btree", table.collectionStatus.asc().nullsLast(), table.createdAt.asc().nullsLast()),
	index("Vacancy_company_idx").using("btree", table.company.asc().nullsLast()),
	index("Vacancy_folder_publishedAt_idx").using("btree", table.folder.asc().nullsLast(), table.publishedAt.asc().nullsLast()),
	index("Vacancy_publishedAt_idx").using("btree", table.publishedAt.asc().nullsLast()),
	uniqueIndex("Vacancy_source_sourceId_key").using("btree", table.source.asc().nullsLast(), table.sourceId.asc().nullsLast()),
	uniqueIndex("Vacancy_url_key").using("btree", table.url.asc().nullsLast()),
]);

export const searchScenario = pgTable("SearchScenario", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	queries: text().array().notNull(),
	perQuery: integer().default(10).notNull(),
	isActive: boolean().default(true).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'date' })
  .defaultNow()
  .notNull(),
}, (table) => [
	uniqueIndex("SearchScenario_name_key").using("btree", table.name.asc().nullsLast()),
]);

export const collectionRun = pgTable("CollectionRun", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	scenarioId: uuid(),
	status: collectionRunStatus().default('RUNNING').notNull(),
	querySnapshot: jsonb(),
	searchedCount: integer().default(0).notNull(),
	foundCount: integer().default(0).notNull(),
	collectedCount: integer().default(0).notNull(),
	failedCount: integer().default(0).notNull(),
	error: text(),
	startedAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	finishedAt: timestamp({ precision: 3, mode: 'date' }),
}, (table) => [
	index("CollectionRun_status_startedAt_idx").using("btree", table.status.asc().nullsLast(), table.startedAt.asc().nullsLast()),
	foreignKey({
		columns: [table.scenarioId],
		foreignColumns: [searchScenario.id],
		name: "CollectionRun_scenarioId_fkey"
	}).onUpdate("cascade").onDelete("set null"),
]);

export const vacancyEmail = pgTable("VacancyEmail", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	gmailMessageId: text().notNull(),
	sender: text().notNull(),
	subject: text(),
	receivedAt: timestamp({ precision: 3, mode: 'date' }),
	snippet: text(),
	text: text(),
	emailType: vacancyEmailType().default('UNKNOWN').notNull(),
	vacancyId: uuid(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("VacancyEmail_emailType_receivedAt_idx").using("btree", table.emailType.asc().nullsLast(), table.receivedAt.asc().nullsLast()),
	uniqueIndex("VacancyEmail_gmailMessageId_key").using("btree", table.gmailMessageId.asc().nullsLast()),
	index("VacancyEmail_vacancyId_receivedAt_idx").using("btree", table.vacancyId.asc().nullsLast(), table.receivedAt.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "VacancyEmail_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("set null"),
]);

export const llmProvider = pgTable("LlmProvider", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	apiKeyEncrypted: text(),
	defaultModel: text().notNull(),
	enabled: boolean().default(true).notNull(),
	priority: integer().default(1).notNull(),
	dailyTokenLimit: integer(),
	usedTokensToday: integer().default(0).notNull(),
	usageDate: date({ mode: "date" }),
	disabledUntil: timestamp({ precision: 3, mode: 'date' }),
	lastError: text(),
	lastErrorAt: timestamp({ precision: 3, mode: 'date' }),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'date' })
  .defaultNow()
  .notNull(),
}, (table) => [
	index("LlmProvider_enabled_priority_idx").using("btree", table.enabled.asc().nullsLast(), table.priority.asc().nullsLast()),
	uniqueIndex("LlmProvider_name_key").using("btree", table.name.asc().nullsLast()),
]);

export const tag = pgTable("Tag", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	color: text(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'date' })
  .defaultNow()
  .notNull(),
}, (table) => [
	uniqueIndex("Tag_name_key").using("btree", table.name.asc().nullsLast()),
]);

export const vacancyTag = pgTable("VacancyTag", {
	vacancyId: uuid().notNull(),
	tagId: uuid().notNull(),
	source: vacancyTagSource().default('MANUAL').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("VacancyTag_tagId_idx").using("btree", table.tagId.asc().nullsLast()),
	foreignKey({
		columns: [table.vacancyId],
		foreignColumns: [vacancy.id],
		name: "VacancyTag_vacancyId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
		columns: [table.tagId],
		foreignColumns: [tag.id],
		name: "VacancyTag_tagId_fkey"
	}).onUpdate("cascade").onDelete("cascade"),
	primaryKey({ columns: [table.vacancyId, table.tagId, table.source], name: "VacancyTag_pkey" }),
]);
