import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LATE_EVENT_GRACE_HOURS, STATEMENT_REVIEW_DAYS } from "@/config/constants";
import type { Metrics, Terms } from "@/server/domain/settlement/types";
import { planStatementRun, type StatementRunDeal, type StatementRunPlan } from "@/server/domain/settlement/statement-run";
import { hashTerms } from "@/server/domain/terms-hash";

// Property tests first (AGENTS.md 10.3): the statement-run decision over random valid terms and
// metrics. They prove the invariants of what the tick would write: the lines add to the total, the
// total is never negative and never above the cap, the same facts give the same plan, and a deal
// that has moved on is never planned again.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SETTLE_AFTER = new Date("2026-12-01T00:00:00.000Z");
const PAST_GRACE = new Date(SETTLE_AFTER.getTime() + LATE_EVENT_GRACE_HOURS * HOUR);

const termsArb: fc.Arbitrary<Terms> = fc
  .record({
    total: fc.integer({ min: 1, max: 5 }),
    base: fc.integer({ min: 0, max: 500_000 }),
    headroom: fc.integer({ min: 0, max: 500_000 }),
    bonusCap: fc.integer({ min: 0, max: 400_000 }),
    gate: fc.integer({ min: 0, max: 2_000 }),
    mode: fc.constantFrom("best_deliverable_only" as const, "per_deliverable" as const),
    tierAmounts: fc.array(fc.integer({ min: 0, max: 200_000 }), { minLength: 1, maxLength: 4 }),
    tierSteps: fc.array(fc.integer({ min: 1, max: 100_000 }), { minLength: 4, maxLength: 4 }),
    perConversion: fc.option(fc.integer({ min: 0, max: 5_000 }), { nil: undefined }),
    maxPaid: fc.integer({ min: 1, max: 100 }),
  })
  .map((r): Terms => {
    const amounts = [...r.tierAmounts].sort((a, b) => a - b);
    let threshold = 0;
    return {
      currency: "USD",
      deliverablesTotal: r.total,
      baseCents: r.base,
      totalCapCents: r.base + r.headroom,
      bonus: {
        capCents: r.bonusCap,
        views: {
          mode: r.mode,
          minViewsGate: r.gate,
          tiers: amounts.map((amountCents, i) => {
            threshold += r.tierSteps[i] ?? 1;
            return { thresholdViews: threshold, amountCents };
          }),
        },
        ...(r.perConversion === undefined
          ? {}
          : { conversions: { event: "signup" as const, perConversionCents: r.perConversion, maxPaidConversions: r.maxPaid } }),
      },
    };
  });

const metricsArb = (total: number): fc.Arbitrary<Metrics> =>
  fc.record({
    deliverables: fc.array(
      fc.record({
        approved: fc.boolean(),
        posts: fc.array(
          fc.record({
            platform: fc.constantFrom("youtube" as const, "tiktok" as const, "instagram" as const),
            views: fc.integer({ min: 0, max: 2_000_000 }),
            verification: fc.constantFrom("verified" as const, "creator_reported" as const),
          }),
          { maxLength: 3 },
        ),
      }),
      { minLength: 0, maxLength: total },
    ),
    conversions: fc.record({ verified: fc.nat(200), creatorReported: fc.nat(200) }),
  }).map((m) => ({ ...m, deliverables: m.deliverables.map((d, i) => ({ deliverableId: `d${i}`, ...d })) }));

const caseArb = termsArb.chain((terms) => metricsArb(terms.deliverablesTotal).map((metrics) => ({ terms, metrics })));

const dealOf = (terms: Terms, change: Partial<StatementRunDeal> = {}): StatementRunDeal => ({
  status: "measuring",
  termsSnapshot: terms,
  termsHash: hashTerms(terms),
  canonVersion: 1,
  settleAfter: SETTLE_AFTER,
  reviewDeadline: null,
  founderAcceptsReported: null,
  ...change,
});

const runs = { numRuns: 300, seed: 20_261_207 };

describe("planStatementRun invariants", () => {
  it("an issued statement: lines add to the total, never negative, never above the cap, base never gated", () => {
    fc.assert(
      fc.property(caseArb, ({ terms, metrics }) => {
        const plan = planStatementRun({ deal: dealOf(terms), metrics, now: PAST_GRACE });
        if (plan.kind !== "issue") return;
        const s = plan.settlement;
        expect(s.lines.reduce((sum, line) => sum + line.cents, 0)).toBe(s.totalCents);
        expect(s.baseCents + s.bonusCents).toBe(s.totalCents);
        expect(s.totalCents).toBeGreaterThanOrEqual(0);
        expect(s.totalCents).toBeLessThanOrEqual(terms.totalCapCents);
        expect(s.bonusCents).toBeLessThanOrEqual(terms.bonus.capCents);
        expect(s.totalCents).toBeGreaterThanOrEqual(s.baseCents);
        expect(Number.isSafeInteger(s.totalCents)).toBe(true);
        expect(s.excludedCreatorReportedWouldAddCents).toBe(0);
      }),
      runs,
    );
  });

  it("the generators reach every plan kind, so the properties above are not vacuous", () => {
    const seen = new Set<string>();
    for (const { terms, metrics } of fc.sample(caseArb, { numRuns: 400, seed: 20_261_207 })) {
      seen.add(planStatementRun({ deal: dealOf(terms), metrics, now: PAST_GRACE }).kind);
    }
    expect([...seen].sort()).toEqual(["issue", "lapse", "route_to_review"]);
  });

  it("is deterministic: the same facts give the same plan and the same inputs hash", () => {
    fc.assert(
      fc.property(caseArb, ({ terms, metrics }) => {
        const a = planStatementRun({ deal: dealOf(terms), metrics, now: PAST_GRACE });
        const b = planStatementRun({ deal: dealOf(terms), metrics: structuredClone(metrics), now: new Date(PAST_GRACE) });
        expect(b).toEqual(a);
      }),
      runs,
    );
  });

  it("routes to review exactly when creator-reported numbers would add money, and then issues nothing", () => {
    fc.assert(
      fc.property(caseArb, ({ terms, metrics }) => {
        const plan = planStatementRun({ deal: dealOf(terms), metrics, now: PAST_GRACE });
        if (plan.kind === "route_to_review") {
          expect(plan.wouldAddCents).toBeGreaterThan(0);
          expect(plan.reviewDeadlineMs).toBe(PAST_GRACE.getTime() + STATEMENT_REVIEW_DAYS * DAY);
        }
        if (plan.kind === "issue") expect(plan.step).toBe("settle");
        if (!metrics.deliverables.some((d) => d.approved)) expect(plan.kind).toBe("lapse");
      }),
      runs,
    );
  });

  it("silence at the review deadline excludes creator-reported numbers and never pays more than the founder would have", () => {
    fc.assert(
      fc.property(caseArb, ({ terms, metrics }) => {
        const review = dealOf(terms, { status: "awaiting_founder_review", reviewDeadline: PAST_GRACE });
        const plan = planStatementRun({ deal: review, metrics, now: PAST_GRACE });
        expect(plan.kind).toBe("issue");
        if (plan.kind !== "issue") return;
        expect(plan.step).toBe("review_deadline");
        expect(plan.decision).toEqual({ acceptCreatorReported: false });
        expect(plan.recordFounderDecision).toBe(true);
        const accepted = planStatementRun({ deal: { ...review, founderAcceptsReported: true }, metrics, now: PAST_GRACE });
        if (accepted.kind !== "issue") throw new Error("expected an issue plan");
        expect(accepted.settlement.totalCents).toBeGreaterThanOrEqual(plan.settlement.totalCents);
        expect(accepted.settlement.totalCents - plan.settlement.totalCents).toBe(plan.settlement.excludedCreatorReportedWouldAddCents);
      }),
      runs,
    );
  });

  it("is idempotent: a deal that has moved on is never planned again", () => {
    fc.assert(
      fc.property(caseArb, ({ terms, metrics }) => {
        const plan = planStatementRun({ deal: dealOf(terms), metrics, now: PAST_GRACE });
        if (plan.kind !== "issue" && plan.kind !== "lapse" && plan.kind !== "route_to_review") return;
        const after = planStatementRun({ deal: dealOf(terms, { status: plan.to }), metrics, now: PAST_GRACE });
        // A routed deal waits for its deadline; a statement_issued or lapsed deal has nothing left to run.
        expect(after.kind).toBe("not_due");
      }),
      runs,
    );
  });

  it("never settles before settle_after plus the 48-hour late-event grace", () => {
    fc.assert(
      fc.property(caseArb, fc.integer({ min: -3 * DAY, max: LATE_EVENT_GRACE_HOURS * HOUR - 1 }), ({ terms, metrics }, offset) => {
        const plan = planStatementRun({ deal: dealOf(terms), metrics, now: new Date(SETTLE_AFTER.getTime() + offset) });
        expect(plan.kind).toBe("not_due");
      }),
      runs,
    );
  });
});

const sampleTerms = (): Terms => ({
  currency: "USD",
  deliverablesTotal: 2,
  baseCents: 20_000,
  totalCapCents: 60_000,
  bonus: { capCents: 30_000, views: { mode: "per_deliverable", minViewsGate: 100, tiers: [{ thresholdViews: 1_000, amountCents: 5_000 }] } },
});

const sampleMetrics = (verification: "verified" | "creator_reported", approved = true): Metrics => ({
  deliverables: [
    { deliverableId: "d1", approved, posts: [{ platform: "youtube", views: 5_000, verification }] },
    { deliverableId: "d2", approved, posts: [{ platform: "tiktok", views: 50, verification: "verified" }] },
  ],
  conversions: { verified: 0, creatorReported: 0 },
});

const kindOf = (plan: StatementRunPlan) => plan.kind;

describe("planStatementRun rules", () => {
  it("lapses with no statement when no deliverable is approved", () => {
    const plan = planStatementRun({ deal: dealOf(sampleTerms()), metrics: sampleMetrics("verified", false), now: PAST_GRACE });
    expect(plan).toEqual({ kind: "lapse", from: "measuring", to: "lapsed" });
  });

  it("waits for the grace: 47h59m after settle_after is not due, exactly 48h is", () => {
    const deal = dealOf(sampleTerms());
    const just = new Date(SETTLE_AFTER.getTime() + 48 * HOUR - 60_000);
    expect(planStatementRun({ deal, metrics: sampleMetrics("verified"), now: just })).toEqual({ kind: "not_due", reason: "late_event_grace_open" });
    expect(planStatementRun({ deal, metrics: sampleMetrics("verified"), now: new Date(SETTLE_AFTER.getTime() - 1) })).toEqual({ kind: "not_due", reason: "before_settle_after" });
    expect(kindOf(planStatementRun({ deal, metrics: sampleMetrics("verified"), now: PAST_GRACE }))).toBe("issue");
  });

  it("issues directly when creator-reported numbers change nothing, and routes to review when they would", () => {
    const deal = dealOf(sampleTerms());
    expect(kindOf(planStatementRun({ deal, metrics: sampleMetrics("verified"), now: PAST_GRACE }))).toBe("issue");
    const routed = planStatementRun({ deal, metrics: sampleMetrics("creator_reported"), now: PAST_GRACE });
    expect(routed).toMatchObject({ kind: "route_to_review", from: "measuring", to: "awaiting_founder_review", wouldAddCents: 5_000 });
  });

  it("blocks on a terms hash mismatch (INV-13) at both T8 and T9", () => {
    const tampered = { ...sampleTerms(), baseCents: 99_999 };
    const t8 = planStatementRun({ deal: dealOf(sampleTerms(), { termsSnapshot: tampered }), metrics: sampleMetrics("verified"), now: PAST_GRACE });
    expect(t8).toMatchObject({ kind: "blocked", reason: "terms_hash_mismatch" });
    const t9 = planStatementRun({
      deal: dealOf(sampleTerms(), { status: "awaiting_founder_review", reviewDeadline: PAST_GRACE, termsSnapshot: tampered }),
      metrics: sampleMetrics("creator_reported"),
      now: PAST_GRACE,
    });
    expect(t9).toMatchObject({ kind: "blocked", reason: "terms_hash_mismatch" });
  });

  it("blocks, rather than throws, on metrics the engine refuses", () => {
    const bad = sampleMetrics("verified");
    bad.conversions = { verified: -1, creatorReported: 0 };
    expect(planStatementRun({ deal: dealOf(sampleTerms()), metrics: bad, now: PAST_GRACE })).toMatchObject({ kind: "blocked", reason: "invalid_metrics" });
  });

  it("waits for the 3-day review deadline, then issues with accept = false", () => {
    const deadline = new Date(PAST_GRACE.getTime() + 3 * DAY);
    const deal = dealOf(sampleTerms(), { status: "awaiting_founder_review", reviewDeadline: deadline });
    expect(planStatementRun({ deal, metrics: sampleMetrics("creator_reported"), now: new Date(deadline.getTime() - 1) })).toEqual({ kind: "not_due", reason: "review_window_open" });
    const plan = planStatementRun({ deal, metrics: sampleMetrics("creator_reported"), now: deadline });
    expect(plan).toMatchObject({ kind: "issue", step: "review_deadline", from: "awaiting_founder_review", to: "statement_issued", decision: { acceptCreatorReported: false } });
    if (plan.kind === "issue") expect(plan.settlement.totalCents).toBe(20_000);
  });

  it("ignores deals that are not in a run state", () => {
    for (const status of ["active", "statement_issued", "paid_marked", "lapsed", "completed"]) {
      expect(kindOf(planStatementRun({ deal: dealOf(sampleTerms(), { status }), metrics: sampleMetrics("verified"), now: PAST_GRACE }))).toBe("not_due");
    }
  });
});
