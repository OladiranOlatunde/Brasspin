import { describe, expect, it } from "vitest";
import {
  describeTerms,
  hasCommercialLadder,
  hasConversionBonus,
  hasPerformanceLadder,
  termsSchema,
  validateOfferTerms,
  validateTerms,
  type Terms,
} from "@/server/domain/terms";

// PRD 10.6.3 example terms.
const base = (): Terms => ({
  currency: "USD",
  deliverablesTotal: 5,
  baseCents: 50000,
  totalCapCents: 100000,
  bonus: {
    capCents: 50000,
    views: {
      mode: "best_deliverable_only",
      minViewsGate: 1000,
      tiers: [
        { thresholdViews: 100000, amountCents: 10000 },
        { thresholdViews: 250000, amountCents: 25000 },
        { thresholdViews: 500000, amountCents: 50000 },
      ],
    },
  },
});

const flat = (): Terms => ({ ...base(), bonus: { capCents: 0 } });

describe("termsSchema: money is integer cents", () => {
  it("accepts the PRD example", () => {
    expect(termsSchema.safeParse(base()).success).toBe(true);
  });

  it.each([
    // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
    ["a float base", { baseCents: 2500.5 }],
    ["a negative base", { baseCents: -1 }],
    ["a base as text", { baseCents: "50000" }],
    ["a base beyond the safe integer range", { baseCents: Number.MAX_SAFE_INTEGER + 1 }],
    // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
    ["a float total cap", { totalCapCents: 100000.01 }],
    ["a non-USD currency", { currency: "EUR" }],
    ["zero deliverables", { deliverablesTotal: 0 }],
    ["a fractional deliverable count", { deliverablesTotal: 2.5 }],
  ])("rejects %s", (_name, change) => {
    expect(termsSchema.safeParse({ ...base(), ...change }).success).toBe(false);
  });

  it("rejects a float anywhere in the bonus block", () => {
    const withFloatTier = base();
    // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
    (withFloatTier.bonus.views?.tiers[0] as { amountCents: number }).amountCents = 99.5;
    expect(termsSchema.safeParse(withFloatTier).success).toBe(false);
    // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
    expect(termsSchema.safeParse({ ...base(), bonus: { capCents: 1.5 } }).success).toBe(false);
    expect(
      termsSchema.safeParse({
        ...base(),
        // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
        bonus: { capCents: 10, conversions: { event: "signup", perConversionCents: 0.5, maxPaidConversions: 3 } },
      }).success,
    ).toBe(false);
  });

  it("rejects a field it does not know, so nothing slips through unvalidated", () => {
    expect(termsSchema.safeParse({ ...base(), extraCents: 5 }).success).toBe(false);
    expect(termsSchema.safeParse({ ...base(), bonus: { capCents: 0, mysteryBonus: {} } }).success).toBe(false);
  });
});

describe("validateTerms (port of PRD Appendix E)", () => {
  it("finds nothing wrong with the PRD example", () => {
    expect(validateTerms(base())).toEqual([]);
  });

  it("requires the total cap to be at least the base", () => {
    expect(validateTerms({ ...base(), totalCapCents: 49999 })).toContain("totalCapCents must be an integer >= baseCents");
  });

  it("requires view tiers to be non-empty and strictly ascending", () => {
    const empty = base();
    (empty.bonus.views as { tiers: unknown[] }).tiers = [];
    expect(validateTerms(empty)).toContain("views.tiers must not be empty");

    const equal = base();
    (equal.bonus.views?.tiers[1] as { thresholdViews: number }).thresholdViews = 100000;
    expect(validateTerms(equal)).toContain("views.tiers thresholds must be strictly ascending");

    const descending = base();
    (descending.bonus.views?.tiers[2] as { thresholdViews: number }).thresholdViews = 1;
    expect(validateTerms(descending)).toContain("views.tiers thresholds must be strictly ascending");
  });

  it("requires customer and revenue ladders to have positive, ascending thresholds", () => {
    const zeroThreshold: Terms = { ...base(), bonus: { capCents: 100, customers: { tiers: [{ threshold: 0, amountCents: 5 }] } } };
    expect(validateTerms(zeroThreshold)).toContain(
      "customers.tiers[0] must use positive thresholds and non-negative integer amounts",
    );
    const notAscending: Terms = {
      ...base(),
      bonus: {
        capCents: 100,
        revenue: {
          tiers: [
            { threshold: 1000, amountCents: 5 },
            { threshold: 1000, amountCents: 9 },
          ],
        },
      },
    };
    expect(validateTerms(notAscending)).toContain("revenue.tiers thresholds must be strictly ascending");
    const emptyLadder: Terms = { ...base(), bonus: { capCents: 100, customers: { tiers: [] } } };
    expect(validateTerms(emptyLadder)).toContain("customers.tiers must not be empty");
  });

  it("requires at least one paid conversion on a conversion bonus", () => {
    const terms = {
      ...base(),
      bonus: { capCents: 100, conversions: { event: "signup", perConversionCents: 100, maxPaidConversions: 0 } },
    } as Terms;
    expect(validateTerms(terms)).toContain("conversions.maxPaidConversions must be an integer >= 1");
  });
});

// Founder ruling R10 (ADR-011): strictly increasing thresholds and non-decreasing amounts.
describe("validateTerms: ruling R10, tier amounts never fall", () => {
  const ladderTerms = (ladder: "views" | "customers" | "revenue", amounts: number[]): Terms => {
    const tiers = amounts.map((amountCents, i) => ({ threshold: (i + 1) * 10, amountCents }));
    if (ladder === "views") {
      return {
        ...base(),
        bonus: {
          capCents: 100000,
          views: {
            mode: "best_deliverable_only",
            minViewsGate: 0,
            tiers: tiers.map((tier) => ({ thresholdViews: tier.threshold, amountCents: tier.amountCents })),
          },
        },
      };
    }
    return { ...base(), bonus: { capCents: 100000, [ladder]: { tiers } } };
  };

  it.each(["views", "customers", "revenue"] as const)("rejects descending amounts on the %s ladder", (ladder) => {
    // 100,000 views paying $200 and 250,000 paying $100 is the ADR-011 example.
    expect(validateTerms(ladderTerms(ladder, [20000, 10000]))).toEqual([`${ladder}.tiers amounts must be non-decreasing`]);
  });

  it.each(["views", "customers", "revenue"] as const)("allows equal and rising amounts on the %s ladder", (ladder) => {
    expect(validateTerms(ladderTerms(ladder, [5000, 5000, 9000]))).toEqual([]);
    expect(validateTerms(ladderTerms(ladder, [0, 0]))).toEqual([]);
  });

  it("finds a drop anywhere in the ladder, not only at the start", () => {
    expect(validateTerms(ladderTerms("revenue", [100, 200, 300, 250]))).toEqual([
      "revenue.tiers amounts must be non-decreasing",
    ]);
  });

  it("reports a drop in amount and a bad threshold separately", () => {
    const terms = ladderTerms("customers", [300, 200]);
    (terms.bonus.customers?.tiers[1] as { threshold: number }).threshold = 10;
    expect(validateTerms(terms)).toEqual([
      "customers.tiers thresholds must be strictly ascending",
      "customers.tiers amounts must be non-decreasing",
    ]);
  });

  it("has no effect on the per-conversion bonus, which has no tiers", () => {
    const terms = {
      ...base(),
      bonus: { capCents: 100, conversions: { event: "signup", perConversionCents: 100, maxPaidConversions: 3 } },
    } as Terms;
    expect(validateTerms(terms)).toEqual([]);
  });

  it("is enforced where an offer is published and created, since both call validateOfferTerms", () => {
    const issues = validateOfferTerms({
      terms: ladderTerms("views", [20000, 10000]),
      deliverableType: "sponsored_distribution",
      commercialSource: null,
    });
    expect(issues.map((issue) => issue.message)).toContain("views.tiers amounts must be non-decreasing");
  });
});

describe("validateOfferTerms: the PRD rules on top of the reference validator", () => {
  const check = (terms: Terms, deliverableType = "sponsored_distribution", commercialSource: string | null = null) =>
    validateOfferTerms({ terms, deliverableType, commercialSource });

  it("passes the PRD example", () => {
    expect(check(base())).toEqual([]);
  });

  it("enforces the base-pay floor of $25.00 (C-16), the PRD's own example error", () => {
    const issues = check({ ...base(), baseCents: 2499 });
    expect(issues).toContainEqual({ field: "terms.baseCents", rule: "min", message: "Base pay must be at least $25.00." });
    expect(check({ ...flat(), baseCents: 2500, totalCapCents: 2500 })).toEqual([]);
  });

  it("enforces the $10,000 ceiling on the most a founder can owe (C-17)", () => {
    expect(check({ ...flat(), baseCents: 1_000_000, totalCapCents: 1_000_000 })).toEqual([]);
    const issues = check({ ...flat(), baseCents: 50000, totalCapCents: 1_000_001 });
    expect(issues.map((i) => i.rule)).toEqual(["max"]);
    expect(issues[0]?.message).toContain("$10,000.00");
  });

  it("enforces at most 30 deliverables per deal (C-18)", () => {
    expect(check({ ...flat(), deliverablesTotal: 30 })).toEqual([]);
    expect(check({ ...flat(), deliverablesTotal: 31 }).map((i) => i.field)).toEqual(["terms.deliverablesTotal"]);
  });

  it("disables performance ladders for UGC production (D-34), but allows a flat base", () => {
    expect(check(base(), "ugc_production").map((i) => i.rule)).toEqual(["ugc_no_ladders"]);
    expect(check(flat(), "ugc_production")).toEqual([]);
    expect(check(base(), "hybrid")).toEqual([]);
    expect(check(base(), "affiliate")).toEqual([]);
  });

  it("requires a verified source for a customer or revenue ladder (D-17)", () => {
    const commercial: Terms = {
      ...base(),
      bonus: { capCents: 50000, customers: { tiers: [{ threshold: 10, amountCents: 5000 }] } },
    };
    expect(check(commercial).map((i) => i.field)).toEqual(["commercial_source"]);
    expect(check(commercial, "sponsored_distribution", "stripe")).toEqual([]);
    expect(check(commercial, "sponsored_distribution", "server")).toEqual([]);
  });

  it("reports every problem at once, not just the first", () => {
    const issues = check({ ...base(), baseCents: 100, totalCapCents: 50, deliverablesTotal: 40 }, "ugc_production");
    expect(issues.map((i) => i.rule).sort()).toEqual(["invalid", "max", "min", "ugc_no_ladders"].sort());
  });
});

describe("ladder helpers", () => {
  it("tell performance, conversion and commercial ladders apart", () => {
    expect(hasPerformanceLadder(base())).toBe(true);
    expect(hasPerformanceLadder(flat())).toBe(false);
    expect(hasConversionBonus(base())).toBe(false);
    const withConversions: Terms = {
      ...base(),
      bonus: { capCents: 1, conversions: { event: "trial", perConversionCents: 1, maxPaidConversions: 1 } },
    };
    expect(hasConversionBonus(withConversions)).toBe(true);
    expect(hasCommercialLadder(withConversions)).toBe(false);
    expect(hasCommercialLadder({ ...base(), bonus: { capCents: 1, revenue: { tiers: [{ threshold: 1, amountCents: 1 }] } } })).toBe(true);
  });
});

describe("describeTerms", () => {
  it("states what the founder will pay and the most they can owe", () => {
    expect(describeTerms(base())).toBe(
      "You'll pay $500.00 for 5 deliverables. Up to $500.00 more in performance bonuses. The most you can pay is $1,000.00.",
    );
  });

  it("omits the bonus sentence when there are no performance ladders", () => {
    expect(describeTerms(flat())).toBe("You'll pay $500.00 for 5 deliverables. The most you can pay is $1,000.00.");
  });

  it("never promises more bonus than the total cap leaves room for", () => {
    const tight: Terms = { ...base(), baseCents: 90000, totalCapCents: 100000 };
    expect(describeTerms(tight)).toContain("Up to $100.00 more");
    const none: Terms = { ...base(), baseCents: 100000, totalCapCents: 100000 };
    expect(describeTerms(none)).toContain("Up to $0.00 more");
  });
});
