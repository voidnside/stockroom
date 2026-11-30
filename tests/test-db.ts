/**
 * Test database URL derivation, shared by vitest.config.ts and the
 * global setup. The test database lives next to the dev one on the same
 * Neon project — never the dev data.
 */
import { config as loadEnv } from "dotenv";

loadEnv({ path: [".env.local", ".env"] });

export function requireDevUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set — fill in .env.local first");
  }
  return url;
}

/** Same server, database swapped to `stockroom_test`, query kept. */
export function deriveTestUrl(devUrl: string): string {
  const url = new URL(devUrl);
  url.pathname = "/stockroom_test";
  return url.toString();
}

/** Neon's pooled host (`…-pooler.…`) → direct host for DDL like CREATE DATABASE. */
export function toDirectUrl(url: string): string {
  const parsed = new URL(url);
  parsed.hostname = parsed.hostname.replace("-pooler.", ".");
  return parsed.toString();
}
