import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { getNewEmails } from "./gmail/emails.js";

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

  return server;
});