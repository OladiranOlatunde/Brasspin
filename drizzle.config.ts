import { defineConfig } from "drizzle-kit";

// Migrations live in /drizzle (docs/LANES.md and .github/CODEOWNERS), not /db/migrations (OQ-04).
// `generate` needs no database. `migrate` reads DATABASE_URL from the environment.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
