import { describe, expect, it } from "vitest";
import { addCents, formatUsd, formatUsdInput, isCents, parseUsdInput } from "@/lib/money";

describe("formatUsd", () => {
  it("always shows two decimals", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(5)).toBe("$0.05");
    expect(formatUsd(100)).toBe("$1.00");
    expect(formatUsd(2500)).toBe("$25.00");
    expect(formatUsd(3900)).toBe("$39.00");
  });

  it("groups thousands and never rounds", () => {
    expect(formatUsd(100000)).toBe("$1,000.00");
    expect(formatUsd(1_000_000)).toBe("$10,000.00");
    expect(formatUsd(123_456_789)).toBe("$1,234,567.89");
    expect(formatUsd(99)).toBe("$0.99");
  });

  it("handles a negative amount", () => {
    expect(formatUsd(-250)).toBe("-$2.50");
  });

  it("refuses anything that is not a whole number of cents", () => {
    expect(() => formatUsd(12.5)).toThrow(RangeError);
    expect(() => formatUsd(Number.NaN)).toThrow(RangeError);
    expect(() => formatUsd(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("isCents", () => {
  it("accepts only non-negative safe integers", () => {
    expect(isCents(0)).toBe(true);
    expect(isCents(2500)).toBe(true);
    expect(isCents(25.5)).toBe(false);
    expect(isCents(-1)).toBe(false);
    expect(isCents(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isCents("2500")).toBe(false);
    expect(isCents(null)).toBe(false);
  });
});

describe("integer cent helpers", () => {
  it("adds signed cents without leaving the safe integer range", () => {
    expect(addCents(100, -25)).toBe(75);
    expect(() => addCents(Number.MAX_SAFE_INTEGER, 1)).toThrow(RangeError);
  });

  it("parses decimal input exactly into signed cents", () => {
    expect(parseUsdInput("12.34")).toBe(1234);
    expect(parseUsdInput("-0.05")).toBe(-5);
    expect(parseUsdInput("12")).toBe(1200);
    expect(parseUsdInput("12.345")).toBeNull();
    expect(parseUsdInput("90071992547410.00")).toBeNull();
  });

  it("formats input cents without floating point", () => {
    expect(formatUsdInput(1234)).toBe("12.34");
    expect(formatUsdInput(-5)).toBe("-0.05");
    expect(() => formatUsdInput(1.5)).toThrow(RangeError);
  });
});

describe("divideCentsRounded", () => {
  it("rounds half up to whole cents", async () => {
    const { divideCentsRounded } = await import("@/lib/money");
    expect(divideCentsRounded(1000, 3)).toBe(333);
    expect(divideCentsRounded(1001, 2)).toBe(501);
    expect(divideCentsRounded(0, 4)).toBe(0);
    expect(() => divideCentsRounded(100, 0)).toThrow(RangeError);
  });
});
