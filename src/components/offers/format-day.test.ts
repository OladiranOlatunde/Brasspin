import { describe, expect, it } from "vitest";
import { formatDay } from "./format-day";

describe("formatDay", () => {
  it.each([
    ["2026-12-19", "Sat 19 Dec 2026"],
    ["2026-12-18", "Fri 18 Dec 2026"],
    ["2026-12-02", "Wed 2 Dec 2026"],
    ["2027-01-01", "Fri 1 Jan 2027"],
    ["2028-02-29", "Tue 29 Feb 2028"],
  ])("formats %s as %s", (iso, text) => {
    expect(formatDay(iso)).toBe(text);
  });

  it.each(["", "2026-02-30", "2026-13-01", "19/12/2026", "not a date"])("returns %j unchanged", (value) => {
    expect(formatDay(value)).toBe(value);
  });
});
