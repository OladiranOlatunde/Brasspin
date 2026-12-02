import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const srcRoot = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const files = [...sourceFiles(join(srcRoot, "components")), ...sourceFiles(join(srcRoot, "app"))];

describe("UI source guard (FES-001 DR-13, DR-20, section 9.5)", () => {
  it("finds component files to check", () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((file) => [file.slice(srcRoot.length), file]))("%s: tokens only", (_name, file) => {
    const source = readFileSync(file as string, "utf8");
    expect(source).not.toMatch(/\bstyle=/);
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(?:rgb|hsl|oklch)\(/);
    expect(source).not.toMatch(/\b(?!data-|aria-)[a-z-]+-\[/);
    expect(source).not.toMatch(/\b(?:bg|text|border)-(?:red|blue|green|gray|slate|zinc|neutral)-\d+/);
  });
});
