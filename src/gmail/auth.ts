
import { authenticate } from "@google-cloud/local-auth";
import { google } from "googleapis";
import fs from "node:fs/promises";
import path from "node:path";

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
];

const credentialsPath = path.resolve(
  "secrets/credentials.json",
);

const tokenPath = path.resolve(
  "secrets/token.json",
);

export async function getGmailClient() {
  const raw = await fs.readFile(credentialsPath, "utf-8");
  const credentials = JSON.parse(raw);

  const config = credentials.installed ?? credentials.web;

  if (!config) {
    throw new Error("Invalid Google OAuth credentials");
  }

  const auth = new google.auth.OAuth2(
    config.client_id,
    config.client_secret,
    config.redirect_uris?.[0],
  );

  // Если токен уже сохранён — используем его.
  try {
    const savedToken = JSON.parse(
      await fs.readFile(tokenPath, "utf-8"),
    );

    auth.setCredentials(savedToken);
    return auth;
  } catch {
    // Первый запуск: авторизация через браузер.
  }

  // local-auth использует свою версию OAuth2Client.
  const localAuth = await authenticate({
    scopes: SCOPES,
    keyfilePath: credentialsPath,
  });

  // Переносим credentials в OAuth2Client от googleapis.
  auth.setCredentials(localAuth.credentials);

  await fs.writeFile(
    tokenPath,
    JSON.stringify(auth.credentials, null, 2),
  );

  return auth;
}
