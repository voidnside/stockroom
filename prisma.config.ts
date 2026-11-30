import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// Prisma CLI does not load env files automatically (v7). Prefer .env.local
// so the config matches what the Next.js runtime reads.
loadEnv({ path: [".env.local", ".env"] });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env(): `prisma generate` must succeed on CI/build hosts where the
    // variable may be absent — only migrate/connect actually needs it.
    url: process.env.DATABASE_URL ?? "",
  },
});
