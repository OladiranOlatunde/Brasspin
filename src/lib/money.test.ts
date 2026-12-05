import { describe, expect, it } from "vitest";
import { addCents, centsToInputValue, formatUsd, inputValueToCents, isCents } from "@/lib/money";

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


describe("input helpers", () => {
  it("adds whole cents", () => expect(addCents(25000, 50000)).toBe(75000));
  it("shows cents as a plain two-decimal value", () => {
    expect(centsToInputValue(0)).toBe("0.00");
    expect(centsToInputValue(5)).toBe("0.05");
    expect(centsToInputValue(123456)).toBe("1234.56");
    expect(centsToInputValue(-150)).toBe("-1.50");
  });
  it("reads typed amounts as cents without a float", () => {
    expect(inputValueToCents("12")).toBe(1200);
    expect(inputValueToCents("12.3")).toBe(1230);
    expect(inputValueToCents("12.34")).toBe(1234);
    expect(inputValueToCents("-1.50")).toBe(-150);
    expect(inputValueToCents("0.07")).toBe(7);
  });
  it("refuses anything that is not a plain amount", () => {
    for (const bad of ["", "abc", "1.234", "1,5", "1e3", ".5", "1.", "99999999999"]) expect(inputValueToCents(bad)).toBeNull();
  });
});
