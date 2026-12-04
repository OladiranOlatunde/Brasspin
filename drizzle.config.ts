import { defineConfig } from "drizzle-kit";

// Migrations live in /drizzle (docs/LANES.md and .github/CODEOWNERS), not /db/migrations (OQ-04).
// `generate` needs no database. `migrate` connects as the OWNER role (R15, ADR-016): it reads
// DATABASE_MIGRATION_URL, falling back to DATABASE_URL for local development. The running app
// uses DATABASE_URL with the non-owner `bp_app` role.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
