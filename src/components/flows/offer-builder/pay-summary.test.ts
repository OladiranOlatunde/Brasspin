import { describe, expect, it } from "vitest";
import { summarisePay } from "./pay-summary";

describe("summarisePay", () => {
  it("states the pay per creator, the total and the maximum with two decimals", () => {
    expect(summarisePay(20000, 3)).toEqual({
      sentence: "You pay $200.00 per creator.",
      total: "× 3 slots = $600.00 total",
      maxLine: "Most you could pay: $600.00",
      timing: "Paid within 7 days of the statement.",
    });
  });

  it("uses the singular for one slot", () => {
    expect(summarisePay(2500, 1)?.total).toBe("× 1 slot = $25.00 total");
  });

  it("keeps the cap boundary exact", () => {
    expect(summarisePay(1_000_000, 10)?.maxLine).toBe("Most you could pay: $100,000.00");
  });

  it("returns null until there is a valid amount and slot count", () => {
    expect(summarisePay(null, 1)).toBeNull();
    expect(summarisePay(-1, 1)).toBeNull();
    expect(summarisePay(2500.5, 1)).toBeNull();
    expect(summarisePay(2500, 0)).toBeNull();
    expect(summarisePay(2500, 11)).toBeNull();
    expect(summarisePay(2500, 1.5)).toBeNull();
  });

  it("keeps the per-creator sentence independent of the slot count", () => {
    for (let slots = 1; slots <= 10; slots += 1) {
      const one = summarisePay(5000, 1);
      const many = summarisePay(5000, slots);
      expect(many).not.toBeNull();
      expect(one?.sentence).toBe(many?.sentence);
    }
  });
});
