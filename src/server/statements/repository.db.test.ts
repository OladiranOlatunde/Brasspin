import { generateKeyPairSync, sign, verify } from "node:crypto";
import { createCorrectionService } from "./correction.drizzle";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { addCents } from "@/lib/money";
import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import type { Terms } from "@/server/domain/settlement/types";
import { hashTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleStatementRunRepository } from "@/server/statements/repository.drizzle";
import { createStatementRun } from "@/server/statements/run";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDrizzleDeliverableRepository } from "@/server/deliverables/repository.drizzle";
import { createDrizzleTickRepository } from "@/server/tick/repository.drizzle";
import { createTickService } from "@/server/tick/service";

// Real Postgres, as bp_app. The SQL of the statement run (T8, T9): which deals are due, which
// metrics are read, what each outcome writes (settlement, audit rows, notices, flags), that the
// writes are all-or-nothing, and that a second or overlapping run issues nothing twice.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const FOUNDER_EMAIL = "founder@example.com";
const CREATOR_EMAIL = "creator@example.com";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SETTLE_AFTER = new Date("2026-12-01T00:00:00.000Z");
const NOW = new Date(SETTLE_AFTER.getTime() + LATE_EVENT_GRACE_HOURS * HOUR);
const MEASUREMENT_DAYS = 14;
const POSTED_AT = new Date(SETTLE_AFTER.getTime() - MEASUREMENT_DAYS * DAY);
const WINDOW_END = SETTLE_AFTER;

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: FOUNDER_EMAIL },
    { id: CREATOR_USER, email: CREATOR_EMAIL },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

// Every test starts with no deal waiting for a run, so a deal left by an earlier test is never picked up.
beforeEach(async () => {
  await owner.client.query("update deals set status = 'cancelled' where status in ('measuring', 'awaiting_founder_review')");
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

const terms = (withConversions = false): Terms => ({
  currency: "USD",
  deliverablesTotal: 2,
  baseCents: 20_000,
  totalCapCents: 60_000,
  bonus: {
    capCents: 30_000,
    views: { mode: "per_deliverable", minViewsGate: 100, tiers: [{ thresholdViews: 1_000, amountCents: 5_000 }] },
    ...(withConversions ? { conversions: { event: "signup" as const, perConversionCents: 300, maxPaidConversions: 10 } } : {}),
  },
});

type Post = { views: number; verification?: "verified" | "creator_reported"; takenAt?: Date; extraSnapshots?: { views: number; takenAt: Date }[] };
type Seed = {
  status?: string;
  settleAfter?: Date | null;
  reviewDeadline?: Date | null;
  terms?: Terms;
  termsHash?: string;
  snapshot?: unknown;
  deliverables?: { status: string; posts: Post[] }[];
};

async function seedDeal(options: Seed = {}) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  const snapshot = options.snapshot ?? options.terms ?? terms();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", platforms: ["youtube", "tiktok"] }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, settle_after, review_deadline)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14, $10, $11)`,
    [
      dealId,
      offerId,
      applicationId,
      makeStartup().id,
      CREATOR,
      options.status ?? "measuring",
      JSON.stringify(snapshot),
      options.termsHash ?? hashTerms(options.terms ?? terms()),
      MEASUREMENT_DAYS,
      options.settleAfter === undefined ? SETTLE_AFTER : options.settleAfter,
      options.reviewDeadline ?? null,
    ],
  );
  const deliverableIds: string[] = [];
  const postIds: string[] = [];
  const specs = options.deliverables ?? [
    { status: "approved", posts: [{ views: 5_000 }] },
    { status: "approved", posts: [{ views: 50 }] },
  ];
  let seq = 0;
  for (const spec of specs) {
    const deliverableId = id();
    deliverableIds.push(deliverableId);
    await owner.client.query(
      "insert into deliverables (id, deal_id, seq, title, due_at, status, first_posted_at) values ($1, $2, $3, 'Video', $4, $5, $6)",
      [deliverableId, dealId, ++seq, POSTED_AT, spec.status, POSTED_AT],
    );
    let p = 0;
    for (const post of spec.posts) {
      const postId = id();
      postIds.push(postId);
      await owner.client.query(
        "insert into deliverable_posts (id, deliverable_id, platform, url, posted_at, disclosure_attested) values ($1, $2, $3, $4, $5, true)",
        [postId, deliverableId, p++ === 0 ? "youtube" : "tiktok", `https://example.com/${postId}`, POSTED_AT],
      );
      await owner.client.query(
        "insert into metric_snapshots (post_id, taken_at, views, source, verification) values ($1, $2, $3, 'api', $4)",
        [postId, post.takenAt ?? new Date(WINDOW_END.getTime() - HOUR), post.views, post.verification ?? "verified"],
      );
      for (const extra of post.extraSnapshots ?? []) {
        await owner.client.query("insert into metric_snapshots (post_id, taken_at, views, source, verification) values ($1, $2, $3, 'api', 'verified')", [postId, extra.takenAt, extra.views]);
      }
    }
  }
  return { dealId, offerId, deliverableIds, postIds };
}

const run = () => createStatementRun({ repo: createDrizzleStatementRunRepository(app.db), newSettlementId: () => crypto.randomUUID() });
const input = (now = NOW) => ({ now, limit: 50, requestId: "tick-req" });

const dealState = async (dealId: string) =>
  (await owner.client.query("select status, review_deadline, founder_decision_accept_reported from deals where id = $1", [dealId])).rows[0];
const settlementsOf = async (dealId: string) => (await owner.client.query("select * from settlements where deal_id = $1", [dealId])).rows;
const noticesOf = async (dealId: string) =>
  (await owner.client.query("select idempotency_key, to_email, template, payload from notifications_outbox where idempotency_key like $1 order by idempotency_key", [`%:deal:${dealId}:%`])).rows;
const auditsOf = async (dealId: string) =>
  (await owner.client.query("select action, entity_type, before, after from audit_log where entity_id = $1 or after ->> 'deal_id' = $2 order by id", [dealId, dealId])).rows.sort(
    // The statements of one CTE have no defined insert order, so rows sort by action for a stable read.
    (a, b) => String(a.action).localeCompare(String(b.action)) || String(a.after?.event).localeCompare(String(b.after?.event)),
  );

describe("statement run T8 (SQL as bp_app)", () => {
  it("issues version 1 with integer cents, lines that add up, two audit rows and notices to both parties", async () => {
    const { dealId } = await seedDeal();
    expect(await run().run("measuring", input())).toEqual({ lapsed: 0, routed: 0, issued: 1, blocked: 0 });
    expect((await dealState(dealId)).status).toBe("statement_issued");
    const [settlement] = await settlementsOf(dealId);
    expect(settlement).toMatchObject({ version: 1, canon_version: 1 });
    expect(Number(settlement.base_cents)).toBe(20_000);
    expect(Number(settlement.bonus_cents)).toBe(5_000);
    expect(Number(settlement.total_cents)).toBe(25_000);
    expect(Number(settlement.excluded_would_add_cents)).toBe(0);
    expect(settlement.terms_hash).toBe(hashTerms(terms()));
    expect(settlement.inputs_hash).toMatch(/^[0-9a-f]{64}$/);
    const lines = settlement.lines as { cents: number }[];
    expect(lines.reduce((sum, line) => addCents(sum, line.cents), 0)).toBe(25_000);
    expect((settlement.inputs as { decision: unknown }).decision).toEqual({ acceptCreatorReported: false });

    const notices = await noticesOf(dealId);
    expect(notices.map((row) => [row.idempotency_key, row.to_email, row.template])).toEqual([
      [`E-15:deal:${dealId}:v1:creator`, CREATOR_EMAIL, "E-15"],
      [`E-15:deal:${dealId}:v1:founder`, FOUNDER_EMAIL, "E-15"],
    ]);
    expect(notices[0].payload).toEqual({ deal_id: dealId, settlement_id: settlement.id, version: 1 });
    const audits = await auditsOf(dealId);
    expect(audits.map((row) => row.action)).toEqual(["deal.transition", "settlement.issue"]);
    expect(audits[0]).toMatchObject({ before: { status: "measuring" }, after: { status: "statement_issued", event: "issue_statement" } });
  });

  it("is idempotent: a second run, and two runs at once, issue and notify exactly once", async () => {
    const { dealId } = await seedDeal();
    const results = await Promise.all([run().run("measuring", input()), run().run("measuring", input())]);
    expect(results.reduce((sum, r) => sum + r.issued, 0)).toBe(1);
    expect(await run().run("measuring", input(new Date(NOW.getTime() + 300_000)))).toMatchObject({ issued: 0 });
    expect(await settlementsOf(dealId)).toHaveLength(1);
    expect(await noticesOf(dealId)).toHaveLength(2);
    expect((await auditsOf(dealId)).filter((row) => row.action === "settlement.issue")).toHaveLength(1);
  });

  it("waits for settle_after plus the 48-hour grace, and ignores deals with no settle_after", async () => {
    const early = await seedDeal();
    const never = await seedDeal({ settleAfter: null });
    const justBefore = new Date(NOW.getTime() - 60_000);
    expect(await run().run("measuring", input(justBefore))).toMatchObject({ issued: 0, lapsed: 0, routed: 0 });
    expect((await dealState(early.dealId)).status).toBe("measuring");
    expect(await run().run("measuring", input())).toMatchObject({ issued: 1 });
    expect((await dealState(early.dealId)).status).toBe("statement_issued");
    expect((await dealState(never.dealId)).status).toBe("measuring");
  });

  it("lapses with no statement, no notice, and an audit row when nothing was approved", async () => {
    const { dealId } = await seedDeal({ deliverables: [{ status: "rejected", posts: [{ views: 9_000 }] }, { status: "lapsed", posts: [] }] });
    expect(await run().run("measuring", input())).toMatchObject({ lapsed: 1, issued: 0 });
    expect((await dealState(dealId)).status).toBe("lapsed");
    expect(await settlementsOf(dealId)).toEqual([]);
    expect(await noticesOf(dealId)).toEqual([]);
    expect((await auditsOf(dealId)).map((row) => row.action)).toEqual(["deal.transition"]);
  });

  it("pays base prorated on approved deliverables only, and never counts an unapproved deliverable's views", async () => {
    const { dealId } = await seedDeal({ deliverables: [{ status: "approved", posts: [{ views: 5_000 }] }, { status: "rejected", posts: [{ views: 900_000 }] }] });
    await run().run("measuring", input());
    const [settlement] = await settlementsOf(dealId);
    expect(Number(settlement.base_cents)).toBe(10_000);
    expect(Number(settlement.total_cents)).toBe(15_000);
  });

  it("reads the latest snapshot inside window end plus grace, not a later one", async () => {
    const inGrace = new Date(WINDOW_END.getTime() + 24 * HOUR);
    const afterGrace = new Date(WINDOW_END.getTime() + 49 * HOUR);
    const { dealId } = await seedDeal({
      deliverables: [
        { status: "approved", posts: [{ views: 100, takenAt: new Date(WINDOW_END.getTime() - 2 * HOUR), extraSnapshots: [{ views: 5_000, takenAt: inGrace }, { views: 900_000, takenAt: afterGrace }] }] },
        { status: "approved", posts: [{ views: 50 }] },
      ],
    });
    await run().run("measuring", input());
    expect(Number((await settlementsOf(dealId))[0].bonus_cents)).toBe(5_000);
  });

  it("counts conversions only inside each approved window and the late-event grace, never excluded or over-late ones", async () => {
    const withConversions = terms(true);
    const { dealId, deliverableIds } = await seedDeal({ terms: withConversions, deliverables: [{ status: "approved", posts: [{ views: 5_000 }] }, { status: "approved", posts: [{ views: 50 }] }] });
    const link = id();
    await owner.client.query("insert into tracking_links (id, deliverable_id, code, destination_url) values ($1, $2, $3, 'https://example.com')", [link, deliverableIds[0], `code-${n}`]);
    const event = (suffix: string, occurredAt: Date, receivedAt: Date, excluded: string | null = null, evidence: string | null = null) =>
      owner.client.query(
        "insert into conversion_events (site_id, startup_id, link_id, event_id, event_type, occurred_at, received_at, source, excluded_reason, evidence_class) values ('site', $1, $2, $3, 'signup', $4, $5, 'server', $6, $7)",
        [makeStartup().id, link, `${dealId}-${suffix}`, occurredAt, receivedAt, excluded, evidence],
      );
    const inside = new Date(POSTED_AT.getTime() + DAY);
    await event("a", inside, inside);
    await event("b", inside, new Date(WINDOW_END.getTime() + 30 * HOUR)); // late but inside the grace
    await event("c", inside, new Date(WINDOW_END.getTime() + 50 * HOUR)); // arrived after the grace
    await event("d", new Date(WINDOW_END.getTime() + HOUR), inside); // occurred after the window (end exclusive)
    await event("e", new Date(POSTED_AT.getTime() - HOUR), inside); // before the window
    await event("f", inside, inside, "under_review"); // flagged, excluded
    await event("g", inside, inside, null, "creator_reported"); // creator-reported, not accepted
    // The creator-reported event would add money, so the deal goes to review; silence then issues without it.
    expect(await run().run("measuring", input())).toMatchObject({ routed: 1 });
    expect((await auditsOf(dealId))[0]).toMatchObject({ after: { excluded_would_add_cents: 300 } });
    expect(await run().run("awaiting_founder_review", input(new Date(NOW.getTime() + 3 * DAY)))).toMatchObject({ issued: 1 });
    const [settlement] = await settlementsOf(dealId);
    // 2 counted events x $3.00 = $6.00. Late-but-in-grace counts; after-grace, out-of-window, excluded and creator-reported do not.
    const conversionLine = (settlement.lines as { code: string; cents: number }[]).find((line) => line.code === "CONVERSION_BONUS");
    expect(conversionLine?.cents).toBe(600);
    expect(Number(settlement.excluded_would_add_cents)).toBe(300);
  });

  it("blocks a terms hash mismatch: no settlement, deal stays measuring, one open flag and one audit row across repeated ticks", async () => {
    const { dealId } = await seedDeal({ snapshot: { ...terms(), baseCents: 99_999 }, terms: terms() });
    expect(await run().run("measuring", input())).toMatchObject({ blocked: 1, issued: 0 });
    expect(await run().run("measuring", input())).toMatchObject({ blocked: 0, issued: 0 });
    expect((await dealState(dealId)).status).toBe("measuring");
    expect(await settlementsOf(dealId)).toEqual([]);
    expect(await noticesOf(dealId)).toEqual([]);
    const flags = await owner.client.query("select rule_code, severity, status, details from integrity_flags where entity_id = $1", [dealId]);
    expect(flags.rows).toHaveLength(1);
    expect(flags.rows[0]).toMatchObject({ rule_code: "INV-13", severity: "high", status: "open", details: { reason: "terms_hash_mismatch" } });
  });

  it("is all-or-nothing: a settlement that cannot be written moves nothing and sends nothing", async () => {
    const { dealId } = await seedDeal();
    await owner.client.query("insert into settlements (deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents) values ($1, 1, 'x', '{}'::jsonb, 'x', '[]'::jsonb, 0, 0, 0)", [dealId]);
    await expect(run().run("measuring", input())).rejects.toThrow();
    expect((await dealState(dealId)).status).toBe("measuring");
    expect(await noticesOf(dealId)).toEqual([]);
    expect((await auditsOf(dealId)).filter((row) => row.action === "deal.transition")).toEqual([]);
  });
});

describe("statement run: review path (T8 routes, T9 on silence)", () => {
  async function seedReported() {
    return seedDeal({ deliverables: [{ status: "approved", posts: [{ views: 5_000, verification: "creator_reported" }] }, { status: "approved", posts: [{ views: 50 }] }] });
  }

  it("routes to review with a 3-day deadline, an audit row and one E-14 to the founder only, and writes no settlement", async () => {
    const { dealId } = await seedReported();
    expect(await run().run("measuring", input())).toMatchObject({ routed: 1, issued: 0 });
    const state = await dealState(dealId);
    expect(state.status).toBe("awaiting_founder_review");
    expect(new Date(state.review_deadline).getTime()).toBe(NOW.getTime() + 3 * DAY);
    expect(await settlementsOf(dealId)).toEqual([]);
    expect((await noticesOf(dealId)).map((row) => [row.idempotency_key, row.to_email, row.template])).toEqual([[`E-14:deal:${dealId}:v1`, FOUNDER_EMAIL, "E-14"]]);
    expect((await auditsOf(dealId))[0]).toMatchObject({ action: "deal.transition", after: { status: "awaiting_founder_review", event: "route_to_review", excluded_would_add_cents: 5_000 } });
    await run().run("measuring", input());
    expect(await noticesOf(dealId)).toHaveLength(1);
  });

  it("on silence after 3 days issues with accept = false recorded, excluding creator-reported views and showing what they would add", async () => {
    const { dealId } = await seedReported();
    await run().run("measuring", input());
    const deadline = new Date(NOW.getTime() + 3 * DAY);
    expect(await run().run("awaiting_founder_review", input(new Date(deadline.getTime() - 1000)))).toMatchObject({ issued: 0 });
    expect(await run().run("awaiting_founder_review", input(deadline))).toMatchObject({ issued: 1 });
    expect(await dealState(dealId)).toMatchObject({ status: "statement_issued", founder_decision_accept_reported: false });
    const [settlement] = await settlementsOf(dealId);
    expect(Number(settlement.total_cents)).toBe(20_000);
    expect(Number(settlement.excluded_would_add_cents)).toBe(5_000);
    expect((settlement.inputs as { decision: unknown }).decision).toEqual({ acceptCreatorReported: false });
    expect((await noticesOf(dealId)).map((row) => row.idempotency_key)).toEqual([
      `E-14:deal:${dealId}:v1`,
      `E-15:deal:${dealId}:v1:creator`,
      `E-15:deal:${dealId}:v1:founder`,
    ]);
    expect((await auditsOf(dealId)).map((row) => row.action)).toEqual(["deal.transition", "deal.transition", "settlement.issue"]);
    expect(await run().run("awaiting_founder_review", input(new Date(deadline.getTime() + HOUR)))).toMatchObject({ issued: 0 });
    expect(await settlementsOf(dealId)).toHaveLength(1);
  });

  it("blocks a terms hash mismatch at T9: the deal stays in review and no statement is issued", async () => {
    const { dealId } = await seedDeal({ status: "awaiting_founder_review", reviewDeadline: NOW, snapshot: { ...terms(), totalCapCents: 1 }, terms: terms() });
    expect(await run().run("awaiting_founder_review", input())).toMatchObject({ blocked: 1, issued: 0 });
    expect((await dealState(dealId)).status).toBe("awaiting_founder_review");
    expect(await settlementsOf(dealId)).toEqual([]);
  });
});

describe("statement run through the tick", () => {
  it("the tick issues once, and running it again (a retry or an overlap) issues nothing more", async () => {
    const { dealId } = await seedDeal();
    const service = createTickService({
      repo: createDrizzleTickRepository(app.db),
      deals: createDrizzleDealRepository(app.db),
      deliverables: createDrizzleDeliverableRepository(app.db),
      statements: run(),
      clock: { now: () => NOW, elapsedMs: () => 0 },
      newRequestId: () => "tick-twice",
    });
    const [a, b] = await Promise.all([service.run(), service.run()]);
    const again = await service.run();
    const counted = (report: typeof a) => report.steps.find((step) => step.step === "statement_run");
    const issuedCounts = [counted(a), counted(b)].map((step) => (step?.status === "done" ? step.count : -1));
    expect(issuedCounts.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(counted(again)).toEqual({ step: "statement_run", status: "done", count: 0 });
    expect(await settlementsOf(dealId)).toHaveLength(1);
    expect(await noticesOf(dealId)).toHaveLength(2);
  });
});

describe("OQ-59 integrity correction as bp_app", () => {
  it("serializes corrections and creator answers without touching the payment or the single receipt", async () => {
    const { dealId, deliverableIds } = await seedDeal({ terms: terms(true) });
    await run().run("measuring", input());
    const [first] = await settlementsOf(dealId);
    await owner.client.query("update deals set status='completed' where id=$1", [dealId]);
    await owner.client.query("insert into payment_confirmations (settlement_id, kind, amount_cents) values ($1, 'founder_marked_paid', $2), ($1, 'creator_acknowledged', null)", [first.id, first.total_cents]);
    await owner.client.query("insert into receipts (deal_id, settlement_id, payload, content_hash) values ($1, $2, '{}', 'fixture')", [dealId, first.id]);
    const link = id();
    await owner.client.query("insert into tracking_links (id, deliverable_id, code, destination_url) values ($1, $2, $3, 'https://example.com')", [link, deliverableIds[0], link]);
    await owner.client.query(
      "insert into conversion_events (site_id, startup_id, link_id, event_id, event_type, occurred_at, received_at, source) values ('site', $1, $2, $3, 'signup', $4, $4, 'server')",
      [makeStartup().id, link, dealId, new Date(POSTED_AT.getTime() + DAY)],
    );
    await owner.client.query("insert into integrity_flags (rule_code, severity, entity_type, entity_id, status) values ('IR-10', 'high', 'deal', $1, 'cleared')", [dealId]);

    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const keys = {
      sign: (message: string) => sign(null, Buffer.from(message), privateKey).toString("base64url"),
      verify: (message: string, signature: string) => verify(null, Buffer.from(message), publicKey, Buffer.from(signature, "base64url")),
    };
    const service = createCorrectionService(app.db, keys);
    const issue = { dealId, previousId: first.id, requestId: id(), body: { reason: "Flag cleared" } };
    expect(await service.issue("user", issue)).toBe("forbidden");
    await owner.client.query("insert into integrity_flags (rule_code, severity, entity_type, entity_id, status) values ('IR-11', 'high', 'deal', $1, 'open')", [dealId]);
    expect(await service.issue("operator", issue)).toBe("conflict");
    await owner.client.query("update integrity_flags set status='cleared' where entity_id=$1", [dealId]);
    await expect(createCorrectionService(app.db, { ...keys, verify: () => false }).issue("operator", issue)).rejects.toThrow(/signature/);
    expect(await settlementsOf(dealId)).toHaveLength(1);
    expect(await service.issue("operator", issue)).toBe("issued");
    expect(await service.issue("operator", issue)).toBe("conflict");
    const versions = await settlementsOf(dealId);
    expect(versions).toHaveLength(2);
    const revised = versions.find((row) => row.version === 2);
    expect(revised).toMatchObject({ total_cents: addCents(first.total_cents, 300), revision_reason: "integrity_correction" });
    const answer = { dealId, settlementId: revised.id, requestId: id() };
    expect(await service.acknowledge(id(), answer)).toBe("not_found");
    expect(await service.acknowledge(USER_A, answer)).toBe("forbidden");
    expect(await service.acknowledge(CREATOR_USER, { ...answer, settlementId: first.id })).toBe("conflict");
    expect(await service.acknowledge(CREATOR_USER, answer)).toBe("acknowledged");
    expect(await service.acknowledge(CREATOR_USER, answer)).toBe("acknowledged");
    const audits = await auditsOf(dealId);
    const corrections = audits.filter((entry) => entry.action === "statement.integrity_correction");
    expect(corrections).toHaveLength(1);
    expect(corrections[0].after).toMatchObject({ reason: "Flag cleared", ruleCodes: ["IR-10", "IR-11"], settlementId: revised.id });
    expect(audits.filter((entry) => entry.action === "statement.correction_acknowledged")).toHaveLength(1);
    expect((await owner.client.query("select settlement_id from receipts where deal_id=$1", [dealId])).rows).toEqual([{ settlement_id: first.id }]);
    expect((await owner.client.query("select settlement_id from payment_confirmations where settlement_id in ($1,$2)", [first.id, revised.id])).rows).toEqual([{ settlement_id: first.id }, { settlement_id: first.id }]);
    expect((await dealState(dealId)).status).toBe("completed");
  });
});
