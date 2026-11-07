import { google } from "googleapis";

import { getGmailClient } from "./auth.js";
import { getEmailDetails } from "./message.js";
import { saveEmails } from "../db/emails.js";
import { findEmailParser } from "./parsers/index.js";

export async function syncGmailEmails() {
  const auth = await getGmailClient();
  const gmail = google.gmail({ version: "v1", auth });

  const emails: {
    gmailMessageId: string;
    sender: string;
    subject: string | null;
    receivedAt: Date | null;
    snippet: string | null;
    text: string | null;
    emailType: "UNKNOWN" | "EMPLOYER_MESSAGE" | "REJECTION" | "INTERVIEW" | "OTHER";
    vacancySource: "HH" | null;
    vacancySourceId: string | null;
  }[] = [];

  let pageToken: string | undefined;
  let found = 0;
  let ignored = 0;

  do {
    const response = await gmail.users.messages.list({
      userId: "me",
      q: "newer_than:30d",
      maxResults: 100,
      pageToken,
    });

    const messages = response.data.messages ?? [];
    found += messages.length;

    for (const message of messages) {
      if (!message.id) continue;

      const details = await getEmailDetails(message.id);
      const parser = findEmailParser(details.from);

      if (!parser) {
        ignored++;
        continue;
      }

      const parsed = parser.parse(
        details.subject,
        details.html || details.text || "",
      );

      emails.push({
        gmailMessageId: message.id,
        sender: details.from,
        subject: details.subject || null,
        receivedAt: details.date ? new Date(details.date) : null,
        snippet: parsed.text.slice(0, 500) || null,
        text: parsed.text || null,
        emailType: parsed.emailType,
        vacancySource: parsed.vacancySource,
        vacancySourceId: parsed.vacancySourceId,
      });
    }

    pageToken = response.data.nextPageToken ?? undefined;
  } while (pageToken);

  const result = await saveEmails(emails);

  return {
    found,
    ignored,
    ...result,
    skipped: emails.length - result.created,
  };
}