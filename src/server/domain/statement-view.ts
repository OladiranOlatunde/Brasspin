import { isCents } from "@/lib/money";

// What GET /deals/{id}/statement returns (PRD 10.6.3 "Get statement"). Pure: no I/O. Built from
// settlements rows only, field by field, so nothing else (the mark-paid reference, an email, a
// handle) can reach the response through an extra property.

export type StatementLine = { code: string; label: string; cents: number };

export type StatementRow = {
  version: number;
  issuedAt: Date;
  termsHash: string;
  inputsHash: string;
  lines: StatementLine[];
  baseCents: number;
  bonusCents: number;
  totalCents: number;
  excludedWouldAddCents: number;
  revisionReason: string | null;
};

export type StatementVersionView = {
  version: number;
  issued_at: string;
  terms_hash: string;
  inputs_hash: string;
  lines: StatementLine[];
  base_cents: number;
  bonus_cents: number;
  total_cents: number;
  excluded_would_add_cents: number;
  revision_reason: string | null;
};

export type StatementView = {
  deal_id: string;
  // The deal's status (PRD 10.5.3), so a screen can tell "no statement yet" from "statement issued".
  status: string;
  currency: "USD";
  // Oldest first. Empty until the first statement is issued.
  versions: StatementVersionView[];
};

const money = (value: number, field: string): number => {
  if (!isCents(value)) throw new Error(`statement: ${field} is not integer cents`);
  return value;
};

const versionView = (row: StatementRow): StatementVersionView => ({
  version: row.version,
  issued_at: row.issuedAt.toISOString(),
  terms_hash: row.termsHash,
  inputs_hash: row.inputsHash,
  lines: row.lines.map((line) => ({ code: line.code, label: line.label, cents: money(line.cents, "line") })),
  base_cents: money(row.baseCents, "base_cents"),
  bonus_cents: money(row.bonusCents, "bonus_cents"),
  total_cents: money(row.totalCents, "total_cents"),
  excluded_would_add_cents: money(row.excludedWouldAddCents, "excluded_would_add_cents"),
  revision_reason: row.revisionReason,
});

export function buildStatementView(deal: { dealId: string; status: string }, rows: StatementRow[]): StatementView {
  return {
    deal_id: deal.dealId,
    status: deal.status,
    currency: "USD",
    versions: [...rows].sort((a, b) => a.version - b.version).map(versionView),
  };
}
