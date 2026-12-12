import { describe, expect, it } from "vitest";
import { exclusionReason, type ClassifyInput } from "@/server/ingest/classify";

const RECEIVED = new Date("2026-12-08T12:00:00.000Z");
const base: ClassifyInput = {
  type: "signup",
  test: false,
  fromLocalhost: false,
  refResolved: true,
  occurredAt: RECEIVED,
  receivedAt: RECEIVED,
  firstClickAt: new Date("2026-12-08T10:00:00.000Z"),
};
const hoursBefore = (hours: number) => new Date(RECEIVED.getTime() - hours * 3_600_000);

describe("exclusionReason", () => {
  it("counts a resolved, in-time conversion", () => {
    expect(exclusionReason(base)).toBeNull();
  });

  it("IR-05 test flag and localhost", () => {
    expect(exclusionReason({ ...base, test: true })).toBe("test");
    expect(exclusionReason({ ...base, fromLocalhost: true })).toBe("test");
  });

  it("IR-03 unknown or missing ref", () => {
    expect(exclusionReason({ ...base, refResolved: false })).toBe("unknown_ref");
  });

  it("IR-04 earlier than the link's first click", () => {
    expect(exclusionReason({ ...base, occurredAt: new Date("2026-12-08T09:59:59.000Z") })).toBe("time_travel");
    expect(exclusionReason({ ...base, firstClickAt: null })).toBeNull();
  });

  it("C-52: 48 hours exactly still counts, one second more is late", () => {
    expect(exclusionReason({ ...base, occurredAt: hoursBefore(48), firstClickAt: null })).toBeNull();
    expect(exclusionReason({ ...base, occurredAt: new Date(hoursBefore(48).getTime() - 1000), firstClickAt: null })).toBe("late_event");
  });

  it("refuses a timestamp more than the skew ahead of receipt", () => {
    expect(exclusionReason({ ...base, occurredAt: new Date(RECEIVED.getTime() + 300_000) })).toBeNull();
    expect(exclusionReason({ ...base, occurredAt: new Date(RECEIVED.getTime() + 301_000) })).toBe("future_timestamp");
  });

  it("verify and ping are never conversions", () => {
    expect(exclusionReason({ ...base, type: "verify", refResolved: false })).toBe("not_a_conversion");
    expect(exclusionReason({ ...base, type: "ping" })).toBe("not_a_conversion");
  });
});
