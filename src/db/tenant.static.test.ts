import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// ADR-042 and ADR-041: a pooled connection must never carry session-level identity. Only transaction-local
// set_config (is_local = true) is allowed, and only through src/db/tenant.ts.

const ROOT = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx|sql|mts)$/.test(name)) out.push(path);
  }
  return out;
}

// The one known pre-existing use: an expected-failure test (OQ-49) that sets the identity at session scope to show
// that the database does not enforce it yet. The policies PR rewrites it to use withTenant and removes this entry.
const ALLOWED = new Set(["src/server/applications/repository.db.test.ts"]);

const files = [...walk(join(ROOT, "src")), ...walk(join(ROOT, "drizzle"))]
  .map((path) => ({ path: relative(ROOT, path), text: "" }))
  .filter((file) => file.path !== "src/db/tenant.static.test.ts")
  .map((file) => ({ ...file, text: readFileSync(join(ROOT, file.path), "utf8") }));

describe("no session-scoped app.* settings (ADR-042 section 6)", () => {
  it("scans the source and migrations", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("no `SET app.x` or `SET SESSION app.x` (only SET LOCAL is allowed, and not built from strings)", () => {
    const hits = files.filter((f) => !ALLOWED.has(f.path) && /\bset\s+(session\s+)?app\.[a-z_]+/i.test(f.text)).map((f) => f.path);
    expect(hits).toEqual([]);
  });

  it("no set_config with is_local false", () => {
    const pattern = /set_config\s*\([^)]*,\s*false\s*\)/i;
    const hits = files.filter((f) => !ALLOWED.has(f.path) && pattern.test(f.text)).map((f) => f.path);
    expect(hits).toEqual([]);
  });

  it("every set_config call in the source is transaction-local (true) and lives in src/db/tenant.ts", () => {
    const calls = files.filter((f) => /set_config\s*\(/i.test(f.text) && !ALLOWED.has(f.path) && !f.path.endsWith(".test.ts"));
    expect(calls.map((f) => f.path)).toEqual(["src/db/tenant.ts"]);
    const text = calls[0]!.text;
    const sqlCalls = text.match(/set_config\('app\.[a-z_]+', \$\{[^}]+\}, true\)/g) ?? [];
    expect(sqlCalls).toHaveLength(2);
  });

  it("the allowed exception still exists, so this list cannot go stale silently", () => {
    for (const path of ALLOWED) expect(files.some((f) => f.path === path)).toBe(true);
  });
});
