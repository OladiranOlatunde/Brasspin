import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".next",
  ".git",
  "coverage",
  "dist",
  "out",
  ".turbo",
]);

export interface SourceFile {
  /** Path relative to the repository root, always with forward slashes. */
  path: string;
  text: string;
}

function walk(directory: string, extensions: readonly string[], found: string[]): void {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) walk(join(directory, entry.name), extensions, found);
    } else if (entry.isFile() && extensions.some((extension) => entry.name.endsWith(extension))) {
      found.push(join(directory, entry.name));
    }
  }
}

/** Reads every file under the given repo-relative roots that has one of the extensions. Missing roots are skipped. */
export function readSourceFiles(roots: readonly string[], extensions: readonly string[]): SourceFile[] {
  const absolutePaths: string[] = [];
  for (const root of roots) walk(join(REPO_ROOT, root), extensions, absolutePaths);
  return absolutePaths
    .map((absolutePath) => ({
      path: relative(REPO_ROOT, absolutePath).split(sep).join("/"),
      text: readFileSync(absolutePath, "utf8"),
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}
