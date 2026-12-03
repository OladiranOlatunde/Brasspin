import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Actor, Context, MachineName } from "./spec";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/**
 * What the tests need from the backend lane. PRD section 10.5 says every transition is "a named function" but names
 * none, and gives no signature. This is a QA proposal, not a PRD requirement: a pure function that decides one
 * attempted transition without I/O, so forbidden transitions can be tested without a database. If the backend lane
 * chooses different names, only this file changes.
 *
 * A rejected attempt must leave the state where it was (`stateAfter === from`). `code` follows PRD 10.6.1:
 * `state_conflict` (409) for an illegal pair or a failed state or timing guard, `forbidden` (403) for an actor who may
 * not make this transition, `validation_error` (422) for bad input.
 */
export interface AttemptResult {
  ok: boolean;
  stateAfter: string;
  code?: "state_conflict" | "forbidden" | "validation_error";
  /** PRD 10.6.1: a 409 lists the valid actions in `details.allowed`. */
  allowed?: string[];
}

export interface TransitionAdapter {
  attemptTransition(
    machine: MachineName,
    from: string,
    to: string,
    actor: Actor,
    context: Context,
  ): AttemptResult | Promise<AttemptResult>;
}

function listTypeScriptFiles(directory: string, found: string[]): string[] {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".next") listTypeScriptFiles(full, found);
    } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      found.push(full);
    }
  }
  return found;
}

function isAdapter(candidate: unknown): candidate is TransitionAdapter {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    typeof (candidate as Record<string, unknown>).attemptTransition === "function"
  );
}

/** Finds the one non-test file under src/ that exports attemptTransition. Returns null while none exists. */
export async function loadAdapter(): Promise<{ adapter: TransitionAdapter; path: string } | null> {
  const candidates = listTypeScriptFiles(join(REPO_ROOT, "src"), [])
    .map((full) => ({ full, path: relative(REPO_ROOT, full).split(sep).join("/"), text: readFileSync(full, "utf8") }))
    .filter((file) => /export\s+(?:async\s+)?function\s+attemptTransition\b/.test(file.text));
  if (candidates.length === 0) return null;
  if (candidates.length > 1) {
    throw new Error(`More than one attemptTransition found: ${candidates.map((file) => file.path).join(", ")}`);
  }
  const found = candidates[0];
  if (!found) return null;
  const imported: unknown = await import(/* @vite-ignore */ pathToFileURL(found.full).href);
  if (!isAdapter(imported)) throw new Error(`${found.path} does not export a usable attemptTransition`);
  return { adapter: imported, path: found.path };
}
