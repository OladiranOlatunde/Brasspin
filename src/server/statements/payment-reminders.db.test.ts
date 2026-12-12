import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createPaymentReminders } from "@/server/statements/payment-reminders";
import { createDrizzlePaymentReminderRepository } from "@/server/statements/payment-reminders.drizzle";

// Real Postgres, as bp_app. Tick T10: the 7-day reminder and the 14-day overdue event, their
// boundaries, that they write once per statement version, and that a paid deal gets nothing.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const FOUNDER_EMAIL = "founder@example.com";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = new Date("2026-12-30T12:00:00.000Z");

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
    { id: CREATOR_USER, email: "creator@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

// Each test sees only its own deals.
beforeEach(async () => {
  await owner.client.query("update deals set status = 'cancelled' where status in ('statement_issued', 'paid_marked')");
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

async function seedDeal(issuedAgoMs: number, status = "statement_issued") {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", platforms: ["youtube"] }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days)
     values ($1, $2, $3, $4, $5, $6, '{}'::jsonb, 'h', 14, 14)`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, status],
  );
  const settlementId = await addSettlement(dealId, 1, issuedAgoMs);
  return { dealId, settlementId };
}

async function addSettlement(dealId: string, version: number, issuedAgoMs: number) {
  const settlementId = id();
  await owner.client.query(
    `insert into settlements (id, deal_id, version, terms_hash, canon_version, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents, excluded_would_add_cents, issued_at)
     values ($1, $2, $3, 'h', 1, '{}'::jsonb, 'x', '[]'::jsonb, 0, 0, 0, 0, $4)`,
    [settlementId, dealId, version, new Date(NOW.getTime() - issuedAgoMs)],
  );
  return settlementId;
}

const reminders = () => createPaymentReminders({ repo: createDrizzlePaymentReminderRepository(app.db) });
const input = (now = NOW) => ({ now, limit: 50, requestId: "tick-req" });
const noticesOf = async (dealId: string) =>
  (await owner.client.query("select idempotency_key, to_email, template, payload from notifications_outbox where idempotency_key like $1 order by idempotency_key", [`E-17:deal:${dealId}:%`])).rows;
const eventsOf = async (dealId: string) => (await owner.client.query("select subject_type, subject_id, kind from reliability_events where deal_id = $1", [dealId])).rows;
const auditsOf = async (dealId: string) => (await owner.client.query("select action, actor_kind, after from audit_log where entity_id = $1 order by id", [dealId])).rows;

describe("payment reminder (7 days)", () => {
  it("queues one E-17 reminder with ids only, an audit row, and no reliability event", async () => {
    const { dealId, settlementId } = await seedDeal(7 * DAY);
    expect(await reminders().run("reminder", "statement_issued", input())).toBe(1);
    expect(await noticesOf(dealId)).toEqual([
      { idempotency_key: `E-17:deal:${dealId}:v1:reminder`, to_email: FOUNDER_EMAIL, template: "E-17", payload: { deal_id: dealId, settlement_id: settlementId, version: 1, stage: "reminder" } },
    ]);
    expect(await eventsOf(dealId)).toEqual([]);
    expect(await auditsOf(dealId)).toEqual([{ action: "payment.reminder", actor_kind: "system", after: { stage: "reminder" } }]);
    expect((await owner.client.query("select status from deals where id = $1", [dealId])).rows[0].status).toBe("statement_issued");
  });

  it("boundary: 6d23h gets nothing, 7d gets the reminder", async () => {
    const early = await seedDeal(7 * DAY - HOUR);
    expect(await reminders().run("reminder", "statement_issued", input())).toBe(0);
    expect(await noticesOf(early.dealId)).toEqual([]);
    const exact = await seedDeal(7 * DAY);
    expect(await reminders().run("reminder", "statement_issued", input())).toBe(1);
    expect(await noticesOf(exact.dealId)).toHaveLength(1);
    expect(await noticesOf(early.dealId)).toEqual([]);
  });

  it("is idempotent: a second run and two runs at once send one reminder", async () => {
    const { dealId } = await seedDeal(8 * DAY);
    const results = await Promise.all([reminders().run("reminder", "statement_issued", input()), reminders().run("reminder", "statement_issued", input())]);
    expect(results.reduce((a, b) => a + b, 0)).toBe(1);
    expect(await reminders().run("reminder", "statement_issued", input(new Date(NOW.getTime() + 60_000)))).toBe(0);
    expect(await noticesOf(dealId)).toHaveLength(1);
    expect(await auditsOf(dealId)).toHaveLength(1);
  });

  it("a backlog larger than the batch limit drains over successive ticks (deals that already have their notice are left out before the limit)", async () => {
    const deals = [await seedDeal(10 * DAY), await seedDeal(9 * DAY), await seedDeal(8 * DAY)];
    const small = { ...input(), limit: 2 };
    expect(await reminders().run("reminder", "statement_issued", small)).toBe(2);
    expect(await reminders().run("reminder", "statement_issued", small)).toBe(1);
    expect(await reminders().run("reminder", "statement_issued", small)).toBe(0);
    for (const { dealId } of deals) expect(await noticesOf(dealId)).toHaveLength(1);
  });

  it("a deal that has been marked paid or moved on gets nothing", async () => {
    const paid = await seedDeal(10 * DAY, "paid_marked");
    expect(await reminders().run("reminder", "statement_issued", input())).toBe(0);
    expect(await noticesOf(paid.dealId)).toEqual([]);
  });

  it("a new statement version has its own key", async () => {
    const { dealId } = await seedDeal(20 * DAY);
    await reminders().run("reminder", "statement_issued", input());
    await addSettlement(dealId, 2, 8 * DAY);
    expect(await reminders().run("reminder", "statement_issued", input())).toBe(1);
    expect((await noticesOf(dealId)).map((row) => row.idempotency_key)).toEqual([`E-17:deal:${dealId}:v1:reminder`, `E-17:deal:${dealId}:v2:reminder`]);
  });
});

describe("payment overdue (14 days)", () => {
  it("writes one payment_overdue event for the founder, an audit row and an overdue notice", async () => {
    const { dealId, settlementId } = await seedDeal(14 * DAY);
    expect(await reminders().run("overdue", "statement_issued", input())).toBe(1);
    expect(await eventsOf(dealId)).toEqual([{ subject_type: "founder", subject_id: USER_A, kind: "payment_overdue" }]);
    const [notice] = await noticesOf(dealId);
    expect(notice).toMatchObject({ idempotency_key: `E-17:deal:${dealId}:v1:overdue`, to_email: FOUNDER_EMAIL, template: "E-17" });
    expect(notice.payload).toEqual({ deal_id: dealId, settlement_id: settlementId, version: 1, stage: "overdue" });
    expect(await auditsOf(dealId)).toEqual([{ action: "payment.overdue", actor_kind: "system", after: { stage: "overdue" } }]);
  });

  it("an overdue backlog larger than the batch limit drains over successive ticks", async () => {
    const deals = [await seedDeal(20 * DAY), await seedDeal(19 * DAY), await seedDeal(18 * DAY)];
    const small = { ...input(), limit: 2 };
    expect(await reminders().run("overdue", "statement_issued", small)).toBe(2);
    expect(await reminders().run("overdue", "statement_issued", small)).toBe(1);
    expect(await reminders().run("overdue", "statement_issued", small)).toBe(0);
    for (const { dealId } of deals) expect(await eventsOf(dealId)).toHaveLength(1);
  });

  it("boundary: 13d23h gets nothing, 14d gets the event", async () => {
    const early = await seedDeal(14 * DAY - HOUR);
    expect(await reminders().run("overdue", "statement_issued", input())).toBe(0);
    expect(await eventsOf(early.dealId)).toEqual([]);
    const exact = await seedDeal(14 * DAY);
    expect(await reminders().run("overdue", "statement_issued", input())).toBe(1);
    expect(await eventsOf(exact.dealId)).toHaveLength(1);
    expect(await eventsOf(early.dealId)).toEqual([]);
  });

  it("is idempotent: repeat runs and overlapping runs write one event, one notice, one audit row", async () => {
    const { dealId } = await seedDeal(15 * DAY);
    const results = await Promise.all([reminders().run("overdue", "statement_issued", input()), reminders().run("overdue", "statement_issued", input())]);
    expect(results.reduce((a, b) => a + b, 0)).toBe(1);
    await reminders().run("overdue", "statement_issued", input(new Date(NOW.getTime() + 60_000)));
    expect(await eventsOf(dealId)).toHaveLength(1);
    expect(await noticesOf(dealId)).toHaveLength(1);
    expect(await auditsOf(dealId)).toHaveLength(1);
  });

  it("a paid deal gets no event, and the reminder and overdue notices do not collide", async () => {
    const paid = await seedDeal(30 * DAY, "paid_marked");
    const open = await seedDeal(30 * DAY);
    await reminders().run("reminder", "statement_issued", input());
    await reminders().run("overdue", "statement_issued", input());
    expect(await eventsOf(paid.dealId)).toEqual([]);
    expect(await noticesOf(paid.dealId)).toEqual([]);
    expect((await noticesOf(open.dealId)).map((row) => row.payload.stage)).toEqual(["overdue", "reminder"]);
    expect(await eventsOf(open.dealId)).toHaveLength(1);
  });
});
