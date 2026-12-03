import { describe, expect, it } from "vitest";
import { lineOf, readSourceFiles } from "./helpers/source-files";

/**
 * Invariant K3: the product never holds, moves or escrows creator money.
 * Sources: PRD section 12.1 K3 and section 12.2; AGENTS.md section 1 and section 5 (Payment boundaries, V1 non-goals).
 * No source file may contain the words escrow, wallet or payout (as a whole identifier or inside one, any case),
 * including in comments, strings and test names.
 *
 * Exact allowlist (identifier level, nothing else). Each entry is a name the PRD or FES-001 requires, and none of them
 * holds or moves money:
 *   payout_schedule, payout_batch_size   PRD section 10.4.4 offers columns (F-38 "payout schedule labels": a label for
 *                                        when the founder pays the creator). Constraint names such as
 *                                        offers_payout_schedule_check are covered by the same pattern.
 *   PAYOUT_SCHEDULES                     The exact constant (src/server/domain/enums.ts) that lists the allowed values of
 *                                        the payout_schedule column ('on_completion', 'batch'). Plural of the same
 *                                        PRD-mandated name; added after it failed main on 2 Dec 2026.
 *   PayoutSimulator                      FES-001 section 9.3 component name (calls the settlement function).
 *   payout_simulator_used                FES-001 analytics event.
 * Open decision for the founder: whether to rename these. Until then the allowlist is the narrowest that lets
 * PRD-mandated work land. Anything else containing the three words fails.
 *
 * Known conflict, not allowlisted: FES-001 land.microcopy says "No escrow." while DR-17 and the banned-claims list in
 * section 19.4 ban the word "escrow" in copy. This test follows the ban.
 */

const SCANNED_ROOTS = ["src", "drizzle", "db", "emails", "content", "public"];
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
];

const FORBIDDEN = /escrow|wallet|payout/i;

const ALLOWED_IDENTIFIERS: readonly RegExp[] = [
  /^(?:[a-z0-9]+_)*payout_(?:schedule|batch_size)(?:_[a-z0-9]+)*$/i,
  /^[A-Za-z0-9]*[Pp]ayout(?:Schedule|BatchSize)[A-Za-z0-9]*$/,
  /^PAYOUT_SCHEDULES$/,
  /^[A-Za-z0-9]*PayoutSimulator[A-Za-z0-9]*$/,
  /^payout_simulator_used$/,
];

interface TerminologyHit {
  line: number;
  word: string;
}

function findMoneyHoldingTerms(text: string): TerminologyHit[] {
  const hits: TerminologyHit[] = [];
  for (const match of text.matchAll(/[A-Za-z0-9_]+/g)) {
    const word = match[0];
    if (!FORBIDDEN.test(word)) continue;
    if (ALLOWED_IDENTIFIERS.some((allowed) => allowed.test(word))) continue;
    hits.push({ line: lineOf(text, match.index ?? 0), word });
  }
  return hits;
}

describe("invariant K3: no escrow, wallet or payout terminology in source", () => {
  it("finds none in any source file", () => {
    const hits = readSourceFiles(SCANNED_ROOTS, SCANNED_EXTENSIONS).flatMap((file) =>
      findMoneyHoldingTerms(file.text).map((hit) => `${file.path}:${hit.line} "${hit.word}"`),
    );
    expect(hits, `Money-holding terminology (PRD K3):\n${hits.join("\n")}`).toEqual([]);
  });
});

describe("K3 detector: seeded violations are caught", () => {
  const seeded: Array<[string, string, string]> = [
    ["escrow in code", "export function holdInEscrow() {}", "holdInEscrow"],
    ["escrow in a comment", "// funds sit in escrow until approval", "escrow"],
    ["escrow in a string", 'const copy = "Escrowed payment";', "Escrowed"],
    ["wallet identifier", "const creatorWallet = {};", "creatorWallet"],
    ["wallet in a table name", "create table wallets (id uuid);", "wallets"],
    ["payout identifier", "async function createPayout() {}", "createPayout"],
    ["plural payouts", "// automated payouts", "payouts"],
    ["upper-case constant", "const PAYOUT_DELAY_DAYS = 7;", "PAYOUT_DELAY_DAYS"],
    ["payout in a snake_case name outside the allowlist", "const payout_now = 1;", "payout_now"],
    ["payout in a camelCase name outside the allowlist", "const payoutStatus = 1;", "payoutStatus"],
  ];

  it.each(seeded)("%s", (_name, code, word) => {
    expect(findMoneyHoldingTerms(code).map((hit) => hit.word)).toContain(word);
  });

  it("reports the line of the hit", () => {
    expect(findMoneyHoldingTerms("const a = 1;\n\nconst wallet = 2;\n")).toEqual([{ line: 3, word: "wallet" }]);
  });
});

describe("K3 detector: only the PRD-required identifiers are allowed", () => {
  const allowed = [
    "payout_schedule",
    "payout_batch_size",
    "offers_payout_schedule_check",
    "payoutSchedule",
    "payoutBatchSize",
    "OfferPayoutSchedule",
    "PAYOUT_SCHEDULES",
    "PayoutSimulator",
    "payout_simulator_used",
  ];

  it.each(allowed)("allows %s", (identifier) => {
    expect(findMoneyHoldingTerms(`const x = ${identifier};`)).toEqual([]);
  });

  it.each(["PAYOUT_SCHEDULES_NOW", "MY_PAYOUT_SCHEDULES", "PAYOUT_DELAY", "PAYOUT"])(
    "does not widen the allowlist to %s",
    (identifier) => {
      expect(findMoneyHoldingTerms(`const x = ${identifier};`).map((hit) => hit.word)).toContain(identifier);
    },
  );
});
