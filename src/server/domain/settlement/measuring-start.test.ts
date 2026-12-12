import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DELIVERABLE_STATUSES } from "@/server/domain/enums";
import { planMeasuringStart, type MeasuringDeliverable } from "@/server/domain/settlement/measuring-start";

// Tests first (AGENTS.md 10.3) for the one rule that moves a deal from active to measuring and sets
// settle_after (PRD 10.5.3, 10.7.4 rules 1 and 5, EC-11).

const DAY = 24 * 3_600_000;
const NOW = new Date("2026-12-08T12:00:00.000Z");
const T0 = new Date("2026-11-01T00:00:00.000Z");
const at = (days: number) => new Date(T0.getTime() + days * DAY);
const d = (status: string, postedDays: number | null): MeasuringDeliverable => ({ status, firstPostedAt: postedDays === null ? null : at(postedDays) });
const plan = (deliverables: MeasuringDeliverable[], measurementDays = 14, now = NOW) =>
  planMeasuringStart({ status: "active", measurementDays, deliverables, now });

describe("planMeasuringStart", () => {
  it("waits while any deliverable is not terminal", () => {
    for (const status of DELIVERABLE_STATUSES.filter((s) => !["approved", "rejected", "lapsed", "cancelled"].includes(s))) {
      expect(plan([d("approved", 0), d(status, null)])).toEqual({ kind: "wait", reason: "deliverable_not_terminal" });
    }
  });

  it("waits for a deal with no deliverables", () => {
    expect(plan([])).toEqual({ kind: "wait", reason: "no_deliverables" });
  });

  it("leaves a deal whose deliverables are all lapsed or cancelled to the lapse edge", () => {
    expect(plan([d("lapsed", null), d("cancelled", null)])).toEqual({ kind: "wait", reason: "all_lapsed_or_cancelled" });
  });

  it("does nothing for a deal that is not active", () => {
    expect(planMeasuringStart({ status: "measuring", measurementDays: 14, deliverables: [d("approved", 0)], now: NOW })).toEqual({ kind: "wait", reason: "not_active" });
  });

  it("settle_after is the last approved window end: first post + measurement days (EC-11)", () => {
    const result = plan([d("approved", 0), d("approved", 5), d("rejected", 9)], 14);
    expect(result).toMatchObject({ kind: "start", settleAfterMs: at(19).getTime() });
  });

  it("a rejected or lapsed deliverable adds no window", () => {
    expect(plan([d("approved", 2), d("rejected", 30), d("lapsed", 40)], 7)).toMatchObject({ kind: "start", settleAfterMs: at(9).getTime() });
  });

  it("with no approved deliverable (some rejected) settle_after is now, so the run lapses the deal", () => {
    expect(plan([d("rejected", 1), d("lapsed", null)])).toMatchObject({ kind: "start", settleAfterMs: NOW.getTime() });
  });

  it("an approved deliverable with no first_posted_at adds no window", () => {
    expect(plan([d("approved", null)])).toMatchObject({ kind: "start", settleAfterMs: NOW.getTime() });
  });

  it("is never moved by the grace: the 48 hours are added by the statement run, not here", () => {
    expect(plan([d("approved", 0)], 1)).toMatchObject({ settleAfterMs: at(1).getTime() });
  });

  it("property: settle_after is the max window end of approved deliverables, independent of order", () => {
    const status = fc.constantFrom("approved", "rejected", "lapsed", "cancelled");
    const row = fc.record({ status, days: fc.option(fc.integer({ min: 0, max: 60 }), { nil: null }) });
    fc.assert(
      fc.property(fc.array(row, { minLength: 1, maxLength: 6 }), fc.integer({ min: 1, max: 60 }), (rows, measurementDays) => {
        const list = rows.map((r) => d(r.status, r.days));
        const result = plan(list, measurementDays);
        if (rows.every((r) => r.status === "lapsed" || r.status === "cancelled")) {
          expect(result.kind).toBe("wait");
          return;
        }
        expect(result.kind).toBe("start");
        if (result.kind !== "start") return;
        const ends = rows.flatMap((r) => (r.status === "approved" && r.days !== null ? [at(r.days + measurementDays).getTime()] : []));
        expect(result.settleAfterMs).toBe(ends.length ? Math.max(...ends) : NOW.getTime());
        expect(plan([...list].reverse(), measurementDays)).toEqual(result);
      }),
    );
  });
});
