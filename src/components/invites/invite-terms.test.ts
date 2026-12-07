import { describe, expect, it } from "vitest";
import type { Terms } from "@/server/domain/terms";
import { termsBonusLines } from "./invite-terms";

const base: Terms = { currency: "USD", deliverablesTotal: 1, baseCents: 35000, totalCapCents: 50000, bonus: { capCents: 15000 } };

describe("termsBonusLines: every frozen bonus condition is stated, nothing is added", () => {
  it("no ladders: says the base fee is the whole payment, with no cap line", () => {
    expect(termsBonusLines(base, "sponsored_distribution")).toEqual([{ kind: "none" }]);
  });

  it("views: the gate, the counting mode, each tier and the bonus cap, in order", () => {
    const lines = termsBonusLines(
      { ...base, bonus: { capCents: 15000, views: { mode: "best_deliverable_only", minViewsGate: 1000, tiers: [{ thresholdViews: 5000, amountCents: 5000 }, { thresholdViews: 20000, amountCents: 15000 }] } } },
      "sponsored_distribution",
    );
    expect(lines.map((line) => line.kind)).toEqual(["views_gate", "views_mode_best", "views_tier", "views_tier", "bonus_cap"]);
    expect(lines[2]).toEqual({ kind: "views_tier", thresholdViews: 5000, cents: 5000 });
    expect(lines.at(-1)).toEqual({ kind: "bonus_cap", cents: 15000 });
  });

  it("conversions carry the event, the amount each and the cap on paid conversions", () => {
    const lines = termsBonusLines({ ...base, bonus: { capCents: 9000, conversions: { event: "trial", perConversionCents: 300, maxPaidConversions: 30 } } }, "sponsored_distribution");
    expect(lines[0]).toEqual({ kind: "conversions", event: "trial", cents: 300, max: 30 });
  });

  it("customers and revenue ladders say only verified or founder-signed numbers count", () => {
    const lines = termsBonusLines(
      { ...base, bonus: { capCents: 9000, customers: { tiers: [{ threshold: 10, amountCents: 3000 }] }, revenue: { tiers: [{ threshold: 100000, amountCents: 6000 }] } } },
      "sponsored_distribution",
    );
    expect(lines.filter((line) => line.kind === "verified_only")).toHaveLength(2);
    expect(lines).toContainEqual({ kind: "customer_tier", threshold: 10, cents: 3000 });
    expect(lines).toContainEqual({ kind: "revenue_tier", thresholdCents: 100000, cents: 6000 });
  });

  it("UGC production: states the base fee is never gated, and lists no ladder even if one is present", () => {
    const lines = termsBonusLines({ ...base, bonus: { capCents: 9000, views: { mode: "per_deliverable", minViewsGate: 0, tiers: [{ thresholdViews: 1, amountCents: 1 }] } } }, "ugc_production");
    expect(lines).toEqual([{ kind: "ugc" }]);
  });
});
