import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";
import { lineOf, readSourceFiles } from "./helpers/source-files";

/**
 * Invariant: the product name lives in one place, src/config/brand.ts (BRAND.name).
 * Sources: AGENTS.md "Brand name rule"; docs/LANES.md "Rules for every agent".
 * The name is pending clearance (PRD D-14, O-4, O-22), so this test builds its pattern from BRAND.name instead of
 * writing the name itself. If the name changes, the test follows and still catches the old spelling nowhere else.
 *
 * Stricter than the CI grep in .github/workflows/ci.yml, on purpose: test files and lines marked `// brand-ok` are
 * not exempt here, because AGENTS.md says tests must import the name too. Wire identifiers use the bp_ prefix and are
 * unaffected. Only src/config/brand.ts may contain the name.
 */

const BRAND_FILE = "src/config/brand.ts";
const SCANNED_ROOTS = ["src", "tests", "e2e", "drizzle", "db", "emails", "content", "public"];
const SCANNED_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".css",
  ".sql",
  ".json",
  ".md",
  ".mdx",
  ".html",
  ".txt",
  ".webmanifest",
  ".svg",
];

function escapeForRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findProductName(text: string, name: string): number[] {
  const pattern = new RegExp(escapeForRegExp(name), "gi");
  return [...text.matchAll(pattern)].map((match) => lineOf(text, match.index ?? 0));
}

describe("invariant: the product name is not hard-coded outside src/config/brand.ts", () => {
  it("has a usable BRAND.name to check against", () => {
    expect(BRAND.name.trim().length).toBeGreaterThan(2);
  });

  it("finds the name in no other source file, in any letter case", () => {
    const hits = readSourceFiles(SCANNED_ROOTS, SCANNED_EXTENSIONS)
      .filter((file) => file.path !== BRAND_FILE)
      .flatMap((file) => findProductName(file.text, BRAND.name).map((line) => `${file.path}:${line}`));
    expect(hits, `Hard-coded product name. Import BRAND from src/config/brand.ts:\n${hits.join("\n")}`).toEqual([]);
  });
});

describe("brand detector: seeded violations are caught", () => {
  const name = BRAND.name;
  const seeded: Array<[string, string]> = [
    ["exact name in a string", `const title = "${name}";`],
    ["lower-case name in a domain", `const origin = "https://${name.toLowerCase()}.com";`],
    ["upper-case name in a constant", `const LABEL = "${name.toUpperCase()} LTD";`],
    ["name inside an identifier", `const ${name.toLowerCase()}Session = 1;`],
    ["name in JSX text", `export const Hero = () => <h1>Welcome to ${name}</h1>;`],
    ["name in a metadata object", `export const metadata = { title: "${name} | offers" };`],
  ];

  it.each(seeded)("%s", (_label, code) => {
    expect(findProductName(code, name).length).toBeGreaterThan(0);
  });

  it("reports the line of the hit", () => {
    expect(findProductName(`const a = 1;\n\nconst b = "${name}";\n`, name)).toEqual([3]);
  });

  it("does not flag the wire prefix or the brand import", () => {
    const clean = 'import { BRAND } from "@/config/brand";\nconst ref = "bp_ref";\nconst title = BRAND.name;\n';
    expect(findProductName(clean, name)).toEqual([]);
  });
});
