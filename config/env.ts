import dotenv from "dotenv";
import os from "os";

dotenv.config();

const toBool = (value: string | undefined, fallback = true) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  return String(value).toLowerCase() !== "false";
};

export const env = {
  n8nIncomingUrl: process.env.N8N_INCOMING_URL || "",
  webhookToken: process.env.WEBHOOK_TOKEN || "",
  sendToken: process.env.SEND_TOKEN || "",
  fallbackTextMention: toBool(process.env.FALLBACK_TEXT_MENTION, true),
  port: Number(process.env.PORT) || 3000,
  sessionDir: process.env.SESSION_DIR || "/usr/src/app/auth",
  upPrivate: process.env.UP_PRIVATE || "",
  upGroup: process.env.UP_GROUP || "",
  serverName: process.env.SERVER_NAME || process.env.APP_NAME || os.hostname(),
};

export type EnvConfig = typeof env;

export default env;
