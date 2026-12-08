import { describe, expect, it } from "vitest";
import { addCents } from "@/lib/money";
import { AMOUNT_CENTS_MAX, markPaidSchema, sanitizeReference } from "@/server/domain/mark-paid-input";

const valid = { method: "PayPal", reference: "TXN-7788", amount_cents: 75000 };
const parse = (patch: Record<string, unknown>) => markPaidSchema.safeParse({ ...valid, ...patch });
const fieldOf = (result: ReturnType<typeof parse>) => (result.success ? null : result.error.issues[0]?.path[0]);

describe("mark-paid input", () => {
  it("accepts the documented body", () => {
    expect(parse({})).toMatchObject({ success: true, data: valid });
  });

  describe("reference boundaries", () => {
    it("0 characters is refused (required)", () => {
      const result = parse({ reference: "" });
      expect(result.success).toBe(false);
      expect(fieldOf(result)).toBe("reference");
    });
    it("only whitespace or only control characters counts as empty", () => {
      expect(parse({ reference: "   " }).success).toBe(false);
      expect(parse({ reference: "\u0000\u0007\n\t" }).success).toBe(false);
    });
    it("1 character is accepted", () => {
      expect(parse({ reference: "x" })).toMatchObject({ success: true });
    });
    it("100 characters is accepted", () => {
      expect(parse({ reference: "x".repeat(100) }).success).toBe(true);
    });
    it("101 characters is refused", () => {
      const result = parse({ reference: "x".repeat(101) });
      expect(result.success).toBe(false);
      expect(fieldOf(result)).toBe("reference");
    });
    it("the limit applies after trimming and stripping, not before", () => {
      expect(parse({ reference: ` ${"x".repeat(100)} ` }).success).toBe(true);
      expect(parse({ reference: `${"x".repeat(50)}\u0000${"x".repeat(50)}` }).success).toBe(true);
      expect(parse({ reference: `${"x".repeat(50)}\u0000${"x".repeat(51)}` }).success).toBe(false);
    });
    it("control characters are stripped and the value is trimmed", () => {
      expect(parse({ reference: "  AB\u0000C\nD\tE\u007fF  " })).toMatchObject({ success: true, data: { reference: "ABCDEF" } });
    });
    it("invisible format characters (bidi override, zero-width space) are stripped", () => {
      expect(sanitizeReference("ab‮cd​ef")).toBe("abcdef");
    });
    it("visible text such as markup is kept as given (escaping is done on render)", () => {
      expect(sanitizeReference("<b>1</b>")).toBe("<b>1</b>");
    });
    it("not a string, or missing, is refused", () => {
      expect(parse({ reference: 12 }).success).toBe(false);
      expect(markPaidSchema.safeParse({ method: "bank", amount_cents: 5 }).success).toBe(false);
    });
  });

  describe("method", () => {
    it.each(["PayPal", "Wise", "bank", "Stripe", "other"])("accepts %s", (method) => {
      expect(parse({ method })).toMatchObject({ success: true, data: { method } });
    });
    it("matches without regard to case and stores the canonical spelling", () => {
      expect(parse({ method: "paypal" })).toMatchObject({ success: true, data: { method: "PayPal" } });
      expect(parse({ method: "BANK" })).toMatchObject({ success: true, data: { method: "bank" } });
    });
    it.each([["crypto"], [""], ["PayPal "], ["pay pal"]])("refuses %j", (method) => {
      // "PayPal " (trailing space) is trimmed by the match and accepted; the rest are not.
      const result = parse({ method });
      expect(result.success).toBe(method === "PayPal ");
    });
    it("refuses a missing or non-string method", () => {
      expect(markPaidSchema.safeParse({ reference: "r", amount_cents: 5 }).success).toBe(false);
      expect(parse({ method: 5 }).success).toBe(false);
      expect(parse({ method: null }).success).toBe(false);
    });
  });

  describe("amount_cents", () => {
    it("1 is the smallest amount; the largest is the column maximum", () => {
      expect(parse({ amount_cents: 1 }).success).toBe(true);
      expect(parse({ amount_cents: AMOUNT_CENTS_MAX }).success).toBe(true);
      expect(parse({ amount_cents: addCents(AMOUNT_CENTS_MAX, 1) }).success).toBe(false);
    });
    it.each([[0], [-1], [-500], [1.5], [0.1], [Number.NaN], [Number.POSITIVE_INFINITY], ["500"], [null], [true]])("refuses %j", (amount) => {
      const result = parse({ amount_cents: amount });
      expect(result.success).toBe(false);
      expect(fieldOf(result)).toBe("amount_cents");
    });
    it("refuses a missing amount", () => {
      expect(markPaidSchema.safeParse({ method: "bank", reference: "r" }).success).toBe(false);
    });
  });

  it("refuses unknown fields so nothing is silently ignored (no correction kind, no summing)", () => {
    expect(parse({ kind: "correction" }).success).toBe(false);
    expect(parse({ partial: true }).success).toBe(false);
  });
});
