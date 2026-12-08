import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACKNOWLEDGEMENT_WINDOW_DAYS, SUPPORT_EMAIL } from "@/config/constants";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleAcknowledgementRepository } from "@/server/acknowledgement/repository.drizzle";
import { createAcknowledgementElapse, createAcknowledgementService, windowCutoff } from "@/server/acknowledgement/service";
import { freezeTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";

// Real Postgres, as bp_app. The SQL of acknowledge, dispute and the 7-day silence (T11): the
// window edge, the rows written together, idempotent re-runs, and the three-way race.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const OTHER_CREATOR_USER = "44444444-4444-4444-8444-444444444445";
const OTHER_FOUNDER_USER = "11111111-1111-4111-8111-111111111112";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-10T12:00:00.000Z");
const DAY = 86_400_000;
const WINDOW_MS = ACKNOWLEDGEMENT_WINDOW_DAYS * DAY;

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
    { id: USER_A, email: "founder@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
    { id: OTHER_CREATOR_USER, email: "other-creator@example.com" },
    { id: OTHER_FOUNDER_USER, email: "other-founder@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

// A deal in `status` whose founder marked it paid at `paidAt` (null: no marked-paid row at all).
async function seedDeal(options: { paidAt: Date | null; status?: string }) {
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
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, options.status ?? "paid_marked", JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion],
  );
  await owner.client.query(
    `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
     values ($1, $2, 1, $3, '{}'::jsonb, 'h', '[]'::jsonb, 5000, 0, 5000)`,
    [settlementId, dealId, frozen.hash],
  );
  if (options.paidAt) {
    await owner.client.query(
      "insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents, created_at) values ($1, 'founder_marked_paid', $2, 'wise', 'ref-1', 5000, $3)",
      [settlementId, USER_A, options.paidAt],
    );
  }
  return { dealId, settlementId };
}

const repo = (connection: Connection = app) => createDrizzleAcknowledgementRepository(connection.db);
const service = (now: Date, connection: Connection = app) => createAcknowledgementService({ repo: repo(connection), now: () => now });

// Each concurrent caller gets its own database connection, so the statements truly overlap.
async function withConnections<T>(count: number, run: (connections: Connection[]) => Promise<T>): Promise<T> {
  const connections = await Promise.all(Array.from({ length: count }, () => database.app()));
  try {
    return await run(connections);
  } finally {
    await Promise.all(connections.map((connection) => connection.close()));
  }
}

async function snapshot(dealId: string) {
  const rows = await owner.client.query(
    `select d.status,
       (select coalesce(json_agg(json_build_object('kind', pc.kind, 'reason', pc.reason, 'actor', pc.actor_user_id) order by pc.created_at, pc.kind), '[]'::json)
          from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = d.id and pc.kind <> 'founder_marked_paid') as confirmations,
       (select count(*)::int from audit_log where entity_id = d.id) as audits,
       (select count(*)::int from receipts where deal_id = d.id) as receipts,
       (select count(*)::int from notifications_outbox where idempotency_key like 'E-18:deal:' || d.id::text || ':%') as mails
     from deals d where d.id = $1`,
    [dealId],
  );
  return rows.rows[0] as { status: string; confirmations: { kind: string; reason: string | null; actor: string | null }[]; audits: number; receipts: number; mails: number };
}

describe("acknowledge (SQL as bp_app)", () => {
  it("paid_marked becomes completed with one creator_acknowledged row and one audit row, one receipt, no email", async () => {
    const { dealId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    const result = await service(NOW).acknowledge(CREATOR_USER, dealId, "req-ack");
    expect(result).toEqual({ ok: true, value: { deal_id: dealId, status: "completed" } });
    const events = await owner.client.query("select 1 from reliability_events where deal_id = $1", [dealId]);
    expect(events.rowCount).toBe(0);
    expect(await snapshot(dealId)).toEqual({
      status: "completed",
      confirmations: [{ kind: "creator_acknowledged", reason: null, actor: CREATOR_USER }],
      audits: 1,
      receipts: 1,
      mails: 0,
    });
    const audit = await owner.client.query("select actor_kind, actor_user_id, action, before, after, request_id from audit_log where entity_id = $1", [dealId]);
    expect(audit.rows).toEqual([
      expect.objectContaining({ actor_kind: "user", actor_user_id: CREATOR_USER, action: "deal.acknowledge", request_id: "req-ack", before: { status: "paid_marked" } }),
    ]);
  });

  it("the confirmation row points at the statement that was marked paid", async () => {
    const { dealId, settlementId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    await service(NOW).acknowledge(CREATOR_USER, dealId, "r");
    const rows = await owner.client.query("select settlement_id from payment_confirmations where kind = 'creator_acknowledged' and settlement_id = $1", [settlementId]);
    expect(rows.rows).toHaveLength(1);
  });

  it("6 days 23 hours after marked paid works; exactly 7 days writes nothing", async () => {
    const inside = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS + 3_600_000) });
    const edge = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS) });
    expect((await service(NOW).acknowledge(CREATOR_USER, inside.dealId, "r")).ok).toBe(true);
    const refused = await service(NOW).acknowledge(CREATOR_USER, edge.dealId, "r");
    expect(refused).toMatchObject({ ok: false, code: "state_conflict" });
    expect(await snapshot(edge.dealId)).toEqual({ status: "paid_marked", confirmations: [], audits: 0, receipts: 0, mails: 0 });
  });

  it("the repository itself refuses a deal at the edge (the SQL is the gate, not the service check)", async () => {
    const { dealId } = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS) });
    const base = { dealId, from: "paid_marked", to: "completed", kind: "creator_acknowledged" as const, reason: null, note: null, actorUserId: CREATOR_USER, now: NOW, requestId: "r", notifySupportEmail: null, receipt: null };
    expect(await repo().resolve({ ...base, cutoff: windowCutoff(NOW) })).toBe(false);
    expect(await repo().resolve({ ...base, cutoff: new Date(windowCutoff(NOW).getTime() - 1) })).toBe(true);
  });

  it("a deal with no marked-paid row is not changed", async () => {
    const { dealId } = await seedDeal({ paidAt: null });
    expect(await service(NOW).acknowledge(CREATOR_USER, dealId, "r")).toMatchObject({ ok: false, code: "state_conflict" });
    expect((await snapshot(dealId)).status).toBe("paid_marked");
  });
});

describe("dispute (SQL as bp_app)", () => {
  it("paid_marked becomes disputed with the reason, a note in the audit row, and E-18 for the creator, the founder and the support address", async () => {
    const { dealId, settlementId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    const result = await service(NOW).dispute(CREATOR_USER, dealId, { reason: "wrong_amount", note: "Got 400." }, "req-dispute");
    expect(result).toEqual({ ok: true, value: { deal_id: dealId, status: "disputed" } });
    expect(await snapshot(dealId)).toEqual({
      status: "disputed",
      confirmations: [{ kind: "creator_disputed", reason: "wrong_amount", actor: CREATOR_USER }],
      audits: 1,
      receipts: 0,
      mails: 3,
    });
    const audit = await owner.client.query("select action, after from audit_log where entity_id = $1", [dealId]);
    expect(audit.rows[0].action).toBe("deal.dispute");
    expect(audit.rows[0].after).toMatchObject({ status: "disputed", reason: "wrong_amount", note: "Got 400." });

    const mail = await owner.client.query(
      "select to_email::text as to_email, template, payload, status, idempotency_key from notifications_outbox where idempotency_key like $1 order by to_email",
      [`E-18:deal:${dealId}:%`],
    );
    expect(mail.rows.map((row) => row.to_email).sort()).toEqual(["creator@example.com", "founder@example.com", SUPPORT_EMAIL].sort());
    for (const row of mail.rows) {
      expect(row.template).toBe("E-18");
      expect(row.status).toBe("queued");
      // Ids only: no note, amount, email, name or reference travels in the payload.
      expect(Object.keys(row.payload).sort()).toEqual(["confirmation_id", "deal_id", "recipient", "settlement_id"]);
      expect(row.payload.deal_id).toBe(dealId);
      expect(row.payload.settlement_id).toBe(settlementId);
    }
    expect(mail.rows.map((row) => row.payload.recipient).sort()).toEqual(["creator", "founder", "support"]);
    expect(JSON.stringify(mail.rows)).not.toContain("Got 400");

    // US-11: "the dispute count is recorded": one dispute_raised event against the founder.
    const events = await owner.client.query("select subject_type, subject_id, kind from reliability_events where deal_id = $1", [dealId]);
    expect(events.rows).toEqual([{ subject_type: "founder", subject_id: USER_A, kind: "dispute_raised" }]);
  });

  it("a dispute without a note stores a null note, and the edge of the window refuses it with no rows", async () => {
    const ok = await seedDeal({ paidAt: new Date(NOW.getTime() - 3 * DAY) });
    const edge = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS) });
    expect((await service(NOW).dispute(CREATOR_USER, ok.dealId, { reason: "other", note: null }, "r")).ok).toBe(true);
    const audit = await owner.client.query("select after from audit_log where entity_id = $1", [ok.dealId]);
    expect(audit.rows[0].after.note).toBeNull();
    expect(await service(NOW).dispute(CREATOR_USER, edge.dealId, { reason: "other", note: null }, "r")).toMatchObject({ ok: false, code: "state_conflict" });
    expect(await snapshot(edge.dealId)).toEqual({ status: "paid_marked", confirmations: [], audits: 0, receipts: 0, mails: 0 });
  });

  it("a reason outside the list is refused by the table check, so no row can hold one", async () => {
    // The route validates; this shows the database never holds an unknown kind.
    const { settlementId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    await expect(owner.client.query("insert into payment_confirmations (settlement_id, kind) values ($1, 'creator_shrugged')", [settlementId])).rejects.toThrow();
  });
});

describe("cross-tenant (real Postgres)", () => {
  it("another creator and another founder get not_found, the deal's own founder gets forbidden, and nothing is written", async () => {
    const { dealId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    const before = await snapshot(dealId);
    for (const who of [OTHER_CREATOR_USER, OTHER_FOUNDER_USER]) {
      expect(await service(NOW).acknowledge(who, dealId, "r")).toMatchObject({ ok: false, code: "not_found" });
      expect(await service(NOW).dispute(who, dealId, { reason: "other", note: null }, "r")).toMatchObject({ ok: false, code: "not_found" });
    }
    expect(await service(NOW).acknowledge(USER_A, dealId, "r")).toMatchObject({ ok: false, code: "forbidden" });
    expect(await service(NOW).dispute(USER_A, dealId, { reason: "other", note: null }, "r")).toMatchObject({ ok: false, code: "forbidden" });
    expect(await snapshot(dealId)).toEqual(before);
  });
});

describe("tick T11: acknowledgement window elapsed (SQL as bp_app)", () => {
  const elapse = (at: Date, limit?: number, connection: Connection = app) => createAcknowledgementElapse({ repo: repo(connection) })(at, "tick-req", limit);

  it("closes only deals marked paid 7 days ago or more, with an auto_unacknowledged row and a system audit row, and no receipt", async () => {
    const old = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS) });
    const older = await seedDeal({ paidAt: new Date(NOW.getTime() - 9 * DAY) });
    const young = await seedDeal({ paidAt: new Date(NOW.getTime() - WINDOW_MS + 1) });
    const otherStatus = await seedDeal({ paidAt: new Date(NOW.getTime() - 20 * DAY), status: "disputed" });
    const closed = await elapse(NOW);
    expect(closed).toEqual(expect.arrayContaining([old.dealId, older.dealId]));
    expect(closed).not.toContain(young.dealId);
    expect(closed).not.toContain(otherStatus.dealId);
    expect(await snapshot(old.dealId)).toEqual({
      status: "completed_unacknowledged",
      confirmations: [{ kind: "auto_unacknowledged", reason: null, actor: null }],
      audits: 1,
      receipts: 0,
      mails: 0,
    });
    const audit = await owner.client.query("select actor_kind, actor_user_id, action, before, after, request_id from audit_log where entity_id = $1", [old.dealId]);
    expect(audit.rows).toEqual([
      expect.objectContaining({ actor_kind: "system", actor_user_id: null, action: "deal.acknowledgement_window_elapsed", request_id: "tick-req", before: { status: "paid_marked" }, after: { status: "completed_unacknowledged" } }),
    ]);
    expect((await snapshot(young.dealId)).status).toBe("paid_marked");
    expect((await snapshot(otherStatus.dealId)).status).toBe("disputed");
  });

  it("6 days 23 hours is not closed; the same deal is closed once the clock reaches 7 days", async () => {
    const { dealId } = await seedDeal({ paidAt: NOW });
    expect(await elapse(new Date(NOW.getTime() + WINDOW_MS - 3_600_000))).not.toContain(dealId);
    expect(await elapse(new Date(NOW.getTime() + WINDOW_MS))).toContain(dealId);
  });

  it("running it again changes nothing: no second row, no second audit row", async () => {
    const { dealId } = await seedDeal({ paidAt: new Date(NOW.getTime() - 8 * DAY) });
    expect(await elapse(NOW)).toContain(dealId);
    const after = await snapshot(dealId);
    expect(await elapse(NOW)).not.toContain(dealId);
    expect(await snapshot(dealId)).toEqual(after);
    expect(after.confirmations).toHaveLength(1);
    expect(after.audits).toBe(1);
  });

  it("two ticks at once close each deal exactly once", async () => {
    const seeded: { dealId: string }[] = [];
    for (let i = 0; i < 6; i += 1) seeded.push(await seedDeal({ paidAt: new Date(NOW.getTime() - 10 * DAY) }));
    const [one, two] = await withConnections(2, ([a, b]) => Promise.all([elapse(NOW, undefined, a), elapse(NOW, undefined, b)]));
    const ids = seeded.map((deal) => deal.dealId);
    const mine = [...one, ...two].filter((dealId) => ids.includes(dealId));
    expect(mine.sort()).toEqual([...ids].sort());
    for (const dealId of ids) {
      const state = await snapshot(dealId);
      expect(state.status).toBe("completed_unacknowledged");
      expect(state.confirmations).toHaveLength(1);
      expect(state.audits).toBe(1);
    }
  });

  it("honours the batch size and leaves the rest for the next tick", async () => {
    const seeded: { dealId: string }[] = [];
    for (let i = 0; i < 3; i += 1) seeded.push(await seedDeal({ paidAt: new Date(NOW.getTime() - 400 * DAY) }));
    const ids = seeded.map((deal) => deal.dealId);
    // Older than every other row in the file, so the oldest-first batch is these.
    const first = await elapse(NOW, 2);
    expect(first.filter((dealId) => ids.includes(dealId))).toHaveLength(2);
    const second = await elapse(NOW, 2);
    expect(second.filter((dealId) => ids.includes(dealId))).toHaveLength(1);
  });
});

describe("race: acknowledge, dispute and the tick for the same deal (real Postgres)", () => {
  // The tick's clock is later, so it sees the window as over; the creator's clock is earlier, so
  // both creator calls see it as open. All three pass their own check; the row lock lets one win.
  it("exactly one of acknowledge, dispute and the tick wins, over 25 deals", async () => {
    const early = NOW;
    const late = new Date(NOW.getTime() + 2 * DAY);
    const tally = { completed: 0, disputed: 0, completed_unacknowledged: 0 };
    for (let i = 0; i < 25; i += 1) {
      const { dealId } = await seedDeal({ paidAt: new Date(early.getTime() - WINDOW_MS + DAY) });
      const [ack, dis, tick] = await withConnections(3, ([a, b, c]) =>
        Promise.all([
          service(early, a).acknowledge(CREATOR_USER, dealId, "r-ack"),
          service(early, b).dispute(CREATOR_USER, dealId, { reason: "not_received", note: null }, "r-dispute"),
          createAcknowledgementElapse({ repo: repo(c) })(late, "r-tick"),
        ]),
      );
      const state = await snapshot(dealId);
      const winners = [ack.ok, dis.ok, tick.includes(dealId)].filter(Boolean).length;
      expect(winners, `deal ${i}`).toBe(1);
      expect(state.confirmations).toHaveLength(1);
      expect(state.audits).toBe(1);
      expect(state.receipts).toBe(state.status === "completed" ? 1 : 0);
      expect(state.mails).toBe(state.status === "disputed" ? 3 : 0);
      expect(Object.keys(tally)).toContain(state.status);
      tally[state.status as keyof typeof tally] += 1;
      for (const loser of [ack, dis]) if (!loser.ok) expect(loser.code).toBe("state_conflict");
    }
    expect(tally.completed + tally.disputed + tally.completed_unacknowledged).toBe(25);
  });

  it("two identical acknowledge requests at once: one wins, the other gets state_conflict, one row", async () => {
    const { dealId } = await seedDeal({ paidAt: new Date(NOW.getTime() - DAY) });
    const results = await withConnections(2, ([a, b]) =>
      Promise.all([service(NOW, a).acknowledge(CREATOR_USER, dealId, "a"), service(NOW, b).acknowledge(CREATOR_USER, dealId, "b")]),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "state_conflict" });
    expect((await snapshot(dealId)).confirmations).toHaveLength(1);
  });
});
