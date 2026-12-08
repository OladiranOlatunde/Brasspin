import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDealService } from "@/server/deals/service";
import { freezeTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";

// Real Postgres, as bp_app. The SQL of creator confirmation: the 72-hour gate, deliverables and
// links written together, the race with expiry, and the slot freed on expiry.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-04T12:00:00.000Z");
const HOUR = 3_600_000;

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const frozen = freezeTerms(makeOfferRow().terms as never);
const total = frozen.snapshot.deliverablesTotal;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "founder@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

// An offer with `filled` slots taken, one deal per slot waiting for confirmation.
async function seedDeal(options: { confirmBy: Date; status?: string; offerStatus?: string }) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: options.offerStatus ?? "live", slotsTotal: 1, slotsFilled: 1 }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version, measurement_days, attribution_days, link_mode, confirm_by)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14, 14, 'wrapper', $10)`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, options.status ?? "awaiting_confirmation", JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion, options.confirmBy],
  );
  if (options.status === "disputed") {
    const settlementId = id();
    await owner.client.query(
      `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
       values ($1, $2, 1, $3, '{}'::jsonb, 'h', '[]'::jsonb, 5000, 0, 5000)`,
      [settlementId, dealId, frozen.hash],
    );
    await owner.client.query(
      "insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents) values ($1, 'founder_marked_paid', $2, 'wise', 'ref-1', 5000)",
      [settlementId, USER_A],
    );
  }
  return { offerId, dealId };
}

const change = (dealId: string, confirmedAt: Date, codePrefix: string) => ({
  dealId,
  from: "awaiting_confirmation",
  to: "active",
  confirmedAt,
  deliverables: Array.from({ length: total }, (_, index) => ({
    id: id(),
    seq: index + 1,
    title: `Deliverable ${index + 1}`,
    dueAt: new Date(confirmedAt.getTime() + (index + 1) * 7 * 24 * HOUR),
    linkId: id(),
    code: `${codePrefix}-${index + 1}`,
    destinationUrl: "https://acme.example.com/",
  })),
  actorUserId: CREATOR_USER,
  requestId: "req-confirm",
});

describe("deal confirmation (SQL as bp_app)", () => {
  it("confirms inside the window: deal active, deliverables and links written, audit row", async () => {
    const { dealId } = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR) });
    const repo = createDrizzleDealRepository(app.db);
    expect(await repo.confirmDeal(change(dealId, NOW, "aa-ok"))).toBe(true);
    const state = await owner.client.query(
      `select d.status, d.confirmed_at,
              (select count(*)::int from deliverables where deal_id = d.id) as deliverables,
              (select count(*)::int from tracking_links t join deliverables x on x.id = t.deliverable_id where x.deal_id = d.id) as links,
              (select count(*)::int from audit_log where entity_id = d.id and action = 'deal.confirm') as audits
       from deals d where d.id = $1`,
      [dealId],
    );
    expect(state.rows[0]).toMatchObject({ status: "active", deliverables: total, links: total, audits: 1 });
    expect(state.rows[0].confirmed_at).toEqual(NOW);
    const listed = await repo.listConfirmedDeliverables(dealId);
    expect(listed.map((row) => row.seq)).toEqual(Array.from({ length: total }, (_, index) => index + 1));
  });

  it("the window is inclusive at confirm_by and closed one millisecond later, writing nothing", async () => {
    const edge = await seedDeal({ confirmBy: NOW });
    const late = await seedDeal({ confirmBy: new Date(NOW.getTime() - 1) });
    const repo = createDrizzleDealRepository(app.db);
    expect(await repo.confirmDeal(change(edge.dealId, NOW, "bb-edge"))).toBe(true);
    expect(await repo.confirmDeal(change(late.dealId, NOW, "bb-late"))).toBe(false);
    const rows = await owner.client.query("select count(*)::int as n from deliverables where deal_id = $1", [late.dealId]);
    expect(rows.rows[0].n).toBe(0);
    const links = await owner.client.query("select count(*)::int as n from tracking_links where code like 'bb-late-%'");
    expect(links.rows[0].n).toBe(0);
  });

  it("a deal that is not awaiting confirmation is not changed", async () => {
    const { dealId } = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR), status: "cancelled" });
    expect(await createDrizzleDealRepository(app.db).confirmDeal(change(dealId, NOW, "cc-cancelled"))).toBe(false);
  });

  it("a taken link code throws UniqueViolation and leaves the deal unconfirmed", async () => {
    const { dealId } = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR) });
    const repo = createDrizzleDealRepository(app.db);
    await expect(repo.confirmDeal(change(dealId, NOW, "aa-ok"))).rejects.toMatchObject({ name: "UniqueViolation" });
    const state = await owner.client.query("select status, (select count(*)::int from deliverables where deal_id = $1) as n from deals where id = $1", [dealId]);
    expect(state.rows[0]).toEqual({ status: "awaiting_confirmation", n: 0 });
  });

  it("through the service: a confirmed deal confirms once even when two requests race", async () => {
    const { dealId } = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR) });
    const service = createDealService({
      repo: createDrizzleDealRepository(app.db),
      now: () => NOW,
      newId: () => crypto.randomUUID(),
      randomSuffix: () => Math.random().toString(36).slice(2, 8),
    });
    const [one, two] = await Promise.all([service.confirmTerms(CREATOR_USER, dealId, "r1"), service.confirmTerms(CREATOR_USER, dealId, "r2")]);
    expect(one.ok && two.ok).toBe(true);
    const created = [one, two].filter((result) => result.ok && result.value.created);
    expect(created).toHaveLength(1);
    const counts = await owner.client.query(
      "select (select count(*)::int from deliverables where deal_id = $1) as d, (select count(*)::int from audit_log where entity_id = $1 and action = 'deal.confirm') as a",
      [dealId],
    );
    expect(counts.rows[0]).toEqual({ d: total, a: 1 });
  });
});

describe("expiry of unconfirmed deals (SQL as bp_app)", () => {
  it("expires only overdue awaiting deals, frees one slot each, and writes a system audit row", async () => {
    const overdue = await seedDeal({ confirmBy: new Date(NOW.getTime() - 1), offerStatus: "live" });
    const open = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR) });
    const active = await seedDeal({ confirmBy: new Date(NOW.getTime() - HOUR), status: "active" });
    const repo = createDrizzleDealRepository(app.db);
    const expired = await repo.expireUnconfirmed({ from: "awaiting_confirmation", to: "expired_unconfirmed", now: NOW, requestId: "tick-1" });
    expect(expired).toContain(overdue.dealId);
    expect(expired).not.toContain(open.dealId);
    expect(expired).not.toContain(active.dealId);
    const rows = await owner.client.query(
      "select d.id, d.status, o.slots_filled from deals d join offers o on o.id = d.offer_id where d.id = any($1)",
      [[overdue.dealId, open.dealId, active.dealId]],
    );
    const byId = Object.fromEntries(rows.rows.map((row) => [row.id, row]));
    expect(byId[overdue.dealId]).toMatchObject({ status: "expired_unconfirmed", slots_filled: 0 });
    expect(byId[open.dealId]).toMatchObject({ status: "awaiting_confirmation", slots_filled: 1 });
    expect(byId[active.dealId]).toMatchObject({ status: "active", slots_filled: 1 });
    const audit = await owner.client.query("select actor_kind, actor_user_id from audit_log where entity_id = $1 and action = 'deal.expire_unconfirmed'", [overdue.dealId]);
    expect(audit.rows).toEqual([{ actor_kind: "system", actor_user_id: null }]);
  });

  it("running it again changes nothing: slots are not freed twice", async () => {
    const { dealId, offerId } = await seedDeal({ confirmBy: new Date(NOW.getTime() - 1) });
    const repo = createDrizzleDealRepository(app.db);
    const run = () => repo.expireUnconfirmed({ from: "awaiting_confirmation", to: "expired_unconfirmed", now: NOW, requestId: "tick" });
    expect(await run()).toContain(dealId);
    expect(await run()).not.toContain(dealId);
    const slots = await owner.client.query("select slots_filled from offers where id = $1", [offerId]);
    expect(slots.rows[0].slots_filled).toBe(0);
  });

  it("confirm and expiry racing for the same deal: exactly one wins, and the slot count matches", async () => {
    const { dealId, offerId } = await seedDeal({ confirmBy: new Date(NOW.getTime() + HOUR) });
    const repo = createDrizzleDealRepository(app.db);
    // Expiry sees the deal as overdue (its clock is later); confirm sees it as inside the window.
    const later = new Date(NOW.getTime() + 2 * HOUR);
    const [confirmed, expired] = await Promise.all([
      repo.confirmDeal(change(dealId, NOW, "dd-race")),
      repo.expireUnconfirmed({ from: "awaiting_confirmation", to: "expired_unconfirmed", now: later, requestId: "tick-race" }),
    ]);
    const expiredThis = expired.includes(dealId);
    expect(confirmed).toBe(!expiredThis);
    const state = await owner.client.query("select d.status, o.slots_filled from deals d join offers o on o.id = d.offer_id where d.id = $1 and o.id = $2", [dealId, offerId]);
    expect(state.rows[0]).toEqual(expiredThis ? { status: "expired_unconfirmed", slots_filled: 0 } : { status: "active", slots_filled: 1 });
  });
});

describe("dispute exits (SQL as bp_app)", () => {
  const FOUNDER_USER = USER_A;
  const run = async (status: string, userId: string, role: "creator" | "founder", to: string) => {
    const { dealId } = await seedDeal({ confirmBy: NOW, status });
    const service = createDealService({ repo: createDrizzleDealRepository(app.db), now: () => NOW, newId: () => crypto.randomUUID(), randomSuffix: () => "x" });
    const result = await service.resolveDispute(userId, dealId, `req-${role}`);
    const state = await owner.client.query(
      "select d.status, (select count(*)::int from audit_log where entity_id = d.id and action = 'deal.resolve_dispute') as audits from deals d where d.id = $1",
      [dealId],
    );
    return { result, state: state.rows[0], dealId, to };
  };

  it("the creator resolving a disputed deal gives completed and one audit row", async () => {
    const { result, state } = await run("disputed", CREATOR_USER, "creator", "completed");
    expect(result).toMatchObject({ ok: true, value: { status: "completed" } });
    expect(state).toEqual({ status: "completed", audits: 1 });
  });

  it("the founder resolving a disputed deal gives completed_unacknowledged and one audit row", async () => {
    const { result, state, dealId } = await run("disputed", FOUNDER_USER, "founder", "completed_unacknowledged");
    expect(result).toMatchObject({ ok: true, value: { status: "completed_unacknowledged" } });
    expect(state).toEqual({ status: "completed_unacknowledged", audits: 1 });
    const audit = await owner.client.query("select actor_kind, actor_user_id, before, after from audit_log where entity_id = $1 and action = 'deal.resolve_dispute'", [dealId]);
    expect(audit.rows[0]).toMatchObject({ actor_kind: "user", actor_user_id: FOUNDER_USER, before: { status: "disputed" }, after: { status: "completed_unacknowledged", resolved_by: "founder" } });
  });

  it("a deal that is not disputed is refused and writes nothing", async () => {
    const { result, state } = await run("paid_marked", CREATOR_USER, "creator", "completed");
    expect(result).toMatchObject({ ok: false, code: "state_conflict" });
    expect(state).toEqual({ status: "paid_marked", audits: 0 });
  });

  it("a stranger gets not_found and nothing changes", async () => {
    const { result, state } = await run("disputed", "99999999-9999-4999-8999-999999999990", "creator", "completed");
    expect(result).toMatchObject({ ok: false, code: "not_found" });
    expect(state).toEqual({ status: "disputed", audits: 0 });
  });

  it("two resolutions racing: exactly one applies, one audit row", async () => {
    const { dealId } = await seedDeal({ confirmBy: NOW, status: "disputed" });
    const service = createDealService({ repo: createDrizzleDealRepository(app.db), now: () => NOW, newId: () => crypto.randomUUID(), randomSuffix: () => "x" });
    const results = await Promise.all([service.resolveDispute(CREATOR_USER, dealId, "r1"), service.resolveDispute(FOUNDER_USER, dealId, "r2")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const audits = await owner.client.query("select count(*)::int as n from audit_log where entity_id = $1 and action = 'deal.resolve_dispute'", [dealId]);
    expect(audits.rows[0].n).toBe(1);
  });
});
