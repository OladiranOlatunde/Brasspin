import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  loadEngine,
  type Decision,
  type DeliverableMetrics,
  type Line,
  type Metrics,
  type PostMetric,
  type Platform,
  type SettlementEngine,
  type Terms,
  type Verification,
} from "./helpers/engine";

/**
 * Independent specification of the settlement engine, written from the PRD and not from any implementation.
 * Sources: PRD section 10.7.1 (rules 1 to 16), 10.7.2, 10.7.3 (worked examples A to K), 10.7.4, US-10, US-09 and
 * AGENTS.md section 11. Rule numbers below are the numbers in 10.7.1.
 *
 * The engine does not exist in the repository yet. While it is absent every case below is skipped and one todo says
 * so. Once a file under src/ exports computeSettlement, the cases run with no edit (see helpers/engine.ts).
 *
 * `it.todo` marks a place where the PRD is silent or contradicts itself. Each is labelled GAP-nn and listed in the PR
 * description. A todo is not a test of anything; it is a question for the founder.
 *
 * Amounts are integer cents. Names such as d1 and d2 follow the PRD examples.
 */

const loaded = await loadEngine();
const engineMissing = loaded === null;

function engine(): SettlementEngine {
  if (loaded === null) throw new Error("settlement engine not found under src/");
  return loaded.engine;
}

// ---------------------------------------------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------------------------------------------

function post(platform: Platform, views: number, verification: Verification = "verified"): PostMetric {
  return { platform, views, verification };
}

function deliverable(id: string, approved: boolean, ...posts: PostMetric[]): DeliverableMetrics {
  return { deliverableId: id, approved, posts };
}

function metrics(deliverables: DeliverableMetrics[], extra: Partial<Omit<Metrics, "deliverables">> = {}): Metrics {
  return { deliverables, conversions: { verified: 0, creatorReported: 0 }, ...extra };
}

const NO_REPORTED: Decision = { acceptCreatorReported: false };
const ACCEPT_REPORTED: Decision = { acceptCreatorReported: true };

const EXAMPLE_A_TIERS = [
  { thresholdViews: 100_000, amountCents: 10_000 },
  { thresholdViews: 250_000, amountCents: 25_000 },
  { thresholdViews: 500_000, amountCents: 50_000 },
];

/** PRD 10.7.3 example A terms: base $500 for 5, tiers $100/$250/$500 at 100k/250k/500k, gate 1,000, caps $500 and $1,000. */
function exampleATerms(mode: "best_deliverable_only" | "per_deliverable" = "best_deliverable_only"): Terms {
  return {
    currency: "USD",
    deliverablesTotal: 5,
    baseCents: 50_000,
    totalCapCents: 100_000,
    bonus: { capCents: 50_000, views: { mode, minViewsGate: 1000, tiers: EXAMPLE_A_TIERS } },
  };
}

function exampleAMetrics(): Metrics {
  return metrics([
    deliverable("d1", true, post("tiktok", 120_000), post("instagram", 90_000)),
    deliverable("d2", true, post("youtube", 480_000)),
    deliverable("d3", true, post("tiktok", 8_000)),
    deliverable("d4", true, post("tiktok", 500)),
    deliverable("d5", true, post("youtube", 1_200_000, "creator_reported")),
  ]);
}

/**
 * PRD 10.7.3 examples G to K: base $150 for 1, +$150 at 10 paid customers, +$400 at $1,000.00 net revenue, total cap $700.
 * The PRD does not state a bonus cap for these examples (GAP-03). 55,000 is the largest possible bonus, so it never
 * binds and the expected results do not depend on the choice.
 */
const ESCALATOR_BONUS_CAP_CENTS = 55_000;
function escalatorTerms(): Terms {
  return {
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: 15_000,
    totalCapCents: 70_000,
    bonus: {
      capCents: ESCALATOR_BONUS_CAP_CENTS,
      customers: { tiers: [{ threshold: 10, amountCents: 15_000 }] },
      revenue: { tiers: [{ threshold: 100_000, amountCents: 40_000 }] },
    },
  };
}

function oneApproved(extra: Partial<Omit<Metrics, "deliverables">> = {}): Metrics {
  return metrics([deliverable("d1", true)], extra);
}

/** Terms with a base, a cap pair and nothing else. */
function flatTerms(deliverablesTotal: number, baseCents: number, totalCapCents = baseCents, bonusCapCents = 0): Terms {
  return { currency: "USD", deliverablesTotal, baseCents, totalCapCents, bonus: { capCents: bonusCapCents } };
}

function approvedFirst(count: number, total: number): Metrics {
  return metrics(Array.from({ length: total }, (_unused, index) => deliverable(`d${index + 1}`, index < count)));
}

/** Non-zero lines only, as [code, cents]. Whether zero-value lines are shown is GAP-04. */
function nonZeroLines(lines: Line[]): Array<[string, number]> {
  return lines.filter((line) => line.cents !== 0).map((line) => [line.code, line.cents]);
}

function sumOfLines(lines: Line[]): number {
  return lines.reduce((sum, line) => sum + line.cents, 0);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Canonical JSON as PRD Appendix E defines it: keys sorted at every level, no whitespace. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, current: unknown) => {
    if (current && typeof current === "object" && !Array.isArray(current)) {
      return Object.fromEntries(Object.entries(current).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    }
    return current;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Worked examples A to K (PRD 10.7.3 and US-10)
// ---------------------------------------------------------------------------------------------------------------

interface WorkedCase {
  id: string;
  title: string;
  terms: Terms;
  metrics: Metrics;
  decision: Decision;
  baseCents: number;
  bonusCents: number;
  totalCents: number;
  wouldAddCents: number;
  lines: Array<[string, number]>;
  note?: string;
}

const workedCases: WorkedCase[] = [
  {
    id: "A",
    title: "best deliverable; creator-reported views not accepted",
    terms: exampleATerms(),
    metrics: exampleAMetrics(),
    decision: NO_REPORTED,
    baseCents: 50_000,
    bonusCents: 25_000,
    totalCents: 75_000,
    wouldAddCents: 25_000,
    lines: [
      ["BASE", 50_000],
      ["VIEW_BONUS", 25_000],
    ],
  },
  {
    id: "B",
    title: "same as A, founder accepts d5 (1.2M reaches the 500k tier)",
    terms: exampleATerms(),
    metrics: exampleAMetrics(),
    decision: ACCEPT_REPORTED,
    baseCents: 50_000,
    bonusCents: 50_000,
    totalCents: 100_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 50_000],
      ["VIEW_BONUS", 50_000],
    ],
  },
  {
    id: "C",
    title: "partial delivery: 3 of 5 approved",
    terms: exampleATerms(),
    metrics: metrics([
      deliverable("d1", true, post("tiktok", 120_000), post("instagram", 90_000)),
      deliverable("d2", true, post("youtube", 480_000)),
      deliverable("d3", true, post("tiktok", 8_000)),
      deliverable("d4", false),
      deliverable("d5", false),
    ]),
    decision: NO_REPORTED,
    baseCents: 30_000,
    bonusCents: 25_000,
    totalCents: 55_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 30_000],
      ["VIEW_BONUS", 25_000],
    ],
    note: "PRD gives views only for example A; C reuses them for d1 to d3.",
  },
  {
    id: "D",
    title: "conversion bonus capped: 52 signups, max 40 paid, bonus cap $150",
    terms: {
      currency: "USD",
      deliverablesTotal: 1,
      baseCents: 20_000,
      totalCapCents: 35_000,
      bonus: {
        capCents: 15_000,
        conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 40 },
      },
    },
    metrics: { deliverables: [deliverable("d1", true)], conversions: { verified: 52, creatorReported: 0 } },
    decision: NO_REPORTED,
    baseCents: 20_000,
    bonusCents: 15_000,
    totalCents: 35_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 20_000],
      ["CONVERSION_BONUS", 20_000],
      ["BONUS_CAP_ADJUSTMENT", -5_000],
    ],
  },
  {
    id: "E",
    title: "below the gate: 900 views; base is never gated",
    terms: { ...exampleATerms(), deliverablesTotal: 1 },
    metrics: metrics([deliverable("d1", true, post("youtube", 900))]),
    decision: NO_REPORTED,
    baseCents: 50_000,
    bonusCents: 0,
    totalCents: 50_000,
    wouldAddCents: 0,
    lines: [["BASE", 50_000]],
  },
  {
    id: "F",
    title: "per-deliverable mode with A's views",
    terms: exampleATerms("per_deliverable"),
    metrics: exampleAMetrics(),
    decision: NO_REPORTED,
    baseCents: 50_000,
    bonusCents: 35_000,
    totalCents: 85_000,
    wouldAddCents: 15_000,
    lines: [
      ["BASE", 50_000],
      ["VIEW_BONUS", 35_000],
    ],
    note: "PRD states bonus $350.00. The would-add figure is derived from rules 7, 9 and 10: accepting d5 gives raw bonus $850, capped to $500, total $1,000.",
  },
  {
    id: "G",
    title: "escalator: 12 verified customers, $1,200.00 net revenue",
    terms: escalatorTerms(),
    metrics: oneApproved({ paidCustomers: 12, netRevenueCents: 120_000 }),
    decision: NO_REPORTED,
    baseCents: 15_000,
    bonusCents: 55_000,
    totalCents: 70_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 15_000],
      ["CUSTOMER_BONUS", 15_000],
      ["REVENUE_BONUS", 40_000],
    ],
  },
  {
    id: "H",
    title: "just short: 9 customers, $999.99",
    terms: escalatorTerms(),
    metrics: oneApproved({ paidCustomers: 9, netRevenueCents: 99_999 }),
    decision: NO_REPORTED,
    baseCents: 15_000,
    bonusCents: 0,
    totalCents: 15_000,
    wouldAddCents: 0,
    lines: [["BASE", 15_000]],
  },
  {
    id: "I",
    title: "one ladder only: 10 customers, $999.99",
    terms: escalatorTerms(),
    metrics: oneApproved({ paidCustomers: 10, netRevenueCents: 99_999 }),
    decision: NO_REPORTED,
    baseCents: 15_000,
    bonusCents: 15_000,
    totalCents: 30_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 15_000],
      ["CUSTOMER_BONUS", 15_000],
    ],
  },
  {
    id: "J",
    title: "ladders add, tiers do not; bonus cap trims the sum",
    terms: {
      currency: "USD",
      deliverablesTotal: 1,
      baseCents: 10_000,
      totalCapCents: 100_000,
      bonus: {
        capCents: 40_000,
        customers: {
          tiers: [
            { threshold: 5, amountCents: 10_000 },
            { threshold: 10, amountCents: 20_000 },
          ],
        },
        revenue: { tiers: [{ threshold: 50_000, amountCents: 30_000 }] },
      },
    },
    metrics: oneApproved({ paidCustomers: 12, netRevenueCents: 60_000 }),
    decision: NO_REPORTED,
    baseCents: 10_000,
    bonusCents: 40_000,
    totalCents: 50_000,
    wouldAddCents: 0,
    lines: [
      ["BASE", 10_000],
      ["CUSTOMER_BONUS", 20_000],
      ["REVENUE_BONUS", 30_000],
      ["BONUS_CAP_ADJUSTMENT", -10_000],
    ],
  },
  {
    id: "K",
    title: "creator-reported customers never count (engine receives verified counts only)",
    terms: escalatorTerms(),
    metrics: oneApproved({ paidCustomers: 0, netRevenueCents: 0 }),
    decision: ACCEPT_REPORTED,
    baseCents: 15_000,
    bonusCents: 0,
    totalCents: 15_000,
    wouldAddCents: 0,
    lines: [["BASE", 15_000]],
  },
];

describe.skipIf(engineMissing)("PRD 10.7.3 worked examples A to K", () => {
  it.each(workedCases)("example $id: $title", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    expect(result.baseCents).toBe(c.baseCents);
    expect(result.bonusCents).toBe(c.bonusCents);
    expect(result.totalCents).toBe(c.totalCents);
    expect(result.excludedCreatorReportedWouldAddCents).toBe(c.wouldAddCents);
    expect(nonZeroLines(result.lines)).toEqual(c.lines);
    expect(sumOfLines(result.lines)).toBe(result.totalCents);
  });

  it.each(workedCases)("example $id: terms are valid", (c) => {
    expect(engine().validateTerms(c.terms)).toEqual([]);
  });

  it("US-10 scenario: with 9 customers and $999.99 the total is $150.00 (same as H)", () => {
    const result = engine().computeSettlement(escalatorTerms(), oneApproved({ paidCustomers: 9, netRevenueCents: 99_999 }), NO_REPORTED);
    expect(result.totalCents).toBe(15_000);
  });

  it("IR-21 and US-10: creator-reported commercial numbers passed as extra fields are ignored", () => {
    const withExtras = { ...oneApproved({ paidCustomers: 0, netRevenueCents: 0 }), creatorReportedCustomers: 20, creatorReportedRevenueCents: 500_000 };
    const result = engine().computeSettlement(escalatorTerms(), withExtras, ACCEPT_REPORTED);
    expect(result.totalCents).toBe(15_000);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Rules table: base, views, conversions, ladders, caps
// ---------------------------------------------------------------------------------------------------------------

describe.skipIf(engineMissing)("rule 2: base is prorated by approved count, rounded down", () => {
  const cases: Array<[string, number, number, number, number]> = [
    ["all approved pays the full base", 50_000, 5, 5, 50_000],
    ["3 of 5", 50_000, 5, 3, 30_000],
    ["1 of 5", 50_000, 5, 1, 10_000],
    ["rounds down: 1 of 3 of $100.00", 10_000, 3, 1, 3_333],
    ["rounds down: 2 of 3 of $100.00", 10_000, 3, 2, 6_666],
    ["rounds down: 2 of 3 of $100.01", 10_001, 3, 2, 6_667],
    ["rounds down: 2 of 3 of 100 cents", 100, 3, 2, 66],
    ["rounds down to zero: 2 of 3 of 1 cent", 1, 3, 2, 0],
    ["rounds down: 3 of 7 of 99,999 cents", 99_999, 7, 3, 42_856],
    ["largest deal: $10,000 over 30 deliverables, 29 approved", 1_000_000, 30, 29, 966_666],
  ];

  it.each(cases)("%s", (_name, baseCents, total, approved, expected) => {
    const result = engine().computeSettlement(flatTerms(total, baseCents), approvedFirst(approved, total), NO_REPORTED);
    expect(result.baseCents).toBe(expected);
    expect(result.totalCents).toBe(expected);
    expect(Number.isSafeInteger(result.totalCents)).toBe(true);
  });
});

describe.skipIf(engineMissing)("rules 3 and 4: views per deliverable, eligibility of creator-reported views", () => {
  const terms = { ...exampleATerms(), deliverablesTotal: 1 };
  const cases: Array<[string, PostMetric[], boolean, number, number]> = [
    ["no posts earns no view bonus", [], false, 0, 0],
    ["cross-posts never add: 60k + 60k stays below the 100k tier", [post("tiktok", 60_000), post("instagram", 60_000)], false, 0, 0],
    ["cross-posts take the highest post: 120k beats 90k", [post("tiktok", 120_000), post("instagram", 90_000)], false, 10_000, 0],
    [
      "creator-reported views excluded when not accepted",
      [post("youtube", 50_000), post("tiktok", 300_000, "creator_reported")],
      false,
      0,
      25_000,
    ],
    [
      "creator-reported views count when accepted",
      [post("youtube", 50_000), post("tiktok", 300_000, "creator_reported")],
      true,
      25_000,
      0,
    ],
    ["verified views always count", [post("youtube", 500_000)], false, 50_000, 0],
    ["only creator-reported, not accepted", [post("tiktok", 500_000, "creator_reported")], false, 0, 50_000],
    ["only creator-reported, accepted", [post("tiktok", 500_000, "creator_reported")], true, 50_000, 0],
  ];

  it.each(cases)("%s", (_name, posts, accept, expectedBonus, expectedWouldAdd) => {
    const result = engine().computeSettlement(terms, metrics([deliverable("d1", true, ...posts)]), {
      acceptCreatorReported: accept,
    });
    expect(result.bonusCents).toBe(expectedBonus);
    expect(result.excludedCreatorReportedWouldAddCents).toBe(expectedWouldAdd);
  });
});

describe.skipIf(engineMissing)("rules 5 and 6: gate and tier boundaries (inclusive) and non-cumulative tiers", () => {
  const gateAtFirstTier: Terms = {
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: 10_000,
    totalCapCents: 200_000,
    bonus: {
      capCents: 100_000,
      views: {
        mode: "best_deliverable_only",
        minViewsGate: 1000,
        tiers: [
          { thresholdViews: 1000, amountCents: 5_000 },
          { thresholdViews: 10_000, amountCents: 20_000 },
        ],
      },
    },
  };
  const boundaryCases: Array<[number, number]> = [
    [0, 0],
    [999, 0],
    [1000, 5_000],
    [9_999, 5_000],
    [10_000, 20_000],
    [10_001, 20_000],
    [5_000_000, 20_000],
  ];

  it.each(boundaryCases)("%i views earns %i cents of view bonus", (views, expected) => {
    const result = engine().computeSettlement(gateAtFirstTier, metrics([deliverable("d1", true, post("youtube", views))]), NO_REPORTED);
    expect(result.bonusCents).toBe(expected);
    expect(result.baseCents).toBe(10_000);
  });

  it("the gate is separate from the tiers: 4,999 views reaches tier 1 but is below a 5,000 gate", () => {
    const gated: Terms = {
      ...gateAtFirstTier,
      bonus: {
        capCents: 100_000,
        views: {
          mode: "best_deliverable_only",
          minViewsGate: 5000,
          tiers: [
            { thresholdViews: 1000, amountCents: 2_000 },
            { thresholdViews: 10_000, amountCents: 9_000 },
          ],
        },
      },
    };
    const at = (views: number) => engine().computeSettlement(gated, metrics([deliverable("d1", true, post("youtube", views))]), NO_REPORTED).bonusCents;
    expect(at(4_999)).toBe(0);
    expect(at(5_000)).toBe(2_000);
    expect(at(10_000)).toBe(9_000);
  });

  it("rule 6: tiers do not add (250k views pays $250, not $350)", () => {
    const terms = { ...exampleATerms(), deliverablesTotal: 1 };
    const result = engine().computeSettlement(terms, metrics([deliverable("d1", true, post("youtube", 250_000))]), NO_REPORTED);
    expect(result.bonusCents).toBe(25_000);
  });
});

describe.skipIf(engineMissing)("rule 7: modes", () => {
  const cases: Array<[string, number[], number, number]> = [
    ["spread across tiers", [120_000, 480_000, 600_000], 50_000, 85_000],
    ["all below the first tier", [8_000, 500, 90_000], 0, 0],
    ["three at the first tier", [100_000, 100_000, 100_000], 10_000, 30_000],
    ["one carries all", [0, 0, 250_000], 25_000, 25_000],
  ];

  it.each(cases)("%s", (_name, views, bestOnly, perDeliverable) => {
    const deliverables = views.map((count, index) => deliverable(`d${index + 1}`, true, post("youtube", count)));
    const build = (mode: "best_deliverable_only" | "per_deliverable"): Terms => ({
      ...exampleATerms(mode),
      deliverablesTotal: 3,
      baseCents: 30_000,
      totalCapCents: 200_000,
      bonus: { capCents: 100_000, views: { mode, minViewsGate: 1000, tiers: EXAMPLE_A_TIERS } },
    });
    expect(engine().computeSettlement(build("best_deliverable_only"), metrics(deliverables), NO_REPORTED).bonusCents).toBe(bestOnly);
    expect(engine().computeSettlement(build("per_deliverable"), metrics(deliverables), NO_REPORTED).bonusCents).toBe(perDeliverable);
  });
});

describe.skipIf(engineMissing)("rule 8: conversion bonus is min(countable, max) x per conversion", () => {
  const terms: Terms = {
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: 10_000,
    totalCapCents: 100_000,
    bonus: { capCents: 100_000, conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 40 } },
  };
  const cases: Array<[number, number, boolean, number, number]> = [
    [0, 0, false, 0, 0],
    [1, 0, false, 500, 0],
    [39, 0, false, 19_500, 0],
    [40, 0, false, 20_000, 0],
    [41, 0, false, 20_000, 0],
    [52, 0, false, 20_000, 0],
    [10, 30, false, 5_000, 15_000],
    [10, 30, true, 20_000, 0],
    [10, 5, true, 7_500, 0],
    [0, 100, true, 20_000, 0],
  ];

  it.each(cases)("verified %i, creator-reported %i, accepted %s pays %i and would add %i", (verified, reported, accept, bonus, wouldAdd) => {
    const result = engine().computeSettlement(
      terms,
      { deliverables: [deliverable("d1", true)], conversions: { verified, creatorReported: reported } },
      { acceptCreatorReported: accept },
    );
    expect(result.bonusCents).toBe(bonus);
    expect(result.excludedCreatorReportedWouldAddCents).toBe(wouldAdd);
  });
});

describe.skipIf(engineMissing)("rules 12 and 13: customer and revenue ladders (inclusive thresholds, non-cumulative)", () => {
  const customerCases: Array<[number, number]> = [
    [0, 0],
    [9, 0],
    [10, 15_000],
    [11, 15_000],
    [10_000, 15_000],
  ];
  it.each(customerCases)("%i paid customers pays %i", (customers, expected) => {
    const result = engine().computeSettlement(escalatorTerms(), oneApproved({ paidCustomers: customers }), NO_REPORTED);
    expect(result.bonusCents).toBe(expected);
  });

  const revenueCases: Array<[number, number]> = [
    [0, 0],
    [99_999, 0],
    [100_000, 40_000],
    [100_001, 40_000],
  ];
  it.each(revenueCases)("%i cents of net revenue pays %i", (revenue, expected) => {
    const result = engine().computeSettlement(escalatorTerms(), oneApproved({ netRevenueCents: revenue }), NO_REPORTED);
    expect(result.bonusCents).toBe(expected);
  });

  const twoTierCases: Array<[number, number]> = [
    [4, 0],
    [5, 10_000],
    [9, 10_000],
    [10, 20_000],
    [11, 20_000],
  ];
  it.each(twoTierCases)("two-tier customer ladder: %i customers pays %i (highest tier only)", (customers, expected) => {
    const terms: Terms = {
      currency: "USD",
      deliverablesTotal: 1,
      baseCents: 10_000,
      totalCapCents: 100_000,
      bonus: {
        capCents: 100_000,
        customers: {
          tiers: [
            { threshold: 5, amountCents: 10_000 },
            { threshold: 10, amountCents: 20_000 },
          ],
        },
      },
    };
    expect(engine().computeSettlement(terms, oneApproved({ paidCustomers: customers }), NO_REPORTED).bonusCents).toBe(expected);
  });

  it("missing paidCustomers and netRevenueCents default to zero", () => {
    const result = engine().computeSettlement(escalatorTerms(), oneApproved(), NO_REPORTED);
    expect(result.totalCents).toBe(15_000);
  });
});

describe.skipIf(engineMissing)("rules 9 and 14: bonus cap first, then total cap; each reduction is its own line", () => {
  const conversionTerms = (base: number, totalCap: number, bonusCap: number, perCents: number, max: number): Terms => ({
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: base,
    totalCapCents: totalCap,
    bonus: { capCents: bonusCap, conversions: { event: "signup", perConversionCents: perCents, maxPaidConversions: max } },
  });
  const conversions = (verified: number): Metrics => ({
    deliverables: [deliverable("d1", true)],
    conversions: { verified, creatorReported: 0 },
  });

  const cases: Array<[string, Terms, Metrics, number, number, Array<[string, number]>]> = [
    [
      "US-10: bonuses $200 with a $150 cap show a -$50 line",
      conversionTerms(10_000, 100_000, 15_000, 1_000, 20),
      conversions(20),
      25_000,
      15_000,
      [
        ["BASE", 10_000],
        ["CONVERSION_BONUS", 20_000],
        ["BONUS_CAP_ADJUSTMENT", -5_000],
      ],
    ],
    [
      "both caps bind: bonus cap line comes before the total cap line",
      conversionTerms(30_000, 40_000, 15_000, 1_000, 20),
      conversions(20),
      40_000,
      10_000,
      [
        ["BASE", 30_000],
        ["CONVERSION_BONUS", 20_000],
        ["BONUS_CAP_ADJUSTMENT", -5_000],
        ["TOTAL_CAP_ADJUSTMENT", -5_000],
      ],
    ],
    [
      "only the total cap binds",
      conversionTerms(30_000, 35_000, 20_000, 1_000, 20),
      conversions(10),
      35_000,
      5_000,
      [
        ["BASE", 30_000],
        ["CONVERSION_BONUS", 10_000],
        ["TOTAL_CAP_ADJUSTMENT", -5_000],
      ],
    ],
    [
      "bonus exactly at the cap adds no adjustment line",
      conversionTerms(10_000, 100_000, 20_000, 1_000, 20),
      conversions(20),
      30_000,
      20_000,
      [
        ["BASE", 10_000],
        ["CONVERSION_BONUS", 20_000],
      ],
    ],
    [
      "total exactly at the cap adds no adjustment line",
      conversionTerms(10_000, 30_000, 100_000, 1_000, 20),
      conversions(20),
      30_000,
      20_000,
      [
        ["BASE", 10_000],
        ["CONVERSION_BONUS", 20_000],
      ],
    ],
    [
      "a bonus cap of zero removes the whole bonus",
      conversionTerms(10_000, 100_000, 0, 1_000, 20),
      conversions(20),
      10_000,
      0,
      [
        ["BASE", 10_000],
        ["CONVERSION_BONUS", 20_000],
        ["BONUS_CAP_ADJUSTMENT", -20_000],
      ],
    ],
    [
      "total cap equal to base leaves no room for bonus",
      conversionTerms(10_000, 10_000, 100_000, 1_000, 20),
      conversions(5),
      10_000,
      0,
      [
        ["BASE", 10_000],
        ["CONVERSION_BONUS", 5_000],
        ["TOTAL_CAP_ADJUSTMENT", -5_000],
      ],
    ],
  ];

  it.each(cases)("%s", (_name, terms, input, total, bonus, lines) => {
    const result = engine().computeSettlement(terms, input, NO_REPORTED);
    expect(result.totalCents).toBe(total);
    expect(result.bonusCents).toBe(bonus);
    expect(nonZeroLines(result.lines)).toEqual(lines);
    expect(sumOfLines(result.lines)).toBe(result.totalCents);
  });
});

describe.skipIf(engineMissing)("rule 10: excluded creator-reported numbers", () => {
  it("accepting adds nothing to would-add", () => {
    const result = engine().computeSettlement(exampleATerms(), exampleAMetrics(), ACCEPT_REPORTED);
    expect(result.excludedCreatorReportedWouldAddCents).toBe(0);
  });

  it("would-add equals the difference between the accepted and excluded totals", () => {
    const excluded = engine().computeSettlement(exampleATerms("per_deliverable"), exampleAMetrics(), NO_REPORTED);
    const accepted = engine().computeSettlement(exampleATerms("per_deliverable"), exampleAMetrics(), ACCEPT_REPORTED);
    expect(excluded.excludedCreatorReportedWouldAddCents).toBe(accepted.totalCents - excluded.totalCents);
  });

  it("would-add is not paid: it never enters the lines or the total", () => {
    const result = engine().computeSettlement(exampleATerms(), exampleAMetrics(), NO_REPORTED);
    expect(result.totalCents).toBe(75_000);
    expect(sumOfLines(result.lines)).toBe(75_000);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Rule 11: inputs hash
// ---------------------------------------------------------------------------------------------------------------

describe.skipIf(engineMissing)("rule 11: inputs hash is SHA-256 of canonical JSON of terms, metrics and decision", () => {
  it("is 64 lower-case hex characters", () => {
    const result = engine().computeSettlement(exampleATerms(), exampleAMetrics(), NO_REPORTED);
    expect(result.inputsHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("equals an independent SHA-256 over sorted-key, whitespace-free JSON (INV-09)", () => {
    const terms = exampleATerms();
    const input = exampleAMetrics();
    const result = engine().computeSettlement(terms, input, NO_REPORTED);
    const expected = createHash("sha256").update(canonicalJson({ terms, metrics: input, decision: NO_REPORTED })).digest("hex");
    expect(result.inputsHash).toBe(expected);
  });

  it("does not depend on object key order", () => {
    const terms = exampleATerms();
    const reordered: Terms = {
      bonus: terms.bonus,
      totalCapCents: terms.totalCapCents,
      baseCents: terms.baseCents,
      deliverablesTotal: terms.deliverablesTotal,
      currency: terms.currency,
    };
    const a = engine().computeSettlement(terms, exampleAMetrics(), NO_REPORTED);
    const b = engine().computeSettlement(reordered, exampleAMetrics(), { acceptCreatorReported: false });
    expect(b.inputsHash).toBe(a.inputsHash);
  });

  it("changes when any of terms, metrics or decision changes", () => {
    const base = engine().computeSettlement(exampleATerms(), exampleAMetrics(), NO_REPORTED).inputsHash;
    const otherTerms = engine().computeSettlement({ ...exampleATerms(), baseCents: 50_001 }, exampleAMetrics(), NO_REPORTED).inputsHash;
    const changedMetrics = exampleAMetrics();
    const first = changedMetrics.deliverables[0];
    if (first) first.posts = [post("tiktok", 120_001)];
    const otherMetrics = engine().computeSettlement(exampleATerms(), changedMetrics, NO_REPORTED).inputsHash;
    const otherDecision = engine().computeSettlement(exampleATerms(), exampleAMetrics(), ACCEPT_REPORTED).inputsHash;
    expect(new Set([base, otherTerms, otherMetrics, otherDecision]).size).toBe(4);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Determinism, purity, duplicate execution
// ---------------------------------------------------------------------------------------------------------------

describe.skipIf(engineMissing)("determinism and purity (US-10 'Deterministic math', AGENTS.md section 11)", () => {
  it.each(workedCases)("example $id returns identical output twice and does not mutate its inputs", (c) => {
    const terms = deepFreeze(structuredClone(c.terms));
    const input = deepFreeze(structuredClone(c.metrics));
    const decision = deepFreeze(structuredClone(c.decision));
    const first = engine().computeSettlement(terms, input, decision);
    const second = engine().computeSettlement(terms, input, decision);
    expect(second).toEqual(first);
    expect(terms).toEqual(c.terms);
    expect(input).toEqual(c.metrics);
  });

  it("is independent of the order of deliverables and posts", () => {
    const forward = exampleAMetrics();
    const backward = {
      ...forward,
      deliverables: [...forward.deliverables].reverse().map((d) => ({ ...d, posts: [...d.posts].reverse() })),
    };
    const a = engine().computeSettlement(exampleATerms(), forward, NO_REPORTED);
    const b = engine().computeSettlement(exampleATerms(), backward, NO_REPORTED);
    expect(b.totalCents).toBe(a.totalCents);
    expect(b.bonusCents).toBe(a.bonusCents);
    expect(nonZeroLines(b.lines)).toEqual(nonZeroLines(a.lines));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Terms validation (US-10: invalid terms fail loudly, no statement is issued)
// ---------------------------------------------------------------------------------------------------------------

describe.skipIf(engineMissing)("validateTerms and invalid terms at settlement time", () => {
  function withTerms(change: (terms: Terms) => void): Terms {
    const terms = structuredClone(exampleATerms());
    change(terms);
    return terms;
  }
  function withEscalators(change: (terms: Terms) => void): Terms {
    const terms = structuredClone(escalatorTerms());
    change(terms);
    return terms;
  }

  const invalid: Array<[string, Terms]> = [
    ["currency other than USD (K5)", withTerms((t) => Object.assign(t, { currency: "EUR" }))],
    ["zero deliverables", withTerms((t) => (t.deliverablesTotal = 0))],
    ["fractional deliverable count", withTerms((t) => (t.deliverablesTotal = 2.5))],
    ["negative base", withTerms((t) => (t.baseCents = -1))],
    ["fractional base cents", withTerms((t) => (t.baseCents = 150.5))],
    ["NaN base", withTerms((t) => (t.baseCents = Number.NaN))],
    ["infinite base", withTerms((t) => (t.baseCents = Number.POSITIVE_INFINITY))],
    ["base beyond the safe integer range", withTerms((t) => (t.baseCents = 2 ** 53))],
    ["total cap below base", withTerms((t) => (t.totalCapCents = t.baseCents - 1))],
    ["negative bonus cap", withTerms((t) => (t.bonus.capCents = -1))],
    ["fractional bonus cap", withTerms((t) => (t.bonus.capCents = 1000.5))],
    [
      "empty view tiers",
      withTerms((t) => {
        if (t.bonus.views) t.bonus.views.tiers = [];
      }),
    ],
    [
      "equal view thresholds",
      withTerms((t) => {
        if (t.bonus.views) {
          t.bonus.views.tiers = [
            { thresholdViews: 100, amountCents: 1 },
            { thresholdViews: 100, amountCents: 2 },
          ];
        }
      }),
    ],
    [
      "descending view thresholds",
      withTerms((t) => {
        if (t.bonus.views) {
          t.bonus.views.tiers = [
            { thresholdViews: 200, amountCents: 1 },
            { thresholdViews: 100, amountCents: 2 },
          ];
        }
      }),
    ],
    [
      "descending view tier amounts (R10)",
      withTerms((t) => {
        if (t.bonus.views) t.bonus.views.tiers = [
          { thresholdViews: 100, amountCents: 200 },
          { thresholdViews: 200, amountCents: 100 },
        ];
      }),
    ],
    [
      "negative view gate",
      withTerms((t) => {
        if (t.bonus.views) t.bonus.views.minViewsGate = -5;
      }),
    ],
    [
      "fractional view tier amount",
      withTerms((t) => {
        if (t.bonus.views) t.bonus.views.tiers = [{ thresholdViews: 100, amountCents: 10.5 }];
      }),
    ],
    [
      "conversion maximum of zero",
      withTerms((t) => {
        t.bonus.conversions = { event: "signup", perConversionCents: 100, maxPaidConversions: 0 };
      }),
    ],
    [
      "fractional per-conversion cents",
      withTerms((t) => {
        t.bonus.conversions = { event: "signup", perConversionCents: 1.5, maxPaidConversions: 5 };
      }),
    ],
    [
      "customer tier threshold of zero",
      withEscalators((t) => {
        t.bonus.customers = { tiers: [{ threshold: 0, amountCents: 100 }] };
      }),
    ],
    [
      "empty customer tiers",
      withEscalators((t) => {
        t.bonus.customers = { tiers: [] };
      }),
    ],
    [
      "non-ascending revenue thresholds",
      withEscalators((t) => {
        t.bonus.revenue = {
          tiers: [
            { threshold: 5000, amountCents: 100 },
            { threshold: 5000, amountCents: 200 },
          ],
        };
      }),
    ],
    [
      "descending customer tier amounts (R10)",
      withEscalators((t) => {
        t.bonus.customers = { tiers: [
          { threshold: 1, amountCents: 200 },
          { threshold: 2, amountCents: 100 },
        ] };
      }),
    ],
    [
      "negative revenue tier amount",
      withEscalators((t) => {
        t.bonus.revenue = { tiers: [{ threshold: 5000, amountCents: -1 }] };
      }),
    ],
  ];

  it.each(invalid)("rejects: %s", (_name, terms) => {
    expect(engine().validateTerms(terms).length).toBeGreaterThan(0);
    expect(() => engine().computeSettlement(terms, exampleAMetrics(), NO_REPORTED)).toThrow();
  });

  it("accepts a total cap equal to the base", () => {
    expect(engine().validateTerms(flatTerms(1, 10_000, 10_000))).toEqual([]);
  });

  it("R19 rejects negative, fractional and NaN metric values before settlement", () => {
    const invalidMetrics: Array<[string, Metrics]> = [
      ["negative", metrics([deliverable("d1", true, post("youtube", -1))])],
      ["fractional", metrics([deliverable("d1", true, post("youtube", 1.5))])],
      ["NaN", metrics([deliverable("d1", true, post("youtube", Number.NaN))])],
    ];
    for (const [label, invalid] of invalidMetrics) {
      expect(() => engine().computeSettlement(exampleATerms(), invalid, NO_REPORTED), label).toThrow();
    }
  });

  // OQ-63 leaves Infinity and out-of-safe-range metric values undecided. Keep the desired
  // rejection visible as an expected failure until the founder resolves the question.
  it.fails("OQ-63: the settlement metric policy for Infinity and unsafe integers is undecided", () => {
    const invalidMetrics = [
      metrics([deliverable("d1", true, post("youtube", Number.POSITIVE_INFINITY))]),
      metrics([deliverable("d1", true, post("youtube", Number.MAX_SAFE_INTEGER + 1))]),
    ];
    for (const invalid of invalidMetrics) {
      expect(() => engine().computeSettlement(exampleATerms(), invalid, NO_REPORTED)).not.toThrow();
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Rule 16: escalatorProgress
// ---------------------------------------------------------------------------------------------------------------

describe.skipIf(engineMissing)("rule 16: escalatorProgress", () => {
  const ladderTerms: Terms = {
    currency: "USD",
    deliverablesTotal: 1,
    baseCents: 15_000,
    totalCapCents: 200_000,
    bonus: {
      capCents: 150_000,
      customers: {
        tiers: [
          { threshold: 5, amountCents: 10_000 },
          { threshold: 10, amountCents: 20_000 },
        ],
      },
    },
  };

  const cases: Array<[string, number, number, number, number | null, number | null, number | null]> = [
    ["before the first tier", 0, -1, 0, 5, 5, 10_000],
    ["one short of the first tier", 4, -1, 0, 5, 1, 10_000],
    ["exactly at the first tier", 5, 0, 10_000, 10, 5, 20_000],
    ["between tiers", 7, 0, 10_000, 10, 3, 20_000],
    ["exactly at the top tier", 10, 1, 20_000, null, null, null],
    ["beyond the top tier", 50, 1, 20_000, null, null, null],
  ];

  it.each(cases)("customers ladder %s", (_name, customers, index, reached, nextThreshold, remaining, nextAmount) => {
    const [progress] = engine().escalatorProgress(ladderTerms, oneApproved({ paidCustomers: customers }), false);
    expect(progress).toEqual({
      ladder: "customers",
      current: customers,
      reachedTierIndex: index,
      reachedAmountCents: reached,
      nextThreshold,
      remainingToNext: remaining,
      nextAmountCents: nextAmount,
    });
  });

  it("returns one entry per configured ladder and none for unconfigured ladders", () => {
    expect(engine().escalatorProgress(flatTerms(1, 10_000), oneApproved(), false)).toEqual([]);
    expect(engine().escalatorProgress(escalatorTerms(), oneApproved(), false).map((p) => p.ladder)).toEqual(["customers", "revenue"]);
  });

  it("INV-11: reached amounts equal the statement's ladder lines for the same inputs", () => {
    const input = oneApproved({ paidCustomers: 12, netRevenueCents: 120_000 });
    const progress = engine().escalatorProgress(escalatorTerms(), input, false);
    const settlement = engine().computeSettlement(escalatorTerms(), input, NO_REPORTED);
    const byCode = new Map(settlement.lines.map((line) => [line.code, line.cents]));
    expect(progress.find((p) => p.ladder === "customers")?.reachedAmountCents).toBe(byCode.get("CUSTOMER_BONUS") ?? 0);
    expect(progress.find((p) => p.ladder === "revenue")?.reachedAmountCents).toBe(byCode.get("REVENUE_BONUS") ?? 0);
  });

  it("views ladder follows the same eligibility as the statement", () => {
    const input = exampleAMetrics();
    const excluded = engine().escalatorProgress(exampleATerms(), input, false).find((p) => p.ladder === "views");
    const accepted = engine().escalatorProgress(exampleATerms(), input, true).find((p) => p.ladder === "views");
    expect(excluded?.reachedAmountCents).toBe(25_000);
    expect(accepted?.reachedAmountCents).toBe(50_000);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Properties (rule 15 and AGENTS.md section 11): seeded, deterministic, 1,000 cases
// ---------------------------------------------------------------------------------------------------------------

function seededRandom(seed: number): (limit: number) => number {
  let state = seed >>> 0;
  return (limit: number) => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
  };
}

interface GeneratedCase {
  terms: Terms;
  metrics: Metrics;
  decision: Decision;
}

function ascending(random: (limit: number) => number, count: number, start: number, step: number): number[] {
  const out: number[] = [];
  let current = start;
  for (let i = 0; i < count; i += 1) {
    current += 1 + random(step);
    out.push(current);
  }
  return out;
}

function nonDecreasing(random: (limit: number) => number, count: number, step: number): number[] {
  const out: number[] = [];
  let current = 0;
  for (let i = 0; i < count; i += 1) {
    current += random(step);
    out.push(current);
  }
  return out;
}

/** Valid terms only: ascending thresholds and non-decreasing amounts (see GAP-07 for why amounts matter). */
function generateCase(random: (limit: number) => number): GeneratedCase {
  const deliverablesTotal = 1 + random(6);
  const baseCents = random(200_000);
  const bonus: Terms["bonus"] = { capCents: random(150_000) };
  if (random(2) === 0) {
    const count = 1 + random(3);
    const thresholds = ascending(random, count, 0, 300_000);
    const amounts = nonDecreasing(random, count, 40_000);
    bonus.views = {
      mode: random(2) === 0 ? "best_deliverable_only" : "per_deliverable",
      minViewsGate: random(3000),
      tiers: thresholds.map((thresholdViews, index) => ({ thresholdViews, amountCents: amounts[index] ?? 0 })),
    };
  }
  if (random(2) === 0) {
    bonus.conversions = { event: "signup", perConversionCents: random(2000), maxPaidConversions: 1 + random(50) };
  }
  if (random(2) === 0) {
    const count = 1 + random(3);
    const thresholds = ascending(random, count, 0, 15);
    const amounts = nonDecreasing(random, count, 30_000);
    bonus.customers = { tiers: thresholds.map((threshold, index) => ({ threshold, amountCents: amounts[index] ?? 0 })) };
  }
  if (random(2) === 0) {
    const count = 1 + random(3);
    const thresholds = ascending(random, count, 0, 150_000);
    const amounts = nonDecreasing(random, count, 40_000);
    bonus.revenue = { tiers: thresholds.map((threshold, index) => ({ threshold, amountCents: amounts[index] ?? 0 })) };
  }
  const terms: Terms = { currency: "USD", deliverablesTotal, baseCents, totalCapCents: baseCents + random(250_000), bonus };

  const platforms: Platform[] = ["youtube", "tiktok", "instagram", "x", "other"];
  const deliverables = Array.from({ length: deliverablesTotal }, (_unused, index) =>
    deliverable(
      `d${index + 1}`,
      random(4) !== 0,
      ...Array.from({ length: random(4) }, () =>
        post(platforms[random(platforms.length)] ?? "other", random(1_000_000), random(3) === 0 ? "creator_reported" : "verified"),
      ),
    ),
  );
  return {
    terms,
    metrics: {
      deliverables,
      conversions: { verified: random(100), creatorReported: random(100) },
      paidCustomers: random(40),
      netRevenueCents: random(300_000),
    },
    decision: { acceptCreatorReported: random(2) === 0 },
  };
}

describe.skipIf(engineMissing)("properties over 1,000 seeded cases", () => {
  const SEED = 20_261_202;
  const cases = (() => {
    const random = seededRandom(SEED);
    return Array.from({ length: 1000 }, () => generateCase(random));
  })();

  function check(name: string, assertion: (c: GeneratedCase, index: number) => void): void {
    it(name, () => {
      cases.forEach((c, index) => {
        try {
          assertion(c, index);
        } catch (error) {
          throw new Error(`case ${index} (seed ${SEED}): ${error instanceof Error ? error.message : String(error)}`);
        }
      });
    });
  }

  check("generated terms are valid", (c) => {
    expect(engine().validateTerms(c.terms)).toEqual([]);
  });

  check("rule 1: every amount is a safe integer number of cents", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    for (const value of [result.baseCents, result.bonusCents, result.totalCents, result.excludedCreatorReportedWouldAddCents, ...result.lines.map((l) => l.cents)]) {
      expect(Number.isSafeInteger(value)).toBe(true);
    }
  });

  check("INV-02: lines sum to the total", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    expect(sumOfLines(result.lines)).toBe(result.totalCents);
  });

  check("INV-03: total never exceeds the total cap", (c) => {
    expect(engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents).toBeLessThanOrEqual(c.terms.totalCapCents);
  });

  check("total is at least the prorated base and bonus is the difference", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    expect(result.totalCents).toBeGreaterThanOrEqual(result.baseCents);
    expect(result.baseCents).toBeLessThanOrEqual(c.terms.baseCents);
    expect(result.bonusCents).toBe(result.totalCents - result.baseCents);
    expect(result.bonusCents).toBeGreaterThanOrEqual(0);
  });

  check("the bonus never exceeds the bonus cap", (c) => {
    expect(engine().computeSettlement(c.terms, c.metrics, c.decision).bonusCents).toBeLessThanOrEqual(c.terms.bonus.capCents);
  });

  check("rule 10: would-add is never negative, is zero when accepted, and equals the accepted-minus-excluded difference", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    expect(result.excludedCreatorReportedWouldAddCents).toBeGreaterThanOrEqual(0);
    if (c.decision.acceptCreatorReported) {
      expect(result.excludedCreatorReportedWouldAddCents).toBe(0);
    } else {
      const accepted = engine().computeSettlement(c.terms, c.metrics, ACCEPT_REPORTED);
      expect(result.excludedCreatorReportedWouldAddCents).toBe(accepted.totalCents - result.totalCents);
    }
  });

  check("rule 4: with creator-reported views removed, accepting changes nothing", (c) => {
    const verifiedOnly: Metrics = {
      ...c.metrics,
      conversions: { verified: c.metrics.conversions.verified, creatorReported: 0 },
      deliverables: c.metrics.deliverables.map((d) => ({ ...d, posts: d.posts.filter((p) => p.verification === "verified") })),
    };
    const excluded = engine().computeSettlement(c.terms, verifiedOnly, NO_REPORTED);
    const accepted = engine().computeSettlement(c.terms, verifiedOnly, ACCEPT_REPORTED);
    expect(accepted.totalCents).toBe(excluded.totalCents);
  });

  check("determinism and duplicate execution: the same inputs give the same output", (c) => {
    const first = engine().computeSettlement(c.terms, c.metrics, c.decision);
    const second = engine().computeSettlement(structuredClone(c.terms), structuredClone(c.metrics), { ...c.decision });
    expect(second).toEqual(first);
  });

  check("rule 15: more views never lowers the total", (c, index) => {
    const bump = 1 + ((index * 7919) % 400_000);
    const more: Metrics = {
      ...c.metrics,
      deliverables: c.metrics.deliverables.map((d) => ({ ...d, posts: d.posts.map((p) => ({ ...p, views: p.views + bump })) })),
    };
    const before = engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents;
    expect(engine().computeSettlement(c.terms, more, c.decision).totalCents).toBeGreaterThanOrEqual(before);
  });

  check("rule 15: more verified conversions never lowers the total", (c, index) => {
    const more: Metrics = { ...c.metrics, conversions: { ...c.metrics.conversions, verified: c.metrics.conversions.verified + 1 + (index % 60) } };
    const before = engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents;
    expect(engine().computeSettlement(c.terms, more, c.decision).totalCents).toBeGreaterThanOrEqual(before);
  });

  check("rule 15: more customers never lowers the total", (c, index) => {
    const more: Metrics = { ...c.metrics, paidCustomers: (c.metrics.paidCustomers ?? 0) + 1 + (index % 25) };
    const before = engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents;
    expect(engine().computeSettlement(c.terms, more, c.decision).totalCents).toBeGreaterThanOrEqual(before);
  });

  check("rule 15: more net revenue never lowers the total", (c, index) => {
    const more: Metrics = { ...c.metrics, netRevenueCents: (c.metrics.netRevenueCents ?? 0) + 1 + ((index * 104_729) % 200_000) };
    const before = engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents;
    expect(engine().computeSettlement(c.terms, more, c.decision).totalCents).toBeGreaterThanOrEqual(before);
  });

  check("approving one more deliverable never lowers the total", (c) => {
    const index = c.metrics.deliverables.findIndex((d) => !d.approved);
    if (index < 0) return;
    const more: Metrics = {
      ...c.metrics,
      deliverables: c.metrics.deliverables.map((d, position) => (position === index ? { ...d, approved: true } : d)),
    };
    const before = engine().computeSettlement(c.terms, c.metrics, c.decision).totalCents;
    expect(engine().computeSettlement(c.terms, more, c.decision).totalCents).toBeGreaterThanOrEqual(before);
  });

  check("INV-11: ladder progress matches the statement lines", (c) => {
    const result = engine().computeSettlement(c.terms, c.metrics, c.decision);
    const byCode = new Map(result.lines.map((line) => [line.code, line.cents]));
    const progress = engine().escalatorProgress(c.terms, c.metrics, c.decision.acceptCreatorReported);
    const customers = progress.find((p) => p.ladder === "customers");
    const revenue = progress.find((p) => p.ladder === "revenue");
    if (customers) expect(customers.reachedAmountCents).toBe(byCode.get("CUSTOMER_BONUS") ?? 0);
    if (revenue) expect(revenue.reachedAmountCents).toBe(byCode.get("REVENUE_BONUS") ?? 0);
    const views = progress.find((p) => p.ladder === "views");
    if (views && c.terms.bonus.views?.mode === "best_deliverable_only") {
      expect(views.reachedAmountCents).toBe(byCode.get("VIEW_BONUS") ?? 0);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Absent engine and gaps
// ---------------------------------------------------------------------------------------------------------------

describe.runIf(engineMissing)("settlement engine not found", () => {
  it.todo("no file under src/ exports computeSettlement yet: every case in this file is skipped until the backend lane lands it");
});

describe("PRD gaps: no assertion is possible until the founder decides (each is listed in the PR)", () => {
  it.todo("GAP-01 zero approved deliverables: 10.7.2 stops before the engine (deal lapses), but the engine's own output for k = 0 is unspecified (zero statement or error)");
  it.todo("GAP-02 more approved deliverables than deliverablesTotal: clamp, reject or flag? Rule 2 only covers approved <= total");
  it.todo("GAP-03 examples G to K give no bonus cap; the engine requires one. Tests assume 55,000, which never binds");
  it.todo("GAP-04 are zero-value lines (a configured ladder that earned nothing) shown or omitted on the statement? US-10 says 'itemised lines'; rule 9 only says each reduction is its own line");
  it.todo("GAP-05 do views of a deliverable that is not approved count toward the view bonus? Rule 2 gates base on approval; rules 3 to 7 do not mention approval (Appendix E ignores unapproved)");
  it.todo("GAP-06 which conversion event type feeds Metrics.conversions, and for event = 'purchase' is a purchase counted both as a conversion and as a paid customer (double pay)?");
  // GAP-07 is covered above under founder ruling R10 (ADR-011): tier amounts are non-decreasing.
  it.todo("GAP-08 which layer enforces C-16 MIN_BASE_CENTS (2500), C-17 MAX_TOTAL_CAP_CENTS and C-18 MAX_DELIVERABLES_PER_DEAL, and is baseCents = 0 valid (OQ-26)? data-model.md says validateTerms; Appendix E validateTerms does not");
  it.todo("GAP-09 deliverable_type = ugc_production must disable all ladders (D-34), but Terms carries no deliverable type: where is it enforced and what does the engine do if ladders arrive anyway?");
  it.todo("GAP-10 commercial ladders need a verified source (D-17, offers.commercial_source); Terms has no source field: is the check outside the engine?");
  // GAP-11's negative, fractional and NaN metric cases are covered above under R19 (ADR-020).
  it.todo("GAP-12 minViewsGate above the first tier threshold makes that tier unreachable: allowed, warned or rejected?");
  it.todo("GAP-13 escalatorProgress for views reports current = 0 when the best deliverable is below the gate and ignores unapproved deliverables (Appendix E); rule 16 says only 'current value'. Should the live meter show the real count?");
  it.todo("GAP-14a measurement window (10.7.4 rule 1): start inclusive, end exclusive, at start + measurement_days. No function is specified to apply it");
  it.todo("GAP-14b late events (10.7.4 rule 3): in-window events arriving up to 48 h (C-52) after the end still count. No function or owner");
  it.todo("GAP-14c out-of-window events (10.7.4 rule 4) are excluded with reason out_of_window. No function or owner");
  it.todo("GAP-14d duplicates (10.7.4 rule 7) count once by event_id per site, (link, click_token, event_type) and (site, user_ref, event_type). No function or owner");
  it.todo("GAP-14e settle_after has two definitions: last post + measurement window (schema comment) versus last window end + 48 h grace (C-52, 10.7.4) (OQ-47)");
  it.todo("GAP-15 INV-13: hash(terms_snapshot) must equal deals.terms_hash or settlement is blocked. The terms-hash algorithm and canonical form are not specified, nor which module blocks and alerts");
  it.todo("GAP-16 revised statement v2 (once, with a reason): is it a fresh computeSettlement run with corrected inputs, how is 'once' enforced, and how does v2 supersede v1 in an append-only table (OQ-39)?");
  it.todo("GAP-17 US-10 lists statement inputs (approved deliverables, views by source, conversions by source, customers and revenue by source) but Settlement returns only inputsHash. Who builds settlements.inputs, and is inputs_hash the same hash?");
  it.todo("GAP-18 'canonical JSON' is defined only by Appendix E code. An omitted optional field (paidCustomers absent) and an explicit 0 give different hashes though the engine treats them alike; are they the same input?");
  it.todo("GAP-19 simulator parity: the builder simulator must call the same function in the browser (7.5.3, AGENTS.md 4.3). Appendix E imports node:crypto for the hash, which does not bundle for the client (OQ-21)");
  it.todo("GAP-20 batch payout schedule 'Batch of N (prorated)' (F-38) is called engine behaviour, but 10.7.1 defines no batch or interim proration rule");
});
