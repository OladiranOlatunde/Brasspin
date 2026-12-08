import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// .env.example must list every variable the app reads. A variable read in code but missing here is a deploy
// trap: nobody knows to set it. This test scans the source for reads and fails on any that .env.example omits.
// A variable listed here but never read only prints a warning (it may be read by a tool outside the scan, such as k6).

const ROOT = process.cwd();

// Variables allowed to be missing from .env.example. Keep this minimal and explicit; every entry needs a reason.
// NODE_ENV and CI are listed in .env.example anyway, so they need no entry. Runtime-provided names (for example
// VERCEL_*) are not read by this repo today; add one here, with a reason, only when code starts reading it.
const ALLOWED_ABSENT: Readonly<Record<string, string>> = {};

// Files that read configuration: application source, scripts and tool configs. Test files are excluded.
const SCAN_DIRS = ["src", "scripts"];
const SCAN_FILES = ["drizzle.config.ts", "playwright.config.ts", "next.config.ts", "vitest.config.mts"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : walk(path);
    return [path];
  });
}

function isTestFile(path: string): boolean {
  return /\.(test|spec)\.[cm]?[tj]sx?$/.test(path) || /test-utils\.[cm]?[tj]sx?$/.test(path);
}

function readVariables(text: string): Set<string> {
  const found = new Set<string>();
  // process.env.NAME, source.NAME and env.NAME (the injectable env sources in src/config), and process.env["NAME"].
  for (const m of text.matchAll(/\b(?:process\.env|source|env)\.([A-Z][A-Z0-9_]*)\b/g)) found.add(m[1] ?? "");
  for (const m of text.matchAll(/process\.env\[\s*["']([A-Z][A-Z0-9_]*)["']\s*\]/g)) found.add(m[1] ?? "");
  return found;
}

function listedVariables(example: string): Set<string> {
  return new Set([...example.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1] ?? ""));
}

function readByCode(): Map<string, string[]> {
  const files = [...SCAN_DIRS.flatMap((dir) => walk(join(ROOT, dir))), ...SCAN_FILES.map((f) => join(ROOT, f))].filter(
    (path) => /\.[cm]?[tj]sx?$/.test(path) && !isTestFile(path),
  );
  const reads = new Map<string, string[]>();
  for (const file of files) {
    for (const name of readVariables(readFileSync(file, "utf8"))) {
      reads.set(name, [...(reads.get(name) ?? []), relative(ROOT, file)]);
    }
  }
  return reads;
}

describe(".env.example", () => {
  const listed = listedVariables(readFileSync(join(ROOT, ".env.example"), "utf8"));
  const reads = readByCode();

  it("scans real reads (guards against the scan silently matching nothing)", () => {
    expect(reads.has("DATABASE_URL")).toBe(true);
    expect(reads.has("PASS_CHECKOUT_ENABLED")).toBe(true);
  });

  it("lists every variable the code reads", () => {
    const missing = [...reads.keys()]
      .filter((name) => !listed.has(name) && !(name in ALLOWED_ABSENT))
      .map((name) => `${name} (read in ${reads.get(name)?.join(", ")})`);
    expect(missing, `Add these to .env.example with a comment: ${missing.join("; ")}`).toEqual([]);
  });

  it("keeps the allowlist honest: no entry is already listed or unused", () => {
    for (const name of Object.keys(ALLOWED_ABSENT)) {
      expect(listed.has(name), `${name} is in .env.example, drop it from ALLOWED_ABSENT`).toBe(false);
      expect(reads.has(name), `${name} is never read, drop it from ALLOWED_ABSENT`).toBe(true);
    }
  });

  it("warns, without failing, about listed variables the code never reads", () => {
    const unread = [...listed].filter((name) => !reads.has(name));
    if (unread.length > 0) {
      console.warn(`.env.example lists variables no scanned file reads (fine if a tool outside src reads them): ${unread.join(", ")}`);
    }
    expect(Array.isArray(unread)).toBe(true);
  });
});
