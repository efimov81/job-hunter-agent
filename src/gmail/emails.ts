
import { google } from "googleapis";
import { getGmailClient } from "./auth.js";

export async function getNewEmails() {
  const auth = await getGmailClient();

  const gmail = google.gmail({
    version: "v1",
    auth,
  });

  const response = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread newer_than:7d",
    maxResults: 20,
  });

  const messages = response.data.messages ?? [];

  const results = await Promise.all(
    messages.map(async (message) => {
      const result = await gmail.users.messages.get({
        userId: "me",
        id: message.id!,
        format: "metadata",
        metadataHeaders: ["From", "Subject", "Date"],
      });

      const headers = result.data.payload?.headers ?? [];

      const getHeader = (name: string) =>
        headers.find(
          (header) =>
            header.name?.toLowerCase() === name.toLowerCase(),
        )?.value ?? "";

      return {
        id: message.id,
        from: getHeader("From"),
        subject: getHeader("Subject"),
        date: getHeader("Date"),
        snippet: result.data.snippet ?? "",
      };
    }),
  );

  return results;
}
