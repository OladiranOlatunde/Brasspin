import { describe, expect, it } from "vitest";
import { retryAfterSeconds, windowFor } from "@/server/rate-limit/window";

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

describe("windowFor", () => {
  it("aligns an hourly window to the top of the hour", () => {
    const window = windowFor(new Date("2026-12-04T10:37:12.345Z"), HOUR);
    expect(window.start.toISOString()).toBe("2026-12-04T10:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-12-04T11:00:00.000Z");
  });

  it("aligns a per-minute window to the start of the minute", () => {
    const window = windowFor(new Date("2026-12-04T10:37:12.345Z"), MINUTE);
    expect(window.start.toISOString()).toBe("2026-12-04T10:37:00.000Z");
    expect(window.end.toISOString()).toBe("2026-12-04T10:38:00.000Z");
  });

  it("gives every instant in the window the same start, so requests share a counter", () => {
    const first = windowFor(new Date("2026-12-04T10:00:00.000Z"), HOUR);
    const last = windowFor(new Date("2026-12-04T10:59:59.999Z"), HOUR);
    expect(first.start).toEqual(last.start);
  });

  it("refuses a duration that is not a positive number", () => {
    expect(() => windowFor(new Date(), 0)).toThrow(RangeError);
    expect(() => windowFor(new Date(), -1)).toThrow(RangeError);
    expect(() => windowFor(new Date(), Number.NaN)).toThrow(RangeError);
  });
});

describe("retryAfterSeconds", () => {
  it("rounds up to the next whole second", () => {
    expect(retryAfterSeconds(new Date("2026-12-04T10:59:59.200Z"), new Date("2026-12-04T11:00:00.000Z"))).toBe(1);
    expect(retryAfterSeconds(new Date("2026-12-04T10:58:30.000Z"), new Date("2026-12-04T11:00:00.000Z"))).toBe(90);
  });

  it("never returns less than one second", () => {
    expect(retryAfterSeconds(new Date("2026-12-04T11:00:00.000Z"), new Date("2026-12-04T11:00:00.000Z"))).toBe(1);
  });
});
