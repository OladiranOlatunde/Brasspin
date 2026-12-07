import { CURRENT_CANON_VERSION, hashCanonical, verifyCanonicalHash } from "@/server/domain/canon";
import type { Terms } from "@/server/domain/terms";

// The terms frozen when a founder accepts a creator (PRD 10.5.3, US-05; INV-13). The snapshot is
// the offer's Terms exactly: that is what the settlement engine reads, so the statement is
// computed from the very object both sides agreed to. The hash is SHA-256 over the canonical JSON
// the engine already uses (keys sorted, no whitespace), as lower-case hex.
//
// The PRD does not define the terms hash (QA gap GAP-15), so this is a default. Whatever settlement
// later compares against must use this same function.
export function hashTerms(terms: Terms, canonVersion: number = CURRENT_CANON_VERSION): string {
  return hashCanonical(terms, canonVersion);
}

// INV-13: the snapshot must still hash to the stored hash, under the version stored with it (OQ-62).
export function termsHashMatches(terms: Terms, hash: string, canonVersion: number): boolean {
  return verifyCanonicalHash(terms, hash, canonVersion);
}

export type FrozenTerms = { snapshot: Terms; hash: string; canonVersion: number };

// A deep copy, so a later edit of the offer object in memory cannot change what was frozen.
export function freezeTerms(terms: Terms): FrozenTerms {
  const snapshot = structuredClone(terms);
  return { snapshot, hash: hashTerms(snapshot, CURRENT_CANON_VERSION), canonVersion: CURRENT_CANON_VERSION };
}
