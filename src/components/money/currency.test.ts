import { describe, expect, it } from "vitest";
import { centsToInputText, formatCents, multiplyCents, parseMoneyInput, splitCents } from "./currency";

describe("parseMoneyInput", () => {
  it.each([
    ["25", 2500],
    ["25.00", 2500],
    ["25.5", 2550],
    ["$200", 20000],
    ["$ 200.05", 20005],
    ["1,250", 125000],
    ["$1,250.99", 125099],
    ["10000", 1000000],
    ["0", 0],
    ["0.01", 1],
    ["  300  ", 30000],
  ])("reads %s as %s cents", (text, cents) => {
    expect(parseMoneyInput(text)).toBe(cents);
  });

  it.each(["", "   ", "abc", "12.345", "1.2.3", "-5", "$-5", "1,25", "12,34,567", "1e3", "$", ".5", "5.", "1 000", "0x10", "NaN", "999999999999999"])(
    "rejects %j",
    (text) => {
      expect(parseMoneyInput(text)).toBeNull();
    },
  );

  it("always returns an integer", () => {
    for (let cents = 0; cents < 2000; cents += 7) {
      const parsed = parseMoneyInput(centsToInputText(cents));
      expect(Number.isInteger(parsed)).toBe(true);
    }
  });

  it("round-trips every cent value from 0 to 250,000 through the input text", () => {
    const mismatches: number[] = [];
    for (let cents = 0; cents <= 250_000; cents += 1) {
      if (parseMoneyInput(centsToInputText(cents)) !== cents) mismatches.push(cents);
    }
    expect(mismatches).toEqual([]);
  });

  it("round-trips through the formatted display too", () => {
    for (const cents of [0, 1, 99, 100, 2500, 123_456, 1_000_000, 987_654_321]) {
      expect(parseMoneyInput(formatCents(cents))).toBe(cents);
    }
  });
});

describe("formatCents", () => {
  it.each([
    [0, "$0.00"],
    [1, "$0.01"],
    [99, "$0.99"],
    [100, "$1.00"],
    [2500, "$25.00"],
    [125000, "$1,250.00"],
    [1000000, "$10,000.00"],
    [123456789, "$1,234,567.89"],
  ])("formats %s as %s", (cents, text) => {
    expect(formatCents(cents)).toBe(text);
  });

  it("uses a true minus for negative amounts", () => {
    expect(formatCents(-2550)).toBe("\u2212$25.50");
  });

  it("always shows two decimals", () => {
    for (const cents of [0, 5, 10, 100, 101, 999, 10_000]) {
      expect(formatCents(cents)).toMatch(/\.\d{2}$/);
    }
  });
});

describe("splitCents", () => {
  it("splits whole dollars from the two decimals", () => {
    expect(splitCents(125000)).toEqual({ whole: "$1,250", fraction: ".00" });
    expect(splitCents(5)).toEqual({ whole: "$0", fraction: ".05" });
    expect(splitCents(-2550)).toEqual({ whole: "\u2212$25", fraction: ".50" });
  });

  it("joins back to formatCents", () => {
    for (const cents of [0, 1, 99, 100, 123_456, 1_000_000]) {
      const { whole, fraction } = splitCents(cents);
      expect(`${whole}${fraction}`).toBe(formatCents(cents));
    }
  });
});

describe("centsToInputText", () => {
  it("has no symbol or grouping and two decimals", () => {
    expect(centsToInputText(125000)).toBe("1250.00");
    expect(centsToInputText(5)).toBe("0.05");
  });
});

describe("multiplyCents", () => {
  it("keeps integers", () => {
    expect(multiplyCents(20000, 3)).toBe(60000);
    expect(Number.isInteger(multiplyCents(2550, 7))).toBe(true);
  });
});
