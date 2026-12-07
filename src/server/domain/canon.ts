import { createHash } from "node:crypto";
import { canonicalJson } from "@/server/domain/canonical-json";

// OQ-62: the canonical JSON rules are frozen, and every stored hash carries the version of the
// rules that produced it (`canon_version` next to `terms_hash`, `inputs_hash`, `content_hash`).
//
// Version 1 (frozen): keys sorted at every level by UTF-16 code unit order, no whitespace, arrays
// in order, a key whose value is undefined left out, strings and numbers as JSON.stringify writes
// them, SHA-256 of the UTF-8 bytes as lower-case hex.
//
// To change any rule, add a new version below and raise CURRENT_CANON_VERSION. Never edit an
// existing entry: old rows are verified with the version stored on them, so editing one would make
// every earlier hash fail. The fixed vectors in canon.test.ts guard version 1.
export const CURRENT_CANON_VERSION = 1;

type Canon = (value: unknown) => string;

const CANON_RULES: Readonly<Record<number, Canon>> = {
  1: canonicalJson,
};

export function isKnownCanonVersion(version: number): boolean {
  return Number.isInteger(version) && Object.hasOwn(CANON_RULES, version);
}

export function canonicalFor(version: number): Canon {
  const rules = CANON_RULES[version];
  if (!rules) throw new Error(`Unknown canon_version ${String(version)}`);
  return rules;
}

export function hashCanonical(value: unknown, version: number = CURRENT_CANON_VERSION): string {
  return createHash("sha256").update(canonicalFor(version)(value), "utf8").digest("hex");
}

// True when the value hashes to the stored hash under the stored version. An unknown version is a
// mismatch, not a throw: a row from a newer build must not crash a reader, and must not pass.
export function verifyCanonicalHash(value: unknown, hash: string, version: number): boolean {
  if (!isKnownCanonVersion(version)) return false;
  return hashCanonical(value, version) === hash;
}
