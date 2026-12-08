import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACKNOWLEDGEMENT_WINDOW_DAYS } from "@/config/constants";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleAcknowledgementRepository } from "@/server/acknowledgement/repository.drizzle";
import { createAcknowledgementElapse, createAcknowledgementService } from "@/server/acknowledgement/service";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDealService } from "@/server/deals/service";
import { verifyCanonicalHash } from "@/server/domain/canon";
import { freezeTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleReceiptRepository } from "@/server/receipts/repository.drizzle";
import { createReceiptService } from "@/server/receipts/service";

// Real Postgres, as bp_app. A receipt exists exactly when the creator acknowledged, or the creator
// resolved a dispute (PRD 10.5.3; founder ruling 1): never after silence, a dispute, or the
// founder resolving. It is written in the statement that moves the deal, one per deal.

const FOUNDER_USER = USER_A;
const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const STRANGER = "99999999-9999-4999-8999-999999999990";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-10T12:00:00.000Z");
const DAY = 86_400_000;
const WINDOW_MS = ACKNOWLEDGEMENT_WINDOW_DAYS * DAY;
const REFERENCE = "SECRET-REF-9f3k-do-not-leak";

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const frozen = freezeTerms(makeOfferRow().terms as never);

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: FOUNDER_USER, email: "founder@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
    { id: STRANGER, email: "stranger@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

async function seedDeal(options: { status: string; paidAt: Date; totalCents?: number; version?: number }) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  const settlementId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", slotsTotal: 1, slotsFilled: 1 }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14, 14, 'wrapper')`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, options.status, JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion],
  );
  await owner.client.query(
    `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
     values ($1, $2, $3, $4, '{}'::jsonb, 'h', '[]'::jsonb, 5000, 0, $5)`,
    [settlementId, dealId, options.version ?? 1, frozen.hash, options.totalCents ?? 5000],
  );
  await owner.client.query(
    "insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents, created_at) values ($1, 'founder_marked_paid', $2, 'wise', $3, 5000, $4)",
    [settlementId, FOUNDER_USER, REFERENCE, options.paidAt],
  );
  return { dealId, settlementId };
}

const ackService = (now: Date, connection: Connection = app) =>
  createAcknowledgementService({ repo: createDrizzleAcknowledgementRepository(connection.db), now: () => now });
const dealService = (now: Date) =>
  createDealService({ repo: createDrizzleDealRepository(app.db), now: () => now, newId: () => crypto.randomUUID(), randomSuffix: () => "x" });
const receiptService = () => createReceiptService({ repo: createDrizzleReceiptRepository(app.db) });

async function receiptsOf(dealId: string) {
  const rows = await owner.client.query("select * from receipts where deal_id = $1", [dealId]);
  return rows.rows;
}

async function withConnections<T>(count: number, run: (connections: Connection[]) => Promise<T>): Promise<T> {
  const connections = await Promise.all(Array.from({ length: count }, () => database.app()));
  try {
    return await run(connections);
  } finally {
    await Promise.all(connections.map((connection) => connection.close()));
  }
}

describe("receipt on acknowledgement", () => {
  it("is written with the deal's move: deal id, terms hash, settlement id and version, total cents, dates, method", async () => {
    const paidAt = new Date(NOW.getTime() - DAY);
    const { dealId, settlementId } = await seedDeal({ status: "paid_marked", paidAt, totalCents: 12_345, version: 3 });
    expect(await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r")).toMatchObject({ ok: true, value: { status: "completed" } });
    const rows = await receiptsOf(dealId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ deal_id: dealId, settlement_id: settlementId, is_public: false, allow_search_engines: false, show_spend: false, voided_at: null, canon_version: 1 });
    expect(rows[0].payload).toEqual({
      payload_version: 1,
      deal_id: dealId,
      terms_hash: frozen.hash,
      settlement_id: settlementId,
      settlement_version: 3,
      total_cents: 12_345,
      method: "wise",
      resolution: "acknowledged",
      settlement_issued_at: expect.any(String),
      paid_marked_at: paidAt.toISOString(),
      completed_at: NOW.toISOString(),
    });
    expect(verifyCanonicalHash(rows[0].payload, rows[0].content_hash, rows[0].canon_version)).toBe(true);
  });

  it("never stores the mark-paid reference or an email", async () => {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - DAY) });
    await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r");
    const text = JSON.stringify((await receiptsOf(dealId))[0]);
    expect(text).not.toContain(REFERENCE);
    expect(text).not.toMatch(/example\.com|creator-handle/);
  });

  it("the deal, its confirmation, its audit row and its receipt agree", async () => {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - DAY) });
    await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r");
    const state = await owner.client.query(
      `select d.status, (select count(*)::int from receipts where deal_id = d.id) as receipts,
              (select count(*)::int from audit_log where entity_id = d.id) as audits
       from deals d where d.id = $1`,
      [dealId],
    );
    expect(state.rows[0]).toEqual({ status: "completed", receipts: 1, audits: 1 });
  });

  it("a refused acknowledgement (window over) writes no receipt", async () => {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - WINDOW_MS) });
    expect(await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r")).toMatchObject({ ok: false, code: "state_conflict" });
    expect(await receiptsOf(dealId)).toHaveLength(0);
  });

  it("a revised statement marked paid between the read and the write cannot be sealed under the old number", async () => {
    const { dealId, settlementId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - 2 * DAY) });
    const repo = createDrizzleAcknowledgementRepository(app.db);
    const basis = await repo.findReceiptBasis(dealId);
    expect(basis?.settlementId).toBe(settlementId);
    const newer = id();
    await owner.client.query(
      `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
       values ($1, $2, 2, $3, '{}'::jsonb, 'h', '[]'::jsonb, 5000, 0, 6000)`,
      [newer, dealId, frozen.hash],
    );
    await owner.client.query("insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents, created_at) values ($1, 'founder_marked_paid', $2, 'wise', 'r2', 6000, $3)", [
      newer,
      FOUNDER_USER,
      new Date(NOW.getTime() - DAY),
    ]);
    const { buildReceipt } = await import("@/server/domain/receipt");
    const stale = { ...buildReceipt(basis!, "acknowledged", NOW), settlementId };
    const changed = await repo.resolve({
      dealId, from: "paid_marked", to: "completed", kind: "creator_acknowledged", reason: null, note: null,
      actorUserId: CREATOR_USER, cutoff: new Date(NOW.getTime() - WINDOW_MS), now: NOW, requestId: "r", notifySupportEmail: null, receipt: stale,
    });
    expect(changed).toBe(false);
    expect(await receiptsOf(dealId)).toHaveLength(0);
  });
});

describe("no receipt without an acknowledgement or a creator resolution", () => {
  it("silence: the 7-day tick gives completed_unacknowledged and no receipt", async () => {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - WINDOW_MS - DAY) });
    const moved = await createAcknowledgementElapse({ repo: createDrizzleAcknowledgementRepository(app.db) })(NOW, "tick");
    expect(moved).toContain(dealId);
    const state = await owner.client.query("select status from deals where id = $1", [dealId]);
    expect(state.rows[0].status).toBe("completed_unacknowledged");
    expect(await receiptsOf(dealId)).toHaveLength(0);
  });

  it("a dispute: disputed and no receipt", async () => {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - DAY) });
    expect(await ackService(NOW).dispute(CREATOR_USER, dealId, { reason: "not_received", note: null }, "r")).toMatchObject({ ok: true, value: { status: "disputed" } });
    expect(await receiptsOf(dealId)).toHaveLength(0);
  });

  it("the founder resolving a dispute: completed_unacknowledged and no receipt", async () => {
    const { dealId } = await seedDeal({ status: "disputed", paidAt: new Date(NOW.getTime() - DAY) });
    expect(await dealService(NOW).resolveDispute(FOUNDER_USER, dealId, "r")).toMatchObject({ ok: true, value: { status: "completed_unacknowledged" } });
    expect(await receiptsOf(dealId)).toHaveLength(0);
  });
});

describe("receipt when the creator resolves a dispute", () => {
  it("disputed becomes completed with one receipt, written with the move", async () => {
    const { dealId, settlementId } = await seedDeal({ status: "disputed", paidAt: new Date(NOW.getTime() - 3 * DAY), totalCents: 7_777 });
    expect(await dealService(NOW).resolveDispute(CREATOR_USER, dealId, "r")).toMatchObject({ ok: true, value: { status: "completed" } });
    const rows = await receiptsOf(dealId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ settlement_id: settlementId });
    expect(rows[0].payload).toMatchObject({ resolution: "dispute_resolved_by_creator", total_cents: 7_777, method: "wise", completed_at: NOW.toISOString() });
    expect(JSON.stringify(rows[0])).not.toContain(REFERENCE);
  });

  it("two creator resolutions at once: one receipt, one winner", async () => {
    const { dealId } = await seedDeal({ status: "disputed", paidAt: new Date(NOW.getTime() - DAY) });
    const results = await Promise.all([dealService(NOW).resolveDispute(CREATOR_USER, dealId, "a"), dealService(NOW).resolveDispute(CREATOR_USER, dealId, "b")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await receiptsOf(dealId)).toHaveLength(1);
  });

  it("the unique key is the backstop: a second receipt for a deal cannot be written", async () => {
    const { dealId, settlementId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - DAY) });
    await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r");
    const again = app.client.query("insert into receipts (deal_id, settlement_id, payload, content_hash) values ($1, $2, '{}'::jsonb, 'x')", [dealId, settlementId]);
    await expect(again).rejects.toMatchObject({ code: "23505" });
  });
});

describe("race: acknowledge against the 7-day tick (real Postgres)", () => {
  it("exactly one wins, and a receipt exists exactly when acknowledge won, over 25 deals", async () => {
    const early = NOW;
    const late = new Date(NOW.getTime() + 2 * DAY);
    let acknowledged = 0;
    let silent = 0;
    for (let i = 0; i < 25; i += 1) {
      const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(early.getTime() - WINDOW_MS + DAY) });
      const [ack, tick] = await withConnections(2, ([a, b]) =>
        Promise.all([ackService(early, a).acknowledge(CREATOR_USER, dealId, "r-ack"), createAcknowledgementElapse({ repo: createDrizzleAcknowledgementRepository((b as Connection).db) })(late, "r-tick")]),
      );
      const tickWon = tick.includes(dealId);
      expect([ack.ok, tickWon].filter(Boolean), `deal ${i}`).toHaveLength(1);
      const state = await owner.client.query("select status from deals where id = $1", [dealId]);
      expect(state.rows[0].status).toBe(ack.ok ? "completed" : "completed_unacknowledged");
      expect(await receiptsOf(dealId), `deal ${i}`).toHaveLength(ack.ok ? 1 : 0);
      if (ack.ok) acknowledged += 1;
      else silent += 1;
    }
    expect(acknowledged + silent).toBe(25);
  });
});

describe("GET receipt read path (service on real Postgres)", () => {
  async function completed() {
    const { dealId } = await seedDeal({ status: "paid_marked", paidAt: new Date(NOW.getTime() - DAY) });
    await ackService(NOW).acknowledge(CREATOR_USER, dealId, "r");
    return dealId;
  }

  it("both parties read it, with the exact total and no reference or email", async () => {
    const dealId = await completed();
    for (const userId of [CREATOR_USER, FOUNDER_USER]) {
      const result = await receiptService().getForParty(userId, dealId);
      expect(result).toMatchObject({ ok: true, value: { deal_id: dealId, status: "issued", hash_matches: true, show_spend: false, is_public: false } });
      const text = JSON.stringify(result);
      expect(text).toContain('"total_cents":5000');
      expect(text).not.toContain(REFERENCE);
      expect(text).not.toMatch(/example\.com/);
    }
  });

  it("a stranger, an unknown deal and a deal with no receipt all read as not_found", async () => {
    const dealId = await completed();
    const noReceipt = (await seedDeal({ status: "paid_marked", paidAt: NOW })).dealId;
    expect(await receiptService().getForParty(STRANGER, dealId)).toMatchObject({ ok: false, code: "not_found" });
    expect(await receiptService().getForParty(CREATOR_USER, "00000000-0000-4000-8000-ffffffffffff")).toMatchObject({ ok: false, code: "not_found" });
    expect(await receiptService().getForParty(CREATOR_USER, noReceipt)).toMatchObject({ ok: false, code: "not_found" });
  });
});
