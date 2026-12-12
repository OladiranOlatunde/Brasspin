import { describe, expect, it } from "vitest";
import { buildStatementView, type StatementRow } from "@/server/domain/statement-view";

const row = (version: number, overrides: Partial<StatementRow> = {}): StatementRow => ({
  version,
  issuedAt: new Date(`2026-12-0${version}T10:00:00.000Z`),
  termsHash: "a".repeat(64),
  inputsHash: "b".repeat(64),
  lines: [
    { code: "BASE", label: "Base pay for approved deliverables", cents: 20_000 },
    { code: "VIEW_BONUS", label: "View milestone bonus", cents: 5_000 },
  ],
  baseCents: 20_000,
  bonusCents: 5_000,
  totalCents: 25_000,
  excludedWouldAddCents: 0,
  revisionReason: null,
  ...overrides,
});

describe("buildStatementView", () => {
  it("is an empty list before any statement is issued", () => {
    expect(buildStatementView({ dealId: "d1", status: "measuring" }, [])).toEqual({ deal_id: "d1", status: "measuring", currency: "USD", versions: [] });
  });

  it("maps a row to the PRD 10.6.3 fields in integer cents, with ISO times", () => {
    const view = buildStatementView({ dealId: "d1", status: "statement_issued" }, [row(1)]);
    expect(view.versions).toEqual([
      {
        version: 1,
        issued_at: "2026-12-01T10:00:00.000Z",
        terms_hash: "a".repeat(64),
        inputs_hash: "b".repeat(64),
        lines: [
          { code: "BASE", label: "Base pay for approved deliverables", cents: 20_000 },
          { code: "VIEW_BONUS", label: "View milestone bonus", cents: 5_000 },
        ],
        base_cents: 20_000,
        bonus_cents: 5_000,
        total_cents: 25_000,
        excluded_would_add_cents: 0,
        revision_reason: null,
      },
    ]);
  });

  it("orders versions oldest first whatever order the rows arrive in", () => {
    const view = buildStatementView({ dealId: "d1", status: "statement_issued" }, [row(2), row(1)]);
    expect(view.versions.map((v) => v.version)).toEqual([1, 2]);
  });

  it("picks only the named fields: an extra property on a row never reaches the response", () => {
    const dirty = { ...row(1), reference: "TXN-1", email: "someone@example.com" } as StatementRow;
    const text = JSON.stringify(buildStatementView({ dealId: "d1", status: "paid_marked" }, [dirty]));
    expect(text).not.toContain("TXN-1");
    expect(text).not.toContain("example.com");
  });

  it("refuses a total that is not integer cents", () => {
    expect(() => buildStatementView({ dealId: "d1", status: "paid_marked" }, [row(1, { totalCents: Number.NaN })])).toThrow(/integer cents/);
  });
});
