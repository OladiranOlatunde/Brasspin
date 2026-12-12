import { describe, expect, it } from "vitest";
import fc from "fast-check";
import type { Terms } from "@/server/domain/terms";
import {
  hasVerifiedSource,
  LADDER_METRICS,
  metricsInTerms,
  UNVERIFIED_METRIC_SOURCE,
  unverifiedMetrics,
  unverifiedSourceIssues,
  type LadderMetric,
} from "@/server/domain/settlement/verified-source";

const tiers = [{ threshold: 10, amountCents: 1000 }];
const ladders: Record<LadderMetric, Terms["bonus"]> = {
  views: { capCents: 100, views: { mode: "best_deliverable_only", minViewsGate: 0, tiers: [{ thresholdViews: 100, amountCents: 100 }] } },
  conversions: { capCents: 100, conversions: { event: "signup", perConversionCents: 100, maxPaidConversions: 5 } },
  customers: { capCents: 100, customers: { tiers } },
  revenue: { capCents: 100, revenue: { tiers } },
};
const termsWith = (...metrics: LadderMetric[]): Terms => ({
  currency: "USD",
  deliverablesTotal: 1,
  baseCents: 10000,
  totalCapCents: 50000,
  bonus: Object.assign({ capCents: 100 }, ...metrics.map((m) => ladders[m])) as Terms["bonus"],
});

// The state table: every metric kind, blocked or allowed, today.
const EXPECTED: Record<LadderMetric, boolean> = { views: true, conversions: true, customers: false, revenue: false };

describe("hasVerifiedSource", () => {
  it.each(LADDER_METRICS)("%s", (metric) => {
    expect(hasVerifiedSource(metric)).toBe(EXPECTED[metric]);
  });
});

describe("unverifiedSourceIssues", () => {
  it.each(LADDER_METRICS)("terms paying on %s alone", (metric) => {
    const issues = unverifiedSourceIssues(termsWith(metric));
    if (EXPECTED[metric]) expect(issues).toEqual([]);
    else expect(issues).toEqual([expect.objectContaining({ field: `terms.bonus.${metric}`, rule: UNVERIFIED_METRIC_SOURCE })]);
  });

  it("allows terms with no ladder at all", () => {
    expect(unverifiedSourceIssues(termsWith())).toEqual([]);
  });

  it("names the metric and carries no money", () => {
    const [issue] = unverifiedSourceIssues(termsWith("revenue"));
    expect(issue?.message).toContain("revenue");
    expect(issue?.message).not.toMatch(/\$|\d/);
  });

  it("property: any combination is blocked exactly when it holds an unverified metric", () => {
    fc.assert(
      fc.property(fc.subarray([...LADDER_METRICS]), (subset) => {
        const terms = termsWith(...subset);
        const expectedBlocked = subset.filter((m) => !EXPECTED[m]);
        expect(metricsInTerms(terms)).toEqual(LADDER_METRICS.filter((m) => subset.includes(m)));
        expect(unverifiedMetrics(terms)).toEqual(LADDER_METRICS.filter((m) => expectedBlocked.includes(m)));
        expect(unverifiedSourceIssues(terms)).toHaveLength(expectedBlocked.length);
      }),
    );
  });
});
