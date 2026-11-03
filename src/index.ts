import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import { getNewEmails } from "./gmail/emails.js";
import { getEmailDetails } from "./gmail/message.js";
import { getVacancyDetails } from "./jobs/hh.js";
import { searchHHVacancies } from "./jobs/search.js";
import { searchHHVacanciesBatch } from "./jobs/search.js";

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
                    area,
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

    return server;
});