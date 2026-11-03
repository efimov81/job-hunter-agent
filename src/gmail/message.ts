
import { google } from "googleapis";
import { getGmailClient } from "./auth.js";

function decodeBase64(data: string): string {
  return Buffer.from(
    data.replace(/-/g, "+").replace(/_/g, "/"),
    "base64",
  ).toString("utf-8");
}

function extractBody(payload: any): {
  text: string;
  html: string;
} {
  let text = "";
  let html = "";

  function walk(part: any) {
    if (part.mimeType === "text/plain" && part.body?.data) {
      text += decodeBase64(part.body.data);
    }

    if (part.mimeType === "text/html" && part.body?.data) {
      html += decodeBase64(part.body.data);
    }

    for (const child of part.parts ?? []) {
      walk(child);
    }
  }

  walk(payload);

  return { text, html };
}

export async function getEmailDetails(messageId: string) {
  const auth = await getGmailClient();

  const gmail = google.gmail({
    version: "v1",
    auth,
  });

  const response = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full",
  });

  const message = response.data;
  const headers = message.payload?.headers ?? [];

  const getHeader = (name: string) =>
    headers.find(
      (header) =>
        header.name?.toLowerCase() === name.toLowerCase(),
    )?.value ?? "";

  const body = extractBody(message.payload ?? {});

  const content = body.text || body.html;

  const links = [
    ...content.matchAll(/https?:\/\/[^\s"'<>]+/g),
  ].map((match) => match[0].replace(/[),.;]+$/, ""));

  return {
    id: message.id,
    from: getHeader("From"),
    subject: getHeader("Subject"),
    date: getHeader("Date"),
    text: body.text,
    html: body.html,
    links: [...new Set(links)],
  };
}
