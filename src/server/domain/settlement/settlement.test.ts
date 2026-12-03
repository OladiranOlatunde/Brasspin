import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeBreakdown,
  computeSettlement,
  escalatorProgress,
  validateMetrics,
  type Metrics,
  type Terms,
} from "@/server/domain/settlement";
import { canonical } from "@/server/domain/settlement/canonical";

// The PRD worked examples and the 1,000-case properties live in tests/settlement (QA's independent
// spec, which finds this engine by content). These cover what that spec does not: the metrics
// guard, simulator parity, canonical JSON, exactness, and R10 reaching the engine.

const terms = (): Terms => ({
  currency: "USD",
  deliverablesTotal: 2,
  baseCents: 20_000,
  totalCapCents: 60_000,
  bonus: {
    capCents: 29_000,
    views: {
      mode: "best_deliverable_only",
      minViewsGate: 100,
      tiers: [
        { thresholdViews: 1_000, amountCents: 5_000 },
        { thresholdViews: 5_000, amountCents: 12_000 },
      ],
    },
    conversions: { event: "signup", perConversionCents: 200, maxPaidConversions: 10 },
    customers: { tiers: [{ threshold: 3, amountCents: 8_000 }] },
    revenue: { tiers: [{ threshold: 50_000, amountCents: 9_000 }] },
  },
});

const metrics = (change: Partial<Metrics> = {}): Metrics => ({
  deliverables: [
    { deliverableId: "d1", approved: true, posts: [{ platform: "youtube", views: 6_000, verification: "verified" }] },
    { deliverableId: "d2", approved: true, posts: [{ platform: "tiktok", views: 1_500, verification: "creator_reported" }] },
  ],
  conversions: { verified: 4, creatorReported: 20 },
  paidCustomers: 3,
  netRevenueCents: 60_000,
  ...change,
});

const NO_REPORTED = { acceptCreatorReported: false };
const ACCEPT_REPORTED = { acceptCreatorReported: true };

describe("computeSettlement", () => {
  it("adds the lines, then the bonus cap, then the total cap", () => {
    const result = computeSettlement(terms(), metrics(), NO_REPORTED);
    expect(result.lines.map((line) => [line.code, line.cents])).toEqual([
      ["BASE", 20_000],
      ["VIEW_BONUS", 12_000],
      ["CONVERSION_BONUS", 800],
      ["CUSTOMER_BONUS", 8_000],
      ["REVENUE_BONUS", 9_000],
      ["BONUS_CAP_ADJUSTMENT", -800],
    ]);
    expect(result.bonusCents).toBe(29_000);
    expect(result.totalCents).toBe(49_000);
    expect(result.excludedCreatorReportedWouldAddCents).toBe(0);
  });

  it("is the same function with or without the hash: the browser simulator and the statement agree", () => {
    for (const decision of [NO_REPORTED, ACCEPT_REPORTED]) {
      const { inputsHash, ...statement } = computeSettlement(terms(), metrics(), decision);
      expect(inputsHash).toMatch(/^[0-9a-f]{64}$/);
      expect(computeBreakdown(terms(), metrics(), decision)).toEqual(statement);
    }
  });

  it("never reads creator-reported data on the customer and revenue ladders (IR-21)", () => {
    const quiet = metrics({ conversions: { verified: 0, creatorReported: 0 } });
    const loud = metrics({ conversions: { verified: 0, creatorReported: 1_000_000 } });
    const line = (result: ReturnType<typeof computeSettlement>, code: string) =>
      result.lines.find((candidate) => candidate.code === code)?.cents;
    for (const code of ["CUSTOMER_BONUS", "REVENUE_BONUS"]) {
      expect(line(computeSettlement(terms(), loud, ACCEPT_REPORTED), code)).toBe(line(computeSettlement(terms(), quiet, ACCEPT_REPORTED), code));
    }
    const noCommercial = metrics({ paidCustomers: 0, netRevenueCents: 0, conversions: { verified: 0, creatorReported: 1_000_000 } });
    const result = computeSettlement(terms(), noCommercial, ACCEPT_REPORTED);
    expect(result.lines.find((l) => l.code === "CUSTOMER_BONUS")?.cents).toBe(0);
    expect(result.lines.find((l) => l.code === "REVENUE_BONUS")?.cents).toBe(0);
  });

  it("does not change its inputs", () => {
    const t = structuredClone(terms());
    const m = structuredClone(metrics());
    computeSettlement(t, m, ACCEPT_REPORTED);
    expect(t).toEqual(terms());
    expect(m).toEqual(metrics());
  });

  it("returns the same statement on a second run (duplicate execution)", () => {
    expect(computeSettlement(terms(), metrics(), NO_REPORTED)).toEqual(computeSettlement(terms(), metrics(), NO_REPORTED));
  });

  it("refuses to prorate a base whose product is too large to be exact, instead of rounding wrongly", () => {
    const huge: Terms = {
      currency: "USD",
      deliverablesTotal: 3,
      baseCents: Number.MAX_SAFE_INTEGER,
      totalCapCents: Number.MAX_SAFE_INTEGER,
      bonus: { capCents: 0 },
    };
    const twoApproved: Metrics = {
      deliverables: [
        { deliverableId: "d1", approved: true, posts: [] },
        { deliverableId: "d2", approved: true, posts: [] },
        { deliverableId: "d3", approved: false, posts: [] },
      ],
      conversions: { verified: 0, creatorReported: 0 },
    };
    expect(() => computeSettlement(huge, twoApproved, NO_REPORTED)).toThrow("Settlement amount is out of range");
  });

  it("proration rounds down to whole cents", () => {
    const flat: Terms = { currency: "USD", deliverablesTotal: 3, baseCents: 1_000, totalCapCents: 1_000, bonus: { capCents: 0 } };
    const result = computeSettlement(flat, { deliverables: [{ deliverableId: "d1", approved: true, posts: [] }, { deliverableId: "d2", approved: false, posts: [] }, { deliverableId: "d3", approved: false, posts: [] }], conversions: { verified: 0, creatorReported: 0 } }, NO_REPORTED);
    expect(result.baseCents).toBe(333);
  });
});

describe("computeSettlement refuses terms that cannot be settled", () => {
  it("throws on terms that break ruling R10 (descending amounts)", () => {
    const bad = terms();
    (bad.bonus.views as { tiers: unknown[] }).tiers = [
      { thresholdViews: 100_000, amountCents: 20_000 },
      { thresholdViews: 250_000, amountCents: 10_000 },
    ];
    expect(() => computeSettlement(bad, metrics(), NO_REPORTED)).toThrow("views.tiers amounts must be non-decreasing");
    expect(() => computeBreakdown(bad, metrics(), NO_REPORTED)).toThrow("views.tiers amounts must be non-decreasing");
    expect(() => escalatorProgress(bad, metrics(), false)).toThrow("views.tiers amounts must be non-decreasing");
  });

  it("accepts a ladder with equal amounts", () => {
    const flatLadder = terms();
    (flatLadder.bonus.customers as { tiers: unknown[] }).tiers = [
      { threshold: 3, amountCents: 8_000 },
      { threshold: 6, amountCents: 8_000 },
    ];
    expect(() => computeSettlement(flatLadder, metrics(), NO_REPORTED)).not.toThrow();
  });
});

describe("metrics guard (PRD gap GAP-11: refuse rather than guess)", () => {
  const withViews = (views: number) =>
    metrics({ deliverables: [{ deliverableId: "d1", approved: true, posts: [{ platform: "youtube", views, verification: "verified" }] }] });

  it("accepts the ordinary metrics", () => {
    expect(validateMetrics(metrics())).toEqual([]);
    expect(validateMetrics({ deliverables: [], conversions: { verified: 0, creatorReported: 0 } })).toEqual([]);
  });

  it.each([
    ["negative views", withViews(-1), "views must be a non-negative integer"],
    ["fractional views", withViews(10.5), "views must be a non-negative integer"],
    ["NaN views", withViews(Number.NaN), "views must be a non-negative integer"],
    ["infinite views", withViews(Number.POSITIVE_INFINITY), "views must be a non-negative integer"],
    ["unsafe views", withViews(2 ** 53), "views must be a non-negative integer"],
    ["views as text", withViews("5" as unknown as number), "views must be a non-negative integer"],
    ["negative verified conversions", metrics({ conversions: { verified: -1, creatorReported: 0 } }), "conversions.verified"],
    ["fractional creator-reported conversions", metrics({ conversions: { verified: 0, creatorReported: 2.5 } }), "conversions.creatorReported"],
    ["negative customers", metrics({ paidCustomers: -1 }), "paidCustomers"],
    // float-ok: deliberately fractional input to prove the engine refuses it
    ["fractional revenue", metrics({ netRevenueCents: 99.5 }), "netRevenueCents"],
  ])("rejects %s", (_name, bad, fragment) => {
    expect(validateMetrics(bad).join(" ")).toContain(fragment);
    expect(() => computeSettlement(terms(), bad, NO_REPORTED)).toThrow("Invalid metrics");
    expect(() => computeBreakdown(terms(), bad, NO_REPORTED)).toThrow("Invalid metrics");
    expect(() => escalatorProgress(terms(), bad, false)).toThrow("Invalid metrics");
  });

  it("rejects a missing conversions block and a non-list of deliverables", () => {
    expect(validateMetrics({ deliverables: [] } as unknown as Metrics).length).toBeGreaterThan(0);
    expect(validateMetrics({ deliverables: "no", conversions: { verified: 0, creatorReported: 0 } } as unknown as Metrics)).toEqual([
      "metrics.deliverables must be a list",
    ]);
  });

  it("accepts a missing paidCustomers and netRevenueCents, which default to 0", () => {
    const bare = metrics();
    delete bare.paidCustomers;
    delete bare.netRevenueCents;
    expect(validateMetrics(bare)).toEqual([]);
  });
});

describe("canonical JSON for the inputs hash", () => {
  it("sorts keys at every level and has no whitespace", () => {
    expect(canonical({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[3,{"y":2,"z":1}]},"b":1}');
  });

  it("leaves out a key whose value is undefined, as JSON.stringify does", () => {
    expect(canonical({ a: 1, b: undefined })).toBe('{"a":1}');
    expect(canonical({ a: 1, b: undefined })).toBe(JSON.stringify({ a: 1 }));
  });

  it("does not let an absent optional field and an undefined one hash differently", () => {
    const withUndefined = metrics({ paidCustomers: undefined });
    const without = metrics();
    delete without.paidCustomers;
    expect(computeSettlement(terms(), withUndefined, NO_REPORTED).inputsHash).toBe(
      computeSettlement(terms(), without, NO_REPORTED).inputsHash,
    );
  });
});

describe("escalatorProgress", () => {
  it("reports the same reached amounts as the statement lines", () => {
    const input = metrics();
    const result = computeSettlement(terms(), input, NO_REPORTED);
    const byCode = new Map(result.lines.map((line) => [line.code, line.cents]));
    const progress = escalatorProgress(terms(), input, false);
    expect(progress.find((p) => p.ladder === "views")?.reachedAmountCents).toBe(byCode.get("VIEW_BONUS"));
    expect(progress.find((p) => p.ladder === "customers")?.reachedAmountCents).toBe(byCode.get("CUSTOMER_BONUS"));
    expect(progress.find((p) => p.ladder === "revenue")?.reachedAmountCents).toBe(byCode.get("REVENUE_BONUS"));
  });
});

// Domain code must stay pure and bundle for the browser (AGENTS.md 4.2, GAP-19): only index.ts,
// which adds the SHA-256, may touch node:crypto.
describe("the settlement math has no Node dependency", () => {
  const directory = join(__dirname);
  const files = readdirSync(directory).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && name !== "index.ts");

  it.each(files)("%s imports nothing from node: and does no I/O", (name) => {
    const text = readFileSync(join(directory, name), "utf8");
    expect(text).not.toMatch(/from\s+["']node:/);
    expect(text).not.toMatch(/\b(fetch|Date\.now|new Date|Math\.random|process\.env)\b/);
  });
});
