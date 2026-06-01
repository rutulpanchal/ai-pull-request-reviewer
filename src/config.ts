import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name: string, defaultValue: string): string {
  return process.env[name] ?? defaultValue;
}

function optionalBool(name: string, defaultValue: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  return value.toLowerCase() === "true";
}

function optionalInt(name: string, defaultValue: number): number {
  const value = process.env[name];
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

export const config = {
  github: {
    appId: optionalEnv("GITHUB_APP_ID", ""),
    privateKey: optionalEnv("GITHUB_PRIVATE_KEY", "").replace(/\\n/g, "\n"),
    webhookSecret: optionalEnv("GITHUB_WEBHOOK_SECRET", ""),
  },
  openai: {
    apiKey: optionalEnv("OPENAI_API_KEY", ""),
    model: optionalEnv("OPENAI_MODEL", "gpt-4o"),
  },
  server: {
    port: optionalInt("PORT", 3000),
    webhookProxyUrl: process.env.WEBHOOK_PROXY_URL,
  },
  review: {
    maxFiles: optionalInt("MAX_FILES_PER_REVIEW", 20),
    maxDiffLines: optionalInt("MAX_DIFF_LINES", 500),
    reviewOnOpen: optionalBool("REVIEW_ON_OPEN", true),
    reviewOnSync: optionalBool("REVIEW_ON_SYNC", true),
  },
};

export function validateConfig(): void {
  requireEnv("GITHUB_APP_ID");
  requireEnv("GITHUB_PRIVATE_KEY");
  requireEnv("GITHUB_WEBHOOK_SECRET");
  requireEnv("OPENAI_API_KEY");
}

export function isConfigured(): boolean {
  return !!(
    config.github.appId &&
    config.github.privateKey &&
    config.github.webhookSecret &&
    config.openai.apiKey
  );
}
