
import { getGmailClient } from "./gmail/auth.js";
import { google } from "googleapis";

async function main() {
  console.log("Connecting to Gmail...");

  const auth = await getGmailClient();

  const gmail = google.gmail({
    version: "v1",
    auth,
  });

  const response = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread newer_than:7d",
    maxResults: 10,
  });

  const messages = response.data.messages ?? [];

  console.log(`Found ${messages.length} unread emails.`);

  for (const message of messages) {
    const result = await gmail.users.messages.get({
      userId: "me",
      id: message.id!,
      format: "metadata",
      metadataHeaders: ["From", "Subject", "Date"],
    });

    const headers = result.data.payload?.headers ?? [];
    const get = (name: string) =>
      headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value;

    console.log("\n--------------------");
    console.log("From:", get("from"));
    console.log("Subject:", get("subject"));
    console.log("Date:", get("date"));
    console.log("Snippet:", result.data.snippet);
  }
}

main().catch(error => {
  console.error("Gmail test failed:", error);
  process.exitCode = 1;
});
