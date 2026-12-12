import { describe, expect, it } from "vitest";
import { APPLICATION_AUTO_CLOSE_DAYS, LISTING_EXTENSION_DAYS, TICK_BUDGET_MS, YOUTUBE_LIVE_CHECK_MAX_MS } from "@/config/constants";
import { FakeDealRepository } from "@/server/deals/fake-repository.test-utils";
import { FakeDeliverableRepository } from "@/server/deliverables/fake-repository.test-utils";
import type { TickRepository } from "@/server/tick/repository";
import type { MeasuringStart } from "@/server/measuring/run";
import type { StatementRun } from "@/server/statements/run";
import { createTickService } from "@/server/tick/service";
import type { LiveCheckDeps } from "@/server/youtube/live-check";
import type { DuePost, LiveCheckRecord } from "@/server/youtube/repository";

const NOW = new Date("2026-12-05T12:00:00.000Z");
const DAY = 86_400_000;

function build(
  overrides: Partial<TickRepository> = {},
  elapsed: () => number = () => 0,
  deliverables: FakeDeliverableRepository = new FakeDeliverableRepository(),
  applicationsEnabled?: () => boolean,
  passes?: { reconcile: () => Promise<{ released: number; failed: number; ended: number }> },
  liveCheck?: LiveCheckDeps,
  budgetMs = 1000,
  statements?: StatementRun,
  measuring?: MeasuringStart,
) {
  const calls: string[] = [];
  const seen: Record<string, unknown> = {};
  const repo: TickRepository = {
    async autoCloseApplications(change) {
      calls.push("application_auto_close");
      seen.autoClose = change;
      return ["a1", "a2"];
    },
    async expireOffers(change) {
      calls.push("offer_expiry");
      seen.expire = change;
      return ["o1"];
    },
    async extendOffers(change) {
      calls.push("offer_extension");
      seen.extend = change;
      return [];
    },
    ...overrides,
  };
  const deals = new FakeDealRepository();
  const original = deals.expireUnconfirmed.bind(deals);
  deals.expireUnconfirmed = async (change) => {
    calls.push("terms_expiry");
    seen.terms = change;
    return original(change);
  };
  const service = createTickService({
    repo,
    deals,
    deliverables,
    passes,
    statements,
    measuring,
    clock: { now: () => NOW, elapsedMs: elapsed },
    newRequestId: () => "tick-req",
    applicationsEnabled,
    liveCheck,
    budgetMs,
    batchSize: 50,
  });
  return { service, calls, seen };
}

describe("tick service", () => {
  it("T1: while APPLICATIONS_ENABLED is off the step runs, closes nothing and reports 0", async () => {
    const { service, calls } = build({}, () => 0, new FakeDeliverableRepository(), () => false);
    const report = await service.run();
    expect(calls).not.toContain("application_auto_close");
    expect(report.steps.find((step) => step.step === "application_auto_close")).toEqual({ step: "application_auto_close", status: "done", count: 0 });
  });

  it("T1: with the flag on, applications are auto-closed as before", async () => {
    const { service, calls } = build({}, () => 0, new FakeDeliverableRepository(), () => true);
    await service.run();
    expect(calls).toContain("application_auto_close");
  });

  it("runs the steps in order and reports each count", async () => {
    const { service, calls } = build();
    const report = await service.run();
    expect(calls).toEqual(["application_auto_close", "terms_expiry", "offer_extension", "offer_expiry"]);
    expect(report.steps).toEqual([
      { step: "application_auto_close", status: "done", count: 2 },
      { step: "deliverable_approve_on_silence", status: "done", count: 0 },
      { step: "deliverable_reject_on_silence", status: "done", count: 0 },
      { step: "youtube_live_check", status: "done", count: 0 },
      { step: "invite_expiry", status: "done", count: 0 },
      { step: "pass_reconcile", status: "done", count: 0 },
      { step: "extension_auto_grant", status: "done", count: 0 },
      { step: "start_measuring", status: "done", count: 0 },
      { step: "statement_run", status: "done", count: 0 },
      { step: "statement_review_deadline", status: "done", count: 0 },
      { step: "payment_reminder", status: "done", count: 0 },
      { step: "payment_overdue", status: "done", count: 0 },
      { step: "terms_expiry", status: "done", count: 0 },
      { step: "offer_extension", status: "done", count: 0 },
      { step: "offer_expiry", status: "done", count: 1 },
      { step: "acknowledgement_window", status: "done", count: 0 },
    ]);
    expect(report.complete).toBe(true);
    expect(report.started_at).toBe(NOW.toISOString());
  });

  it("takes every status name from the state machines", async () => {
    const { service, seen } = build();
    await service.run();
    expect(seen.autoClose).toMatchObject({ from: "submitted", to: "auto_closed", limit: 50, requestId: "tick-req" });
    expect(seen.terms).toMatchObject({ from: "awaiting_confirmation", to: "expired_unconfirmed" });
    expect(seen.extend).toMatchObject({ from: "live" });
    expect(seen.expire).toMatchObject({ from: ["live", "filled"], to: "expired" });
  });

  it("closes applications older than 7 days (C-05) and extends a listing by 30 days", async () => {
    const { service, seen } = build();
    await service.run();
    expect((seen.autoClose as { cutoff: Date }).cutoff.getTime()).toBe(NOW.getTime() - APPLICATION_AUTO_CLOSE_DAYS * DAY);
    expect((seen.extend as { extendMs: number }).extendMs).toBe(LISTING_EXTENSION_DAYS * DAY);
  });

  it("one failing step is reported by name and code only, and the others still run", async () => {
    const { service, calls } = build({
      async extendOffers() {
        throw Object.assign(new Error("password=hunter2 in row (a@b.c)"), { name: "DatabaseError", code: "57014" });
      },
    });
    const report = await service.run();
    expect(calls).toEqual(["application_auto_close", "terms_expiry", "offer_expiry"]);
    expect(report.steps.find((step) => step.step === "offer_extension")).toEqual({
      step: "offer_extension",
      status: "failed",
      error: { name: "DatabaseError", code: "57014" },
    });
    expect(report.steps.find((step) => step.step === "offer_expiry")?.status).toBe("done");
    expect(report.complete).toBe(false);
    expect(JSON.stringify(report)).not.toContain("hunter2");
  });

  it("auto-grants extension requests older than 48 hours, up to 3 days, on active deals only", async () => {
    const deliverables = new FakeDeliverableRepository();
    let seen: Parameters<typeof deliverables.autoGrantExtensions>[0] | undefined;
    const original = deliverables.autoGrantExtensions.bind(deliverables);
    deliverables.autoGrantExtensions = async (change) => {
      seen = change;
      return original(change);
    };
    const { service } = build({}, () => 0, deliverables);
    await service.run();
    expect(seen).toMatchObject({ from: "requested", to: "auto_granted", maxDays: 3, dealStatus: "active", limit: 50 });
    expect(seen?.cutoff).toEqual(new Date(NOW.getTime() - 48 * 3_600_000));
  });

  it("skips the steps that have not started when the budget is spent", async () => {
    let elapsed = 0;
    const { service, calls } = build(
      {
        async autoCloseApplications() {
          elapsed = 1000;
          return [];
        },
      },
      () => elapsed,
    );
    const report = await service.run();
    expect(calls).toEqual([]);
    expect(report.steps.map((step) => step.status)).toEqual(["done", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped"]);
    expect(report.complete).toBe(false);
  });

  it("is safe to run twice: a second run over an empty queue changes nothing", async () => {
    const { service } = build({
      async autoCloseApplications() {
        return [];
      },
      async expireOffers() {
        return [];
      },
    });
    await service.run();
    const second = await service.run();
    expect(second.steps.every((step) => step.status === "done" && step.count === 0)).toBe(true);
  });
});

describe("tick: pass_reconcile", () => {
  it("counts released holds, failed checkouts and ended passes together, and does nothing without the pass service", async () => {
    const base = build();
    expect((await base.service.run()).steps.find((s) => s.step === "pass_reconcile")).toEqual({ step: "pass_reconcile", status: "done", count: 0 });
    const withPasses = build({}, () => 0, undefined, undefined, { reconcile: async () => ({ released: 2, failed: 3, ended: 4 }) });
    expect((await withPasses.service.run()).steps.find((s) => s.step === "pass_reconcile")).toEqual({ step: "pass_reconcile", status: "done", count: 9 });
  });
});

describe("tick: start_measuring", () => {
  it("reports how many deals moved, runs before the statement run, and a failure is named by code only", async () => {
    const order: string[] = [];
    const measuring: MeasuringStart = {
      async run(input) {
        order.push(`measuring:${input.requestId}:${input.limit}`);
        return 3;
      },
    };
    const statements: StatementRun = {
      async run() {
        order.push("statements");
        return { lapsed: 0, routed: 0, issued: 0, blocked: 0 };
      },
    };
    const ok = build({}, () => 0, undefined, undefined, undefined, undefined, 1000, statements, measuring);
    const report = await ok.service.run();
    expect(report.steps.find((s) => s.step === "start_measuring")).toEqual({ step: "start_measuring", status: "done", count: 3 });
    expect(order.slice(0, 2)).toEqual(["measuring:tick-req:50", "statements"]);

    const failing: MeasuringStart = {
      async run() {
        throw Object.assign(new Error("row values"), { name: "DatabaseError", code: "40001" });
      },
    };
    const bad = build({}, () => 0, undefined, undefined, undefined, undefined, 1000, undefined, failing);
    const failed = await bad.service.run();
    expect(failed.steps.find((s) => s.step === "start_measuring")).toEqual({ step: "start_measuring", status: "failed", error: { name: "DatabaseError", code: "40001" } });
    expect(failed.steps.find((s) => s.step === "statement_run")?.status).toBe("done");
  });
});

describe("tick: statement run (T8, T9)", () => {
  it("runs measuring with the late-event grace and awaiting_founder_review from the deal machine, and counts what changed", async () => {
    const seen: { status: string; now: Date }[] = [];
    const statements: StatementRun = {
      async run(status, input) {
        seen.push({ status, now: input.now });
        return status === "measuring" ? { lapsed: 1, routed: 2, issued: 3, blocked: 9 } : { lapsed: 0, routed: 0, issued: 4, blocked: 0 };
      },
    };
    const { service } = build({}, () => 0, undefined, undefined, undefined, undefined, 1000, statements);
    const report = await service.run();
    expect(seen.map((call) => call.status)).toEqual(["measuring", "awaiting_founder_review"]);
    expect(report.steps.find((s) => s.step === "statement_run")).toEqual({ step: "statement_run", status: "done", count: 6 });
    expect(report.steps.find((s) => s.step === "statement_review_deadline")).toEqual({ step: "statement_review_deadline", status: "done", count: 4 });
  });

  it("a failing statement run is reported by name and code, and the other steps still run", async () => {
    const statements: StatementRun = {
      async run() {
        throw Object.assign(new Error("row values"), { name: "DatabaseError", code: "57014" });
      },
    };
    const { service } = build({}, () => 0, undefined, undefined, undefined, undefined, 1000, statements);
    const report = await service.run();
    expect(report.steps.find((s) => s.step === "statement_run")).toEqual({ step: "statement_run", status: "failed", error: { name: "DatabaseError", code: "57014" } });
    expect(report.steps.find((s) => s.step === "offer_expiry")?.status).toBe("done");
  });
});

describe("tick: payment reminder and overdue (T10)", () => {
  it("runs the reminder then the overdue stage against statement_issued and counts each", async () => {
    const seen: [string, string][] = [];
    const paymentReminders = { run: async (stage: "reminder" | "overdue", status: string) => (seen.push([stage, status]), stage === "reminder" ? 3 : 1) };
    const { service } = build();
    expect((await service.run()).steps.find((s) => s.step === "payment_reminder")).toEqual({ step: "payment_reminder", status: "done", count: 0 });
    const calls = createTickService({
      repo: { autoCloseApplications: async () => [], expireOffers: async () => [], extendOffers: async () => [] },
      deals: new FakeDealRepository(),
      deliverables: new FakeDeliverableRepository(),
      paymentReminders,
      clock: { now: () => NOW, elapsedMs: () => 0 },
      newRequestId: () => "r",
    });
    const report = await calls.run();
    expect(seen).toEqual([["reminder", "statement_issued"], ["overdue", "statement_issued"]]);
    expect(report.steps.find((s) => s.step === "payment_reminder")).toMatchObject({ status: "done", count: 3 });
    expect(report.steps.find((s) => s.step === "payment_overdue")).toMatchObject({ status: "done", count: 1 });
  });
});

describe("tick: youtube_live_check keeps to its share of the budget (B-1)", () => {
  const CALL_MS = 5000; // every call times out, the worst case the API client allows
  const VIDEO = "dQw4w9WgXcQ";

  // 200 due posts. A post is due until a record exists for it, as in the real query.
  function setup() {
    const posts: DuePost[] = Array.from({ length: 200 }, (_, i) => ({ postId: `p${i}`, deliverableId: `d${i}`, url: `https://youtu.be/${VIDEO}`, disclosureRequired: false }));
    const records: LiveCheckRecord[] = [];
    const clock = { elapsed: 0 };
    const calls: number[] = [];
    const liveCheck: LiveCheckDeps = {
      repo: {
        async listDue({ limit }) {
          const done = new Set(records.map((record) => record.postId));
          return posts.filter((post) => !done.has(post.postId)).slice(0, limit);
        },
        async record(record) {
          records.push(record);
        },
      },
      client: {
        async inspect() {
          clock.elapsed += CALL_MS;
          calls.push(clock.elapsed);
          return { kind: "error", reason: "network" };
        },
      },
      now: () => NOW,
    };
    return { liveCheck, records, clock, calls };
  }

  it("stops when its share is spent, so the steps after it still run", async () => {
    const { liveCheck, records, clock, calls } = setup();
    const { service } = build({}, () => clock.elapsed, undefined, undefined, undefined, liveCheck, TICK_BUDGET_MS);
    const report = await service.run();
    const live = report.steps.find((step) => step.step === "youtube_live_check");
    expect(calls).toHaveLength(YOUTUBE_LIVE_CHECK_MAX_MS / CALL_MS);
    expect(live).toEqual({ step: "youtube_live_check", status: "done", count: YOUTUBE_LIVE_CHECK_MAX_MS / CALL_MS });
    expect(records).toHaveLength(YOUTUBE_LIVE_CHECK_MAX_MS / CALL_MS);
    // the step took 25 s of the 55 s, so invite expiry, terms expiry and offer maintenance were not skipped
    expect(report.steps.filter((step) => step.status === "skipped")).toEqual([]);
    expect(report.complete).toBe(true);
  });

  it("carries the rest to the next tick: nothing is lost and nothing is checked twice", async () => {
    const { liveCheck, records, clock } = setup();
    const per = YOUTUBE_LIVE_CHECK_MAX_MS / CALL_MS;
    for (let tick = 0; tick < 3; tick += 1) {
      clock.elapsed = 0; // a new tick starts a new clock
      const { service } = build({}, () => clock.elapsed, undefined, undefined, undefined, liveCheck, TICK_BUDGET_MS);
      await service.run();
    }
    expect(records.map((record) => record.postId)).toEqual(Array.from({ length: per * 3 }, (_, i) => `p${i}`));
  });

  it("stops at the whole tick budget even when it started late", async () => {
    const { liveCheck, clock, calls } = setup();
    clock.elapsed = TICK_BUDGET_MS - CALL_MS; // one call fits, the next would pass the budget
    const { service } = build({}, () => clock.elapsed, undefined, undefined, undefined, liveCheck, TICK_BUDGET_MS);
    const report = await service.run();
    expect(calls).toHaveLength(1);
    expect(report.steps.find((step) => step.step === "youtube_live_check")).toMatchObject({ status: "done", count: 1 });
  });
});
