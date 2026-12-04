import { createHash } from "node:crypto";
import { canonicalJson } from "@/server/domain/canonical-json";
import type { Terms } from "@/server/domain/terms";

// The terms frozen when a founder accepts a creator (PRD 10.5.3, US-05; INV-13). The snapshot is
// the offer's Terms exactly: that is what the settlement engine reads, so the statement is
// computed from the very object both sides agreed to. The hash is SHA-256 over the canonical JSON
// the engine already uses (keys sorted, no whitespace), as lower-case hex.
//
// The PRD does not define the terms hash (QA gap GAP-15), so this is a default. Whatever settlement
// later compares against must use this same function.
export function hashTerms(terms: Terms): string {
  return createHash("sha256").update(canonicalJson(terms)).digest("hex");
}

export type FrozenTerms = { snapshot: Terms; hash: string };

// A deep copy, so a later edit of the offer object in memory cannot change what was frozen.
export function freezeTerms(terms: Terms): FrozenTerms {
  const snapshot = structuredClone(terms);
  return { snapshot, hash: hashTerms(snapshot) };
}
