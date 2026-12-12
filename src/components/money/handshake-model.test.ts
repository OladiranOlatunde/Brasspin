import { describe, expect, it } from "vitest";
import type { StatementRead } from "./contract";
import { canRevise, checkMarkPaid, checkRevision, cleanReference, needsAcknowledgement, typedBackMatches } from "./handshake-model";

const draft = { method: "bank" as const, reference: " TRF-1 ", amountText: "750.00", paidOutside: true };
const version = { version: 1, issued_at: "2026-12-02T09:00:00.000Z", terms_hash: "terms", inputs_hash: "inputs", base_cents: 75000, bonus_cents: 0, excluded_would_add_cents: 0, total_cents: 75000, lines: [], revision_reason: null, reason: null };
const data = (over: Partial<StatementRead> = {}): StatementRead => ({
  deal_id: "d", currency: "USD", startup_name: "s", creator_name: "c", status: "statement_issued", versions: [version], acknowledged_version: null,
  payment: null, respond_by: null, dispute: null, receipt_id: null, ...over,
});

describe("mark paid, step one", () => {
  it("turns dollars into integer cents and cleans the reference", () => {
    expect(checkMarkPaid(draft)).toEqual({ ok: true, input: { amount_cents: 75000, method: "bank", reference: "TRF-1" } });
    expect(checkMarkPaid({ ...draft, amountText: "$1,250.5" })).toMatchObject({ ok: true, input: { amount_cents: 125050 } });
  });

  it("refuses an empty or over-long reference, a bad or zero amount, and an unticked confirmation", () => {
    expect(checkMarkPaid({ ...draft, reference: "  " })).toEqual({ ok: false, errors: { reference: true } });
    expect(checkMarkPaid({ ...draft, reference: "x".repeat(101) })).toEqual({ ok: false, errors: { reference: true } });
    expect(checkMarkPaid({ ...draft, reference: "x".repeat(100) }).ok).toBe(true);
    expect(checkMarkPaid({ ...draft, reference: "🙂".repeat(100) }).ok).toBe(true);
    expect(checkMarkPaid({ ...draft, reference: "🙂".repeat(101) })).toMatchObject({ ok: false, errors: { reference: true } });
    expect(checkMarkPaid({ ...draft, amountText: "0" })).toEqual({ ok: false, errors: { amount: true } });
    expect(checkMarkPaid({ ...draft, amountText: "12.345" })).toEqual({ ok: false, errors: { amount: true } });
    expect(checkMarkPaid({ ...draft, amountText: "abc" })).toEqual({ ok: false, errors: { amount: true } });
    expect(checkMarkPaid({ ...draft, paidOutside: false })).toEqual({ ok: false, errors: { confirm: true } });
  });

  it("strips control characters from the reference", () => {
    expect(cleanReference("a\u0000b\nc\u007f ")).toBe("abc");
    expect(cleanReference("ab\u200Bcd")).toBe("abcd");
  });
});

describe("mark paid, step two: the amount typed back", () => {
  it("matches to the cent, in any plain way of writing it", () => {
    for (const typed of ["750", "750.00", "$750.00", " 750.0 "]) expect(typedBackMatches(typed, 75000), typed).toBe(true);
  });

  it("does not match a different amount, a typo, or nothing", () => {
    for (const typed of ["", "75", "7500", "750.01", "seven", "749.99"]) expect(typedBackMatches(typed, 75000), typed).toBe(false);
  });
});

describe("acknowledgement and revision", () => {
  it("the creator must acknowledge the newest version, so an older acknowledgement does not cover it", () => {
    expect(needsAcknowledgement(data())).toBe(true);
    expect(needsAcknowledgement(data({ acknowledged_version: 1 }))).toBe(false);
    expect(needsAcknowledgement(data({ versions: [version, { ...version, version: 2 }], acknowledged_version: 1 }))).toBe(true);
    expect(needsAcknowledgement(data({ versions: [] }))).toBe(false);
  });

  it("the founder can revise only before an acknowledgement and only with a statement", () => {
    expect(canRevise(data())).toBe(true);
    expect(canRevise(data({ acknowledged_version: 1 }))).toBe(false);
    expect(canRevise(data({ versions: [] }))).toBe(false);
    expect(canRevise(data({ status: "paid_marked" }))).toBe(false);
  });

  it("a revision needs a reason of up to 300 characters and a valid amount, which may be negative or zero", () => {
    expect(checkRevision("Late repost", "-50.00")).toEqual({ ok: true, reason: "Late repost", adjustment_cents: -5000 });
    expect(checkRevision("Late repost", "")).toEqual({ ok: true, reason: "Late repost", adjustment_cents: 0 });
    expect(checkRevision(" ", "1.00")).toEqual({ ok: false });
    expect(checkRevision("x".repeat(301), "1.00")).toEqual({ ok: false });
    expect(checkRevision("ok", "1.234")).toEqual({ ok: false });
  });
});
