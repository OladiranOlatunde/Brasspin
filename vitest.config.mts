import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

// Database tests (*.db.test.ts) need a real Postgres. They run only when DATABASE_URL is set (the CI "db" job).
const exclude = process.env.DATABASE_URL ? configDefaults.exclude : [...configDefaults.exclude, "**/*.db.test.ts"];

export default defineConfig({
  // tsconfig keeps jsx as "preserve" for Next; tests need the transform.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          exclude,
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          // Covers *.render.test.tsx as well as any other component test.
          include: ["src/**/*.test.tsx"],
          exclude,
        },
      },
    ],
  },
});
