import { execFileSync } from "node:child_process";

import { Client } from "pg";

import { deriveTestUrl, requireDevUrl, toDirectUrl } from "./test-db";

/**
 * Runs once before all test files:
 * 1. create the `stockroom_test` database on the Neon project (if missing),
 * 2. apply all migrations to it.
 *
 * The dev database is never touched — workers get DATABASE_URL swapped to
 * the test URL via vitest's `test.env`, and helpers refuse to run otherwise.
 */
export default async function globalSetup(): Promise<void> {
  const devUrl = requireDevUrl();
  const testUrl = deriveTestUrl(devUrl);

  // CREATE DATABASE cannot go through the pooled endpoint (PgBouncer
  // transaction mode), so connect directly for this one statement.
  const admin = new Client({ connectionString: toDirectUrl(devUrl) });
  try {
    await admin.connect();
    await admin.query('CREATE DATABASE "stockroom_test"');
    console.log("[tests] created database stockroom_test");
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== "42P04") throw err; // 42P04 = duplicate_database, fine
  } finally {
    await admin.end().catch(() => undefined);
  }

  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
