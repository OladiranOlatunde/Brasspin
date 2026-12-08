import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// AGENTS.md section 8: no undocumented components. Every component exported from a .tsx file under src/components
// must have a row in docs/components.md, and every row must name a component that still exists.
const ROOT = join(process.cwd(), "src/components");
const DOC = readFileSync(join(process.cwd(), "docs/components.md"), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith(".tsx") && !path.endsWith(".test.tsx") ? [path] : [];
  });
}

// A component is an exported function or const whose name starts with a capital and has a lower-case second letter
// (so FIELD_IDS-style constants are not components).
const EXPORTED = /^export (?:default )?(?:async )?(?:function|const) ([A-Z][a-z]\w*)/gm;

const found = new Map<string, string>();
for (const file of files(ROOT)) {
  for (const match of readFileSync(file, "utf8").matchAll(EXPORTED)) found.set(match[1]!, file.slice(process.cwd().length + 1));
}

const rows = [...DOC.matchAll(/^\| `([A-Z][A-Za-z0-9]*)` \|/gm)].map((match) => match[1]!);

describe("docs/components.md", () => {
  it("finds the components it checks", () => {
    expect(found.size).toBeGreaterThan(100);
  });

  it("lists every component under src/components", () => {
    const missing = [...found].filter(([name]) => !rows.includes(name)).map(([name, file]) => `${name} (${file})`);
    expect(missing).toEqual([]);
  });

  it("lists nothing that no longer exists", () => {
    expect(rows.filter((name) => !found.has(name))).toEqual([]);
  });

  it("lists each component once", () => {
    expect(rows.filter((name, index) => rows.indexOf(name) !== index)).toEqual([]);
  });
});
