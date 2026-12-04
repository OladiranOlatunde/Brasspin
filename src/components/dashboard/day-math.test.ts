import { describe, expect, it } from "vitest";
import { addDays, daysUntil } from "./day-math";

describe("addDays", () => {
  it("adds across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-03", 7)).toBe("2026-12-10");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2028-02-27", 2)).toBe("2028-02-29");
    expect(addDays("2026-12-03", 0)).toBe("2026-12-03");
  });

  it("returns null for a date that is not real", () => {
    expect(addDays("2026-13-01", 1)).toBeNull();
    expect(addDays("nope", 1)).toBeNull();
  });
});

describe("daysUntil", () => {
  it("counts calendar days, forward and back", () => {
    expect(daysUntil("2026-12-03", "2026-12-03")).toBe(0);
    expect(daysUntil("2026-12-03", "2026-12-05")).toBe(2);
    expect(daysUntil("2026-12-03", "2026-12-01")).toBe(-2);
  });

  it("crosses month, year and leap-day boundaries", () => {
    expect(daysUntil("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysUntil("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysUntil("2027-02-28", "2027-03-01")).toBe(1);
  });

  it("returns null for anything that is not a real date", () => {
    expect(daysUntil("2026-02-30", "2026-03-01")).toBeNull();
    expect(daysUntil("2026-12-03", "tomorrow")).toBeNull();
    expect(daysUntil("", "2026-12-03")).toBeNull();
  });
});
