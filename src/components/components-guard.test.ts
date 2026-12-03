import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";

const srcRoot = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string, extensions: readonly string[]): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path, extensions);
    return extensions.some((ext) => path.endsWith(ext)) ? [path] : [];
  });
}

const roots = [join(srcRoot, "components"), join(srcRoot, "app")];
const files = roots.flatMap((root) => sourceFiles(root, [".tsx"]));
const codeFiles = roots
  .flatMap((root) => sourceFiles(root, [".ts", ".tsx"]))
  .filter((file) => !file.includes(".test."));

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

describe("class merging", () => {
  it.each(codeFiles.map((file) => [file.slice(srcRoot.length), file]))(
    "%s: uses components/cn, which knows our custom type sizes, not lib/utils",
    (_name, file) => {
      expect(readFileSync(file as string, "utf8")).not.toContain('"@/lib/utils"');
    },
  );
});

describe("brand name rule (AGENTS.md)", () => {
  it.each(codeFiles.map((file) => [file.slice(srcRoot.length), file]))(
    "%s: the product name is imported, never typed",
    (_name, file) => {
      expect(readFileSync(file as string, "utf8")).not.toMatch(new RegExp(BRAND.name, "i"));
    },
  );
});
