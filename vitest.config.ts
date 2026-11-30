import path from "node:path";
import { defineConfig } from "vitest/config";

import { deriveTestUrl, requireDevUrl } from "./tests/test-db";

export default defineConfig({
  resolve: {
    alias: {
      // `server-only` throws outside React server bundles; tests run in Node.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    // Tests share one test database — never run files in parallel.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: deriveTestUrl(requireDevUrl()),
    },
  },
});
