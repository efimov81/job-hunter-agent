import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import { getNewEmails } from "./gmail/emails.js";
import { getEmailDetails } from "./gmail/message.js";
import { getVacancyDetails } from "./jobs/hh.js";
import { searchHHVacancies } from "./jobs/search.js";
import { searchHHVacanciesBatch } from "./jobs/search.js";
import {
    saveVacancyAnalysis,
    getVacancyAnalysisStats,
} from "./db/analysis.js";
import {
    getVacanciesForAnalysis,
} from "./db/vacancies.js";
import { getCandidateProfile } from "./db/profile.js";
import { analyzeVacancy } from "./ai/agents/job-fit/job-fit.service.js";
import { classifyVacancyById } from "./ai/agents/vacancy-classifier/vacancy-classifier.service.js";

serveStdio(() => {
    const server = new McpServer({
        name: "job-hunter-agent",
        version: "0.1.0",
    });

    server.registerTool(
        "ping",
        {
            description: "Check that Job Hunter Agent is running",
            inputSchema: z.object({}),
        },
        async () => ({
            content: [
                {
                    type: "text",
                    text: "Job Hunter Agent is alive!",
                },
            ],
        }),
    );

    server.registerTool(
        "get_new_emails",
        {
            description: "Get recent unread emails from Gmail",
            inputSchema: z.object({}),
        },
        async () => {
            try {
                const emails = await getNewEmails();

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(emails, null, 2),
                        },
                    ],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text",
                            text: error instanceof Error
                                ? error.message
                                : "Gmail error",
                        },
                    ],
                };
            }
        },
    );

    server.registerTool(
        "get_email_details",
        {
            description: "Get full content and links from a Gmail message by ID",
            inputSchema: z.object({
                messageId: z.string().min(1),
            }),
        },
        async ({ messageId }) => {
            try {
                const email = await getEmailDetails(messageId);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(email, null, 2),
                        },
                    ],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text",
                            text: error instanceof Error
                                ? error.message
                                : "Gmail error",
                        },
                    ],
                };
            }
        },
    );


    server.registerTool(
        "get_vacancy_details",
        {
            description: "Read a public HH.ru vacancy and extract its details",
            inputSchema: z.object({
                url: z.string().url(),
            }),
        },
        async ({ url }) => {
            try {
                const vacancy = await getVacancyDetails(url);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(vacancy, null, 2),
                        },
                    ],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text",
                            text: error instanceof Error
                                ? error.message
                                : "Vacancy parsing error",
                        },
                    ],
                };
            }
        },
    );

    server.registerTool(
        "search_hh_vacancies",
        {
            description:
                "Search HH.ru vacancies by query and return vacancy links, titles, companies, salaries and short descriptions.",
            inputSchema: z.object({
                text: z.string().min(2),
                area: z.string().optional(),
                page: z.number().int().min(0).default(0),
                perPage: z.number().int().min(1).max(100).default(20),
            }),
        },
        async ({ text, area, page, perPage }) => {
            try {
                const result = await searchHHVacancies({
                    text,
                    //area,
                    page,
                    perPage,
                });

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(result, null, 2),
                        },
                    ],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [
                        {
                            type: "text",
                            text:
                                error instanceof Error
                                    ? error.message
                                    : "HH search error",
                        },
                    ],
                };
            }
        },
    );

    server.registerTool(
        "search_hh_vacancies_batch",
        {
            description:
                "Search multiple remote job queries on HH.ru, collect vacancies and deduplicate them.",
            inputSchema: z.object({
                queries: z.array(z.string().min(2)).min(1).max(15),
                perQuery: z.number().int().min(1).max(100).default(20),
            }),
        },
        async ({ queries, perQuery }) => {
            try {
                const result = await searchHHVacanciesBatch({
                    queries,
                    perQuery,
                });

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify(result, null, 2),
                    }],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [{
                        type: "text",
                        text: error instanceof Error ? error.message : "Search error",
                    }],
                };
            }
        },
    );


    server.registerTool(
        "save_vacancy_analysis",
        {
            description: "Save AI vacancy analysis to PostgreSQL",
            inputSchema: z.object({
                vacancyId: z.string().min(1),
                agentKey: z.string().min(1).default("job-fit"),
                provider: z.string().min(1),
                model: z.string().min(1),
                promptVersion: z.string().min(1).default("v1"),
                score: z.number().int().min(0).max(100),
                recommendation: z.enum(["apply", "consider", "skip"]),
                reasons: z.array(z.string()),
                risks: z.array(z.string()),
                missingSkills: z.array(z.string()),
                summary: z.string(),
            }),
        },
        async (args) => {
            try {
                const result = await saveVacancyAnalysis(args);

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify(result, null, 2),
                    }],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [{
                        type: "text",
                        text: error instanceof Error
                            ? error.message
                            : "Analysis save error",
                    }],
                };
            }
        },
    );


    server.registerTool(
        "analyze_vacancy",
        {
            description:
                "Analyze a vacancy against the candidate profile using an AI agent and save the result to PostgreSQL.",
            inputSchema: z.object({
                vacancyId: z.string().min(1),
            }),
        },
        async ({ vacancyId }) => {
            try {
                const result = await analyzeVacancy(vacancyId);

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify(result, null, 2),
                    }],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [{
                        type: "text",
                        text: error instanceof Error
                            ? error.message
                            : "Vacancy analysis error",
                    }],
                };
            }
        },
    );


    server.registerTool(
        "classify_vacancy",
        {
            description:
                "Classify a vacancy, assign AI tags, and save the classification run to PostgreSQL.",
            inputSchema: z.object({
                vacancyId: z.string().min(1),
            }),
        },
        async ({ vacancyId }) => {
            try {
                const result = await classifyVacancyById(vacancyId);

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify(result, null, 2),
                    }],
                };
            } catch (error) {
                return {
                    isError: true,
                    content: [{
                        type: "text",
                        text: error instanceof Error
                            ? error.message
                            : "Vacancy classification error",
                    }],
                };
            }
        },
    );


    server.registerTool(
        "get_analysis_stats",
        {
            description: "Get statistics about AI vacancy analyses",
            inputSchema: z.object({}),
        },
        async () => {
            const stats = await getVacancyAnalysisStats();

            return {
                content: [{
                    type: "text",
                    text: JSON.stringify(stats, null, 2),
                }],
            };
        },
    );

    server.registerTool(
        "get_vacancies_for_analysis",
        {
            description: "Get unanalyzed vacancies with full descriptions from PostgreSQL",
            inputSchema: z.object({
                limit: z.number().int().min(1).max(10).default(5),
            }),
        },
        async ({ limit }) => {
            const vacancies = await getVacanciesForAnalysis(limit);

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(vacancies, null, 2),
                    },
                ],
            };
        },
    );

    server.registerTool(
        "get_candidate_profile",
        {
            description:
                "Get the current candidate professional profile, skills, experience and career preferences from PostgreSQL",
            inputSchema: z.object({}),
        },
        async () => {
            const profile = await getCandidateProfile();

            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(profile, null, 2),
                    },
                ],
            };
        },
    );

    return server;
});