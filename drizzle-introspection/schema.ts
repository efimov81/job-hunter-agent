import { pgTable, varchar, timestamp, text, integer, index, foreignKey, jsonb, numeric, uniqueIndex, boolean, date, primaryKey, pgEnum } from "drizzle-orm/pg-core"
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


export const prismaMigrations = pgTable("_prisma_migrations", {
	id: varchar({ length: 36 }).primaryKey().notNull(),
	checksum: varchar({ length: 64 }).notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: 'string' }),
	migrationName: varchar("migration_name", { length: 255 }).notNull(),
	logs: text(),
	rolledBackAt: timestamp("rolled_back_at", { withTimezone: true, mode: 'string' }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	appliedStepsCount: integer("applied_steps_count").default(0).notNull(),
});

export const aiAnalysisRun = pgTable("AiAnalysisRun", {
	id: text().primaryKey().notNull(),
	vacancyId: text().notNull(),
	profileVersionId: text(),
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
	costUsd: numeric({ precision: 12, scale:  6 }),
	durationMs: integer(),
	error: text(),
	startedAt: timestamp({ precision: 3, mode: 'string' }),
	completedAt: timestamp({ precision: 3, mode: 'string' }),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("AiAnalysisRun_agentKey_status_idx").using("btree", table.agentKey.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("enum_ops")),
	index("AiAnalysisRun_provider_model_idx").using("btree", table.provider.asc().nullsLast().op("text_ops"), table.model.asc().nullsLast().op("text_ops")),
	index("AiAnalysisRun_vacancyId_createdAt_idx").using("btree", table.vacancyId.asc().nullsLast().op("timestamp_ops"), table.createdAt.asc().nullsLast().op("timestamp_ops")),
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

export const collectionResult = pgTable("CollectionResult", {
	id: text().primaryKey().notNull(),
	collectionRunId: text().notNull(),
	vacancyId: text().notNull(),
	matchedQueries: text().array(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("CollectionResult_collectionRunId_vacancyId_key").using("btree", table.collectionRunId.asc().nullsLast().op("text_ops"), table.vacancyId.asc().nullsLast().op("text_ops")),
	index("CollectionResult_vacancyId_idx").using("btree", table.vacancyId.asc().nullsLast().op("text_ops")),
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
	id: text().primaryKey().notNull(),
	version: integer().notNull(),
	label: text(),
	profile: jsonb().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("CandidateProfileVersion_version_key").using("btree", table.version.asc().nullsLast().op("int4_ops")),
]);

export const humanReview = pgTable("HumanReview", {
	id: text().primaryKey().notNull(),
	vacancyId: text().notNull(),
	decision: humanDecision().notNull(),
	score: integer(),
	notes: text(),
	viewedAt: timestamp({ precision: 3, mode: 'string' }),
	reviewedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("HumanReview_decision_reviewedAt_idx").using("btree", table.decision.asc().nullsLast().op("timestamp_ops"), table.reviewedAt.asc().nullsLast().op("enum_ops")),
	index("HumanReview_vacancyId_reviewedAt_idx").using("btree", table.vacancyId.asc().nullsLast().op("timestamp_ops"), table.reviewedAt.asc().nullsLast().op("timestamp_ops")),
	foreignKey({
			columns: [table.vacancyId],
			foreignColumns: [vacancy.id],
			name: "HumanReview_vacancyId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const application = pgTable("Application", {
	id: text().primaryKey().notNull(),
	vacancyId: text().notNull(),
	status: applicationStatus().default('APPLIED').notNull(),
	appliedAt: timestamp({ precision: 3, mode: 'string' }),
	notes: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("Application_vacancyId_key").using("btree", table.vacancyId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.vacancyId],
			foreignColumns: [vacancy.id],
			name: "Application_vacancyId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const applicationEvent = pgTable("ApplicationEvent", {
	id: text().primaryKey().notNull(),
	applicationId: text().notNull(),
	fromStatus: applicationStatus(),
	toStatus: applicationStatus().notNull(),
	note: text(),
	occurredAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("ApplicationEvent_applicationId_occurredAt_idx").using("btree", table.applicationId.asc().nullsLast().op("text_ops"), table.occurredAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.applicationId],
			foreignColumns: [application.id],
			name: "ApplicationEvent_applicationId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const vacancy = pgTable("Vacancy", {
	id: text().primaryKey().notNull(),
	source: vacancySource().default('HH').notNull(),
	sourceId: text().notNull(),
	url: text().notNull(),
	title: text().notNull(),
	company: text(),
	salary: text(),
	area: text(),
	workFormat: text(),
	publishedAt: timestamp({ precision: 3, mode: 'string' }),
	requirement: text(),
	responsibility: text(),
	cardText: text(),
	description: text(),
	collectionStatus: collectionStatus().default('DISCOVERED').notNull(),
	descriptionFetchedAt: timestamp({ precision: 3, mode: 'string' }),
	lastFetchError: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
	folder: vacancyFolder().default('INBOX').notNull(),
}, (table) => [
	index("Vacancy_collectionStatus_createdAt_idx").using("btree", table.collectionStatus.asc().nullsLast().op("timestamp_ops"), table.createdAt.asc().nullsLast().op("enum_ops")),
	index("Vacancy_company_idx").using("btree", table.company.asc().nullsLast().op("text_ops")),
	index("Vacancy_folder_publishedAt_idx").using("btree", table.folder.asc().nullsLast().op("enum_ops"), table.publishedAt.asc().nullsLast().op("enum_ops")),
	index("Vacancy_publishedAt_idx").using("btree", table.publishedAt.asc().nullsLast().op("timestamp_ops")),
	uniqueIndex("Vacancy_source_sourceId_key").using("btree", table.source.asc().nullsLast().op("enum_ops"), table.sourceId.asc().nullsLast().op("text_ops")),
	uniqueIndex("Vacancy_url_key").using("btree", table.url.asc().nullsLast().op("text_ops")),
]);

export const searchScenario = pgTable("SearchScenario", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	queries: text().array(),
	perQuery: integer().default(10).notNull(),
	isActive: boolean().default(true).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("SearchScenario_name_key").using("btree", table.name.asc().nullsLast().op("text_ops")),
]);

export const collectionRun = pgTable("CollectionRun", {
	id: text().primaryKey().notNull(),
	scenarioId: text(),
	status: collectionRunStatus().default('RUNNING').notNull(),
	querySnapshot: jsonb(),
	searchedCount: integer().default(0).notNull(),
	foundCount: integer().default(0).notNull(),
	collectedCount: integer().default(0).notNull(),
	failedCount: integer().default(0).notNull(),
	error: text(),
	startedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	finishedAt: timestamp({ precision: 3, mode: 'string' }),
}, (table) => [
	index("CollectionRun_status_startedAt_idx").using("btree", table.status.asc().nullsLast().op("timestamp_ops"), table.startedAt.asc().nullsLast().op("timestamp_ops")),
	foreignKey({
			columns: [table.scenarioId],
			foreignColumns: [searchScenario.id],
			name: "CollectionRun_scenarioId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const vacancyEmail = pgTable("VacancyEmail", {
	id: text().primaryKey().notNull(),
	gmailMessageId: text().notNull(),
	sender: text().notNull(),
	subject: text(),
	receivedAt: timestamp({ precision: 3, mode: 'string' }),
	snippet: text(),
	text: text(),
	emailType: vacancyEmailType().default('UNKNOWN').notNull(),
	vacancyId: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("VacancyEmail_emailType_receivedAt_idx").using("btree", table.emailType.asc().nullsLast().op("timestamp_ops"), table.receivedAt.asc().nullsLast().op("enum_ops")),
	uniqueIndex("VacancyEmail_gmailMessageId_key").using("btree", table.gmailMessageId.asc().nullsLast().op("text_ops")),
	index("VacancyEmail_vacancyId_receivedAt_idx").using("btree", table.vacancyId.asc().nullsLast().op("timestamp_ops"), table.receivedAt.asc().nullsLast().op("timestamp_ops")),
	foreignKey({
			columns: [table.vacancyId],
			foreignColumns: [vacancy.id],
			name: "VacancyEmail_vacancyId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const llmProvider = pgTable("LlmProvider", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	apiKeyEncrypted: text(),
	defaultModel: text().notNull(),
	enabled: boolean().default(true).notNull(),
	priority: integer().default(1).notNull(),
	dailyTokenLimit: integer(),
	usedTokensToday: integer().default(0).notNull(),
	usageDate: date(),
	disabledUntil: timestamp({ precision: 3, mode: 'string' }),
	lastError: text(),
	lastErrorAt: timestamp({ precision: 3, mode: 'string' }),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("LlmProvider_enabled_priority_idx").using("btree", table.enabled.asc().nullsLast().op("int4_ops"), table.priority.asc().nullsLast().op("int4_ops")),
	uniqueIndex("LlmProvider_name_key").using("btree", table.name.asc().nullsLast().op("text_ops")),
]);

export const tag = pgTable("Tag", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	color: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("Tag_name_key").using("btree", table.name.asc().nullsLast().op("text_ops")),
]);

export const vacancyTag = pgTable("VacancyTag", {
	vacancyId: text().notNull(),
	tagId: text().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("VacancyTag_tagId_idx").using("btree", table.tagId.asc().nullsLast().op("text_ops")),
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
	primaryKey({ columns: [table.vacancyId, table.tagId], name: "VacancyTag_pkey"}),
]);
