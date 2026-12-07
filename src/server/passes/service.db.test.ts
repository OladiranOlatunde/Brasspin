import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { FOUNDING_ANNUAL_MAX_DEALS, FOUNDING_ANNUAL_SEATS } from "@/config/constants";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { PASS_CONFIG, type PassConfig } from "@/server/passes/pricing";
import { createPassService } from "@/server/passes/service";

// Real Postgres as bp_app: seats, entitlement, publishing under a pass, and the webhook paths
// (ADR-035, founder-approved). The payment provider is a fake that only hands back ids.

let clock = new Date("2026-12-05T12:00:00.000Z");
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let racers: Connection[] = [];
let ids = 0;
let checkoutNo = 0;
const newId = () => `88888888-8888-4888-8888-${String(++ids).padStart(12, "0")}`;
const checkout: CheckoutClient = {
  create: async () => ({ checkoutId: `co_${++checkoutNo}`, url: `https://pay.example.com/co_${checkoutNo}` }),
};
const uuidN = (n: number, prefix = "a") => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;

const serviceFor = (connection: Connection = app, over: { checkout?: CheckoutClient; config?: PassConfig } = {}) =>
  createPassService({
    repo: createDrizzlePassRepository(connection.db),
    checkout: over.checkout ?? checkout,
    products: { campaign: "prod_c", founding: "prod_f" },
    config: over.config,
    appOrigin: "https://app.example.com",
    now: () => clock,
    newId,
  });

async function addFounder(n: number): Promise<{ userId: string; startupId: string }> {
  const userId = uuidN(n, "b");
  const startupId = uuidN(n, "c");
  await owner.db.insert(users).values({ id: userId, email: `f${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `s${n}`, name: `S${n}` }));
  return { userId, startupId };
}

const orderPaid = (passId: string, orderId: string, amount: number, checkoutId?: string) => ({
  type: "order.paid",
  data: { id: orderId, checkout_id: checkoutId ?? null, subtotal_amount: amount, metadata: { pass_id: passId } },
});
const orderRefunded = (passId: string, orderId: string) => ({ type: "order.refunded", data: { id: orderId, metadata: { pass_id: passId } } });
const statusOf = async (id: string) => (await owner.client.query("select status, founding_seat_number, offer_id from passes where id = $1", [id])).rows[0];

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  racers = await Promise.all(Array.from({ length: 6 }, () => database.app()));
  await owner.db.insert(users).values({ id: USER_A, email: "founder@example.com" });
  await owner.db.insert(startups).values(makeStartup());
});

afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("Campaign Pass: buy, pay, publish, five deals", () => {
  let passId = "";
  it("creates a pending pass with the frozen price and deal limit and an audit row", async () => {
    const result = await serviceFor().startCheckout(USER_A, "campaign", "req-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    passId = result.value.pass.pass_id;
    expect(result.value.checkout_url).toContain("https://");
    const row = (await owner.client.query("select status, amount_cents, deal_limit, polar_checkout_id from passes where id=$1", [passId])).rows[0];
    expect(row).toMatchObject({ status: "pending_payment", amount_cents: 4900, deal_limit: 5 });
    expect(row.polar_checkout_id).toMatch(/^co_/);
    expect((await owner.client.query("select action from audit_log where entity_id=$1", [passId])).rows.map((r) => r.action)).toContain("pass.create");
  });

  it("publishing before payment is 402 with both options and the real seat count", async () => {
    const result = await serviceFor().checkPublish(makeStartup().id, { id: uuidN(7, "d"), slotsTotal: 3 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("payment_required");
    const details = result.details as { reason: string; options: { kind: string; seats_left: number | null }[] };
    expect(details.reason).toBe("no_pass");
    expect(details.options.map((o) => o.kind)).toEqual(["campaign", "founding_annual"]);
    expect(details.options[1]?.seats_left).toBe(FOUNDING_ANNUAL_SEATS);
    expect(JSON.stringify(result)).not.toMatch(/polar/i);
  });

  it("a wrong amount grants nothing and is recorded", async () => {
    const outcome = await serviceFor().handleWebhook("evt-bad", orderPaid(passId, "ord-bad", 100), "req");
    expect(outcome).toBe("rejected");
    expect((await statusOf(passId)).status).toBe("pending_payment");
    expect((await owner.client.query("select action from audit_log where entity_id=$1", [passId])).rows.map((r) => r.action)).toContain("pass.amount_mismatch");
  });

  it("the paid webhook activates it once; a replay and a duplicate delivery change nothing", async () => {
    const service = serviceFor();
    expect(await service.handleWebhook("evt-1", orderPaid(passId, "ord-1", 4900, "co_1"), "req")).toBe("processed");
    expect((await statusOf(passId)).status).toBe("active");
    expect(await service.handleWebhook("evt-1", orderPaid(passId, "ord-1", 4900, "co_1"), "req")).toBe("duplicate");
    // a second event id for the same order
    expect(await service.handleWebhook("evt-1b", orderPaid(passId, "ord-1", 4900, "co_1"), "req")).toBe("processed");
    const grants = await owner.client.query("select count(*)::int n from audit_log where entity_id=$1 and action='pass.grant'", [passId]);
    expect(grants.rows[0].n).toBe(1);
  });

  it("a second, different order for an active pass is flagged as a duplicate payment", async () => {
    expect(await serviceFor().handleWebhook("evt-dup", orderPaid(passId, "ord-2", 4900), "req")).toBe("rejected");
    expect((await owner.client.query("select count(*)::int n from audit_log where entity_id=$1 and action='pass.duplicate_payment'", [passId])).rows[0].n).toBe(1);
  });

  it("a refund of a rejected duplicate payment leaves the pass the first order paid for", async () => {
    expect(await serviceFor().handleWebhook("evt-dup-refund", orderRefunded(passId, "ord-2"), "req")).toBe("processed");
    expect((await statusOf(passId)).status).toBe("active");
    expect((await owner.client.query("select count(*)::int n from audit_log where entity_id=$1 and action='pass.refund_other_order_ignored'", [passId])).rows[0].n).toBe(1);
  });

  it("an offer with more spots than the pass allows is refused at publish; 5 or fewer binds the pass", async () => {
    const service = serviceFor();
    const tooMany = await service.checkPublish(makeStartup().id, { id: uuidN(6, "d"), slotsTotal: 6 });
    expect(!tooMany.ok && tooMany.code).toBe("validation_error");
    await owner.db.insert(offers).values(makeOfferRow({ id: uuidN(1, "d"), slug: "draft-1", status: "draft", slotsTotal: 5 }));
    const entitled = await service.checkPublish(makeStartup().id, { id: uuidN(1, "d"), slotsTotal: 5 });
    expect(entitled.ok && entitled.value.campaignPassId).toBe(passId);
    expect(await service.publishUnderPass({ offerId: uuidN(1, "d"), from: "draft", to: "live", campaignPassId: passId, userId: USER_A, requestId: "r" })).toBe(true);
    const offer = (await owner.client.query("select status, listing_ends_at, is_founding_listing from offers where id=$1", [uuidN(1, "d")])).rows[0];
    expect(offer).toEqual({ status: "live", listing_ends_at: null, is_founding_listing: false });
    expect((await statusOf(passId)).offer_id).toBe(uuidN(1, "d"));
  });

  it("the pass cannot be used for a second launch", async () => {
    await owner.db.insert(offers).values(makeOfferRow({ id: uuidN(2, "d"), slug: "draft-2", status: "draft", slotsTotal: 2 }));
    const second = await serviceFor().checkPublish(makeStartup().id, { id: uuidN(2, "d"), slotsTotal: 2 });
    expect(!second.ok && second.code).toBe("payment_required");
  });

  it("two concurrent publishes of two drafts under one pass: exactly one goes live", async () => {
    const founder = await addFounder(300);
    const made = await serviceFor().startCheckout(founder.userId, "campaign", "r");
    if (!made.ok) throw new Error(made.message);
    const pass = made.value.pass.pass_id;
    expect(await serviceFor().handleWebhook("evt-300", orderPaid(pass, "ord-300", 4900), "r")).toBe("processed");
    const [one, two] = [uuidN(301, "f"), uuidN(302, "f")];
    for (const [id, slug] of [[one, "c-one"], [two, "c-two"]] as const) {
      await owner.db.insert(offers).values(makeOfferRow({ id, startupId: founder.startupId, slug, status: "draft", slotsTotal: 3 }));
    }
    const results = await Promise.all(
      [one, two].map((offerId, i) =>
        serviceFor(racers[i]).publishUnderPass({ offerId, from: "draft", to: "live", campaignPassId: pass, userId: founder.userId, requestId: "r" }),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    const live = await owner.client.query("select count(*)::int n from offers where startup_id=$1 and status='live'", [founder.startupId]);
    expect(live.rows[0].n).toBe(1);
  });

  it("the sixth deal is 402 pass_deals_used; fewer than the limit is allowed", async () => {
    const service = serviceFor();
    const base = { startupId: makeStartup().id, offerId: uuidN(1, "d"), slotsTotal: 5 };
    expect((await service.checkDeal({ ...base, slotsFilled: 4 })).ok).toBe(true);
    const sixth = await service.checkDeal({ ...base, slotsFilled: 5 });
    expect(!sixth.ok && sixth.code).toBe("payment_required");
    expect(!sixth.ok && (sixth.details as { reason: string }).reason).toBe("pass_deals_used");
    // an offer with no pass bound to it
    const other = await service.checkDeal({ startupId: makeStartup().id, offerId: uuidN(2, "d"), slotsTotal: 2, slotsFilled: 0 });
    expect(!other.ok && (other.details as { reason: string }).reason).toBe("no_pass");
  });

  it("a refund pauses the bound offer once and is sticky: an older paid event cannot revive the pass", async () => {
    const service = serviceFor();
    expect(await service.handleWebhook("evt-r", orderRefunded(passId, "ord-1"), "req")).toBe("processed");
    expect((await statusOf(passId)).status).toBe("refunded");
    expect((await owner.client.query("select status from offers where id=$1", [uuidN(1, "d")])).rows[0].status).toBe("paused");
    // out of order: a paid event delivered after the refund
    expect(await service.handleWebhook("evt-late", orderPaid(passId, "ord-1", 4900), "req")).toBe("processed");
    expect((await statusOf(passId)).status).toBe("refunded");
    expect((await owner.client.query("select action from audit_log where entity_id=$1", [passId])).rows.map((r) => r.action)).toContain("pass.paid_after_refund_ignored");
    // the pause is written against the offer too, not only against the pass
    const paused = (await owner.client.query("select after from audit_log where entity_id=$1 and action='offer.transition'", [uuidN(1, "d")])).rows;
    expect(paused.some((r) => r.after.reason === "pass_refunded" && r.after.pass_id === passId)).toBe(true);
  });

  it("a refund that arrives BEFORE the payment leaves the pass refunded", async () => {
    const made = await serviceFor().startCheckout(USER_A, "campaign", "req-2");
    if (!made.ok) throw new Error(made.message);
    const id = made.value.pass.pass_id;
    expect(await serviceFor().handleWebhook("evt-r2", orderRefunded(id, "ord-9"), "req")).toBe("processed");
    expect(await serviceFor().handleWebhook("evt-p2", orderPaid(id, "ord-9", 4900), "req")).toBe("processed");
    expect((await statusOf(id)).status).toBe("refunded");
  });
});

describe("webhook edge cases", () => {
  it("an event for an unknown pass is left unprocessed (unmatched), never invented", async () => {
    const outcome = await serviceFor().handleWebhook("evt-x", orderPaid(uuidN(99, "e"), "ord-x", 4900), "req");
    expect(outcome).toBe("unmatched");
    expect((await owner.client.query("select processed_at from webhook_events where event_id='evt-x'")).rows[0].processed_at).toBeNull();
  });
  it("other event types and unreadable bodies are recorded and ignored", async () => {
    expect(await serviceFor().handleWebhook("evt-y", { type: "customer.created", data: {} }, "req")).toBe("ignored");
    expect(await serviceFor().handleWebhook("evt-z", { nonsense: true }, "req")).toBe("ignored");
  });
});

describe("Founding Annual Pass: seats", () => {
  const founders: { userId: string; startupId: string }[] = [];
  beforeAll(async () => {
    for (let n = 1; n <= FOUNDING_ANNUAL_SEATS + 3; n += 1) founders.push(await addFounder(n));
  });

  it("21 simultaneous reservations: exactly 20 get a seat, numbered 1 to 20, and the 21st is told seats are taken", async () => {
    const results = await Promise.all(
      founders.slice(0, FOUNDING_ANNUAL_SEATS + 1).map((f, i) => serviceFor(racers[i % racers.length]).startCheckout(f.userId, "founding_annual", `r${i}`)),
    );
    const good = results.filter((r) => r.ok);
    const bad = results.filter((r) => !r.ok);
    expect(good).toHaveLength(FOUNDING_ANNUAL_SEATS);
    expect(bad).toHaveLength(1);
    const refusal = bad[0] as { ok: false; details: { reason: string } };
    expect(refusal.details.reason).toBe("seats_taken");
    const seats = (await owner.client.query("select founding_seat_number n from passes where founding_seat_number is not null order by 1")).rows.map((r) => r.n);
    expect(seats).toEqual(Array.from({ length: FOUNDING_ANNUAL_SEATS }, (_, i) => i + 1));
    expect(await serviceFor().seats()).toEqual({ seats_total: FOUNDING_ANNUAL_SEATS, seats_left: 0 });
  });

  it("the same founder cannot hold two annual passes", async () => {
    // ADR-039: the deal limit is stored on the annual pass at purchase, so a later config change cannot alter it.
    const stored = await owner.client.query("select distinct deal_limit from passes where kind = 'founding_annual'");
    expect(stored.rows).toEqual([{ deal_limit: FOUNDING_ANNUAL_MAX_DEALS }]);
    const again = await serviceFor().startCheckout(founders[0]!.userId, "founding_annual", "again");
    expect(!again.ok && (again.details as { reason: string }).reason).toMatch(/pass_already_open|seats_taken/);
  });

  it("an unpaid hold frees its seat after 30 minutes and the seat is sold again", async () => {
    clock = new Date(clock.getTime() + 31 * 60_000);
    const winner = await serviceFor().startCheckout(founders[FOUNDING_ANNUAL_SEATS + 1]!.userId, "founding_annual", "after-hold");
    expect(winner.ok).toBe(true);
    const failed = await owner.client.query("select count(*)::int n from passes where kind='founding_annual' and status='failed'");
    expect(failed.rows[0].n).toBe(FOUNDING_ANNUAL_SEATS);
  });

  it("a payment that arrives after its hold lapsed and the seat was sold is flagged for refund, not granted", async () => {
    // The other 19 seats are held by newer checkouts, so none is left for the founder who paid late.
    for (let n = 101; n < 101 + FOUNDING_ANNUAL_SEATS - 1; n += 1) {
      const founder = await addFounder(n);
      const held = await serviceFor().startCheckout(founder.userId, "founding_annual", `fill-${n}`);
      expect(held.ok).toBe(true);
    }
    expect((await serviceFor().seats()).seats_left).toBe(0);
    const lost = (await owner.client.query("select id from passes where kind='founding_annual' and status='failed' limit 1")).rows[0].id as string;
    const outcome = await serviceFor().handleWebhook("evt-late-seat", orderPaid(lost, "ord-late", 19_900), "req");
    expect(outcome).toBe("rejected");
    expect((await statusOf(lost)).status).toBe("failed");
    expect((await owner.client.query("select count(*)::int n from audit_log where entity_id=$1 and action='pass.refund_due'", [lost])).rows[0].n).toBe(1);
  });

  it("payment activates it for 12 months, sets the founding number, and the tick ends it at the end date", async () => {
    const mine = (await owner.client.query("select id, startup_id, founding_seat_number n from passes where kind='founding_annual' and status='pending_payment' limit 1")).rows[0];
    expect(await serviceFor().handleWebhook("evt-annual", orderPaid(mine.id, "ord-annual", 19_900), "req")).toBe("processed");
    const row = (await owner.client.query("select status, starts_at, ends_at from passes where id=$1", [mine.id])).rows[0];
    expect(row.status).toBe("active");
    expect(new Date(row.ends_at).toISOString()).toBe(new Date(Date.UTC(clock.getUTCFullYear() + 1, clock.getUTCMonth(), clock.getUTCDate(), clock.getUTCHours(), clock.getUTCMinutes())).toISOString());
    expect((await owner.client.query("select founding_partner_number n from startups where id=$1", [mine.startup_id])).rows[0].n).toBe(mine.n);
    // entitled for any offer while active
    expect((await serviceFor().checkDeal({ startupId: mine.startup_id, offerId: uuidN(5, "d"), slotsTotal: 10, slotsFilled: 9 })).ok).toBe(true);
    // 12 months later: ended, new deals are 402, the seat stays taken
    clock = new Date(clock.getTime() + 366 * 86_400_000);
    expect(await serviceFor().reconcile(100, "tick")).toMatchObject({ ended: 1 });
    expect((await statusOf(mine.id)).status).toBe("ended");
    // a refund frees the seat, and the startup gives up its number so the next buyer can have it
    expect(await serviceFor().handleWebhook("evt-annual-refund", orderRefunded(mine.id, "ord-annual"), "req")).toBe("processed");
    expect((await owner.client.query("select founding_partner_number n from startups where id=$1", [mine.startup_id])).rows[0].n).toBeNull();
    const blocked = await serviceFor().checkDeal({ startupId: mine.startup_id, offerId: uuidN(5, "d"), slotsTotal: 10, slotsFilled: 0 });
    expect(!blocked.ok && blocked.code).toBe("payment_required");
    expect((await owner.client.query("select action from audit_log where entity_id=$1", [mine.id])).rows.map((r) => r.action)).toEqual(expect.arrayContaining(["pass.grant", "pass.expire"]));
  });
});

describe("checkout failure", () => {
  it("a provider outage fails the pass and charges nothing; the user is told, not the provider's text", async () => {
    const broken: CheckoutClient = { create: async () => { throw new (await import("@/server/passes/checkout-client")).CheckoutError("boom secret", 500); } };
    const founder = await addFounder(100);
    const result = await serviceFor(app, { checkout: broken }).startCheckout(founder.userId, "campaign", "req");
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toMatch(/boom|secret|polar/i);
    expect((await owner.client.query("select status from passes where startup_id=$1", [founder.startupId])).rows[0].status).toBe("failed");
  });
});

describe("Founding Annual Pass: the deal cap (ADR-039)", () => {
  const DAY_MS = 86_400_000;
  let creatorId = "";
  let sequence = 0;

  async function activeAnnual(n: number, config?: PassConfig): Promise<{ startupId: string; userId: string; passId: string; offerId: string }> {
    const founder = await addFounder(n);
    const started = await serviceFor(app, { config }).startCheckout(founder.userId, "founding_annual", `cap-${n}`);
    if (!started.ok) throw new Error(started.message);
    const passId = started.value.pass.pass_id;
    expect(await serviceFor().handleWebhook(`evt-cap-${n}`, orderPaid(passId, `ord-cap-${n}`, 19_900), "req")).toBe("processed");
    const offerId = uuidN(n, "e");
    await owner.db.insert(offers).values(makeOfferRow({ id: offerId, startupId: founder.startupId, slug: `cap-${n}`, status: "live", slotsTotal: 10 }));
    return { startupId: founder.startupId, userId: founder.userId, passId, offerId };
  }

  async function addDeals(startupId: string, offerId: string, count: number, status = "active"): Promise<string[]> {
    if (creatorId === "") {
      creatorId = uuidN(1, "f");
      await owner.db.insert(users).values({ id: uuidN(1, "9"), email: "creator-cap@example.com" });
      await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'cap-creator', 'Cap Creator')", [creatorId, uuidN(1, "9")]);
    }
    const made: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const id = uuidN(++sequence, "7");
      await owner.client.query(
        `insert into deals (id, offer_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode, created_at)
         values ($1, $2, $3, $4, $5, '{}'::jsonb, 'hash', 14, 14, 'wrapper', $6)`,
        [id, offerId, startupId, creatorId, status, clock],
      );
      made.push(id);
    }
    return made;
  }

  const check = (startupId: string, offerId: string, config?: PassConfig) =>
    serviceFor(app, { config }).checkDeal({ startupId, offerId, slotsTotal: 10, slotsFilled: 0 });

  it("stores 30 on the pass; the 31st deal is a 402 pass_deals_used with the options", async () => {
    expect(FOUNDING_ANNUAL_MAX_DEALS).toBe(30);
    const { startupId, passId, offerId } = await activeAnnual(400);
    expect((await owner.client.query("select deal_limit from passes where id=$1", [passId])).rows[0].deal_limit).toBe(30);
    await addDeals(startupId, offerId, 29);
    expect((await check(startupId, offerId)).ok).toBe(true);
    await addDeals(startupId, offerId, 1);
    const refused = await check(startupId, offerId);
    expect(!refused.ok && refused.code).toBe("payment_required");
    if (!refused.ok) {
      const details = refused.details as { reason: string; options: Array<{ kind: string }> };
      expect(details.reason).toBe("pass_deals_used");
      expect(details.options.map((o) => o.kind)).toEqual(["campaign", "founding_annual"]);
    }
  });

  it("a deal that gave its slot back (cancelled, expired_unconfirmed, lapsed) is not counted", async () => {
    const { startupId, offerId } = await activeAnnual(401);
    await addDeals(startupId, offerId, 27);
    await addDeals(startupId, offerId, 1, "cancelled");
    await addDeals(startupId, offerId, 1, "expired_unconfirmed");
    await addDeals(startupId, offerId, 1, "lapsed");
    expect((await check(startupId, offerId)).ok).toBe(true);
    await addDeals(startupId, offerId, 3);
    expect((await check(startupId, offerId)).ok).toBe(false);
  });

  it("an invite waiting for an answer holds a place, and another founder's deals are not counted", async () => {
    const { startupId, userId, offerId } = await activeAnnual(402);
    const other = await activeAnnual(403);
    await addDeals(other.startupId, other.offerId, 30);
    await addDeals(startupId, offerId, 29);
    expect((await check(startupId, offerId)).ok).toBe(true);
    await owner.client.query(
      `insert into deal_invites (offer_id, startup_id, created_by_user_id, invitee_email, invitee_email_hash, token_hash, status, expires_at, terms_snapshot, terms_hash, last_sent_at, created_at)
       values ($1, $4, $5, 'wait@example.com', 'h', 'tok', 'pending', $2, '{}'::jsonb, 'th', $3, $3)`,
      [offerId, new Date(clock.getTime() + 7 * DAY_MS), clock, startupId, userId],
    );
    expect((await check(startupId, offerId)).ok).toBe(false);
  });

  it("the stored limit survives a config change, in both directions", async () => {
    const small: PassConfig = { ...PASS_CONFIG, annualMaxDeals: 2 };
    const bigger = await activeAnnual(404);
    await addDeals(bigger.startupId, bigger.offerId, 5);
    // The config now says 2, but this pass was sold with 30.
    expect((await check(bigger.startupId, bigger.offerId, small)).ok).toBe(true);

    const smaller = await activeAnnual(405, small);
    expect((await owner.client.query("select deal_limit from passes where id=$1", [smaller.passId])).rows[0].deal_limit).toBe(2);
    await addDeals(smaller.startupId, smaller.offerId, 2);
    // The config is back to 30, but this pass was sold with 2.
    const refused = await check(smaller.startupId, smaller.offerId);
    expect(!refused.ok && refused.code).toBe("payment_required");
  });
});

describe("tick: the pass step (ADR-035 sections 2.6 and 2.7)", () => {
  it("releases a lapsed seat hold on its own, without anyone buying, and counts it", async () => {
    const founder = await addFounder(500);
    const started = await serviceFor().startCheckout(founder.userId, "founding_annual", "hold-500");
    if (!started.ok) throw new Error(started.message);
    const id = started.value.pass.pass_id;
    expect((await serviceFor().reconcile(100, "tick")).released).toBe(0);
    expect((await statusOf(id)).status).toBe("pending_payment");
    clock = new Date(clock.getTime() + 31 * 60_000);
    expect((await serviceFor().reconcile(100, "tick")).released).toBe(1);
    expect(await statusOf(id)).toMatchObject({ status: "failed", founding_seat_number: null });
    expect((await serviceFor().reconcile(100, "tick")).released).toBe(0);
  });
});

describe("operator comp pass", () => {
  it("a Campaign comp pass is active at amount 0, takes the deal limit, publishes an offer, and leaves one operator audit row", async () => {
    const founder = await addFounder(600);
    const granted = await serviceFor().grantComp({ startupId: founder.startupId, kind: "campaign", reason: "Launch partner", requestId: "op-1" });
    expect(granted.ok).toBe(true);
    if (!granted.ok) return;
    expect(granted.value).toMatchObject({ kind: "campaign", status: "active", price_cents: 0, deal_limit: 5, offer_id: null });
    const audit = (await owner.client.query("select actor_kind, actor_user_id, action, after from audit_log where entity_id = $1", [granted.value.pass_id])).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_kind: "operator", actor_user_id: null, action: "pass.comp_grant" });
    expect(audit[0].after).toMatchObject({ amount_cents: 0, reason: "Launch partner", kind: "campaign" });
    // it is an unbound Campaign Pass, so publishing is allowed
    const offerId = uuidN(600, "e");
    await owner.db.insert(offers).values(makeOfferRow({ id: offerId, startupId: founder.startupId, slug: "comp-600", status: "draft", slotsTotal: 3 }));
    expect((await serviceFor().checkPublish(founder.startupId, { id: offerId, slotsTotal: 3 })).ok).toBe(true);
  });

  it("a Founding Annual comp pass takes a seat, sets the founding number, ends in 12 months, and counts toward the seats", async () => {
    const before = await serviceFor().seats();
    const founder = await addFounder(601);
    const granted = await serviceFor().grantComp({ startupId: founder.startupId, kind: "founding_annual", reason: "Advisor", requestId: "op-2" });
    expect(granted.ok).toBe(true);
    if (!granted.ok) return;
    expect(granted.value).toMatchObject({ kind: "founding_annual", status: "active", price_cents: 0, deal_limit: FOUNDING_ANNUAL_MAX_DEALS });
    expect(granted.value.founding_seat_number).not.toBeNull();
    expect((await serviceFor().seats()).seats_left).toBe(before.seats_left - 1);
    expect((await owner.client.query("select founding_partner_number n from startups where id=$1", [founder.startupId])).rows[0].n).toBe(granted.value.founding_seat_number);
    const again = await serviceFor().grantComp({ startupId: founder.startupId, kind: "founding_annual", reason: "Twice", requestId: "op-3" });
    expect(!again.ok && (again.details as { reason: string }).reason).toBe("pass_already_open");
  });

  it("refuses an empty or very long reason and writes nothing", async () => {
    const founder = await addFounder(602);
    for (const reason of ["", "  ", "x".repeat(201)]) {
      const result = await serviceFor().grantComp({ startupId: founder.startupId, kind: "campaign", reason, requestId: "op-4" });
      expect(!result.ok && result.code).toBe("validation_error");
    }
    expect((await owner.client.query("select count(*)::int n from passes where startup_id=$1", [founder.startupId])).rows[0].n).toBe(0);
  });
});
