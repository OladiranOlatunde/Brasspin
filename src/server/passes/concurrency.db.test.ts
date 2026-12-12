import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { FOUNDING_ANNUAL_MAX_DEALS, FOUNDING_ANNUAL_SEATS } from "@/config/constants";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { newInviteToken } from "@/server/invites/token";
import { makeOfferRow, makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// Real Postgres as bp_app, one connection per racer: the 30-deal limit of the Founding Annual Pass (ADR-039)
// and its seats (ADR-035 section 2.6) hold under simultaneous requests.

const RACERS = 8;
const NOW = new Date("2026-12-05T12:00:00.000Z");
const YEAR_MS = 300 * 86_400_000;
let database: TestDatabase;
let owner: Connection;
let racers: Connection[] = [];
let ids = 0;
const newId = () => `99999999-9999-4999-8999-${String(++ids).padStart(12, "0")}`;
const uuidN = (n: number, prefix: string) => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const checkout: CheckoutClient = { create: async () => ({ checkoutId: `co_${++ids}`, url: "https://pay.example.com/c" }) };

const passService = (c: Connection) =>
  createPassService({
    repo: createDrizzlePassRepository(c.db),
    checkout,
    products: { campaign: "prod_c", founding: "prod_f" },
    appOrigin: "https://app.example.com",
    now: () => NOW,
    newId,
  });
const inviteService = (c: Connection) =>
  createInviteService({
    repo: createDrizzleInviteRepository(c.db),
    passes: passService(c),
    now: () => NOW,
    newId,
    newToken: newInviteToken,
    hashSecret: "x".repeat(40),
    randomSuffix: () => "abcd",
  });

async function addFounder(n: number): Promise<{ userId: string; startupId: string }> {
  const userId = uuidN(n, "b");
  const startupId = uuidN(n, "c");
  await owner.db.insert(users).values({ id: userId, email: `f${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `s${n}`, name: `S${n}` }));
  return { userId, startupId };
}

async function activeAnnual(passId: string, startupId: string, seat: number): Promise<void> {
  await owner.client.query(
    `insert into passes (id, startup_id, kind, status, amount_cents, deal_limit, founding_seat_number, starts_at, ends_at, paid_at)
     values ($1, $2, 'founding_annual', 'active', 19900, $3, $4, $5, $6, $5)`,
    [passId, startupId, FOUNDING_ANNUAL_MAX_DEALS, seat, NOW, new Date(NOW.getTime() + YEAR_MS)],
  );
}

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  racers = await Promise.all(Array.from({ length: RACERS }, () => database.app()));
});
afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await owner?.close();
  await database?.drop();
});

describe("30-deal limit under simultaneous invites", () => {
  it("with 29 counted deals, simultaneous invites: exactly one is sent, the rest are 402, and the count never passes 30", async () => {
    const founder = await addFounder(1);
    const offerId = uuidN(1, "e");
    await owner.db.insert(offers).values(makeOfferRow({ id: offerId, startupId: founder.startupId, slug: "race-1", status: "live", slotsTotal: 10 }));
    await activeAnnual(uuidN(1, "d"), founder.startupId, 1);
    await owner.db.insert(users).values({ id: uuidN(1, "9"), email: "creator-race@example.com" });
    await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'race-creator', 'Race Creator')", [uuidN(1, "f"), uuidN(1, "9")]);
    for (let i = 0; i < FOUNDING_ANNUAL_MAX_DEALS - 1; i += 1) {
      await owner.client.query(
        `insert into deals (id, offer_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode, created_at)
         values ($1, $2, $3, $4, 'active', '{}'::jsonb, 'hash', 14, 14, 'wrapper', $5)`,
        [uuidN(i + 1, "7"), offerId, founder.startupId, uuidN(1, "f"), NOW],
      );
    }

    const results = await Promise.all(
      racers.map((c, i) => inviteService(c).createInvite(founder.userId, offerId, { email: `invitee${i}@example.com`, note: null, promo_code: null }, `race-${i}`)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results.filter((x) => !x.ok)) expect(!r.ok && r.code).toBe("payment_required");
    const held = (
      await owner.client.query(
        `select (select count(*) from deals where startup_id = $1) + (select count(*) from deal_invites where startup_id = $1 and status = 'pending') as n`,
        [founder.startupId],
      )
    ).rows[0].n;
    expect(Number(held)).toBe(FOUNDING_ANNUAL_MAX_DEALS);
  });
});

describe("the last Founding Annual seat", () => {
  it("with all but one seat sold, simultaneous claims: exactly one wins and seat numbers stay 1 to the seat count", async () => {
    for (let n = 2; n < FOUNDING_ANNUAL_SEATS; n += 1) {
      const f = await addFounder(100 + n);
      await activeAnnual(uuidN(100 + n, "d"), f.startupId, n);
    }
    const claimants = await Promise.all(Array.from({ length: RACERS }, (_, i) => addFounder(200 + i)));
    const results = await Promise.all(claimants.map((f, i) => passService(racers[i]!).startCheckout(f.userId, "founding_annual", `seat-${i}`)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results.filter((x) => !x.ok)) expect(!r.ok && r.code).toBe("state_conflict");
    const seats = (await owner.client.query("select founding_seat_number n from passes where kind = 'founding_annual' and status in ('pending_payment','active') order by 1")).rows.map((r) => r.n);
    expect(seats).toEqual(Array.from({ length: FOUNDING_ANNUAL_SEATS }, (_, i) => i + 1));
  });
});

describe("accepting at the 30-deal limit", () => {
  it("28 deals plus 2 pending invites hold 30: simultaneous accepts of both tokens make exactly 2 deals, never more than 30", async () => {
    const founder = await addFounder(300);
    const offerId = uuidN(300, "e");
    await owner.db.insert(offers).values(makeOfferRow({ id: offerId, startupId: founder.startupId, slug: "race-300", status: "live", slotsTotal: 10 }));
    await activeAnnual(uuidN(300, "d"), founder.startupId, 30);
    await owner.db.insert(users).values({ id: uuidN(300, "9"), email: "creator-acc@example.com" });
    await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'acc-creator', 'Acc Creator')", [uuidN(300, "f"), uuidN(300, "9")]);
    for (let i = 0; i < FOUNDING_ANNUAL_MAX_DEALS - 2; i += 1) {
      await owner.client.query(
        `insert into deals (id, offer_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode, created_at)
         values ($1, $2, $3, $4, 'active', '{}'::jsonb, 'hash', 14, 14, 'wrapper', $5)`,
        [uuidN(300 + i, "6"), offerId, founder.startupId, uuidN(300, "f"), NOW],
      );
    }
    const tokens: string[] = [];
    const service = (c: Connection) =>
      createInviteService({
        repo: createDrizzleInviteRepository(c.db),
        passes: passService(c),
        now: () => NOW,
        newId,
        newToken: () => {
          const token = newInviteToken();
          tokens.push(token);
          return token;
        },
        hashSecret: "x".repeat(40),
        randomSuffix: () => "abcd",
      });
    const invitees = [uuidN(301, "9"), uuidN(302, "9")];
    for (const [i, id] of invitees.entries()) {
      await owner.db.insert(users).values({ id, email: `acc${i}@example.com` });
      // Creator profiles exist already: a first-time profile created by two simultaneous accepts of one user is a separate race (see the handover).
      await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, $3, 'Acc')", [uuidN(310 + i, "f"), id, `acc-handle-${i}`]);
      const made = await service(racers[0]!).createInvite(founder.userId, offerId, { email: `acc${i}@example.com`, note: null, promo_code: null }, `acc-${i}`);
      expect(made.ok).toBe(true);
    }
    const input = { display_name: "Acc Creator", adult_attested: true };
    const results = await Promise.all(racers.map((c, i) => service(c).acceptInvite(invitees[i % 2]!, tokens[i % 2]!, input, `acc-${i}`)));
    expect(results.filter((r) => !r.ok).map((r) => (r.ok ? "" : `${r.code}:${r.message}`))).toEqual([]);
    const deals = (await owner.client.query("select count(*)::int n from deals where startup_id = $1", [founder.startupId])).rows[0].n;
    expect(deals).toBe(FOUNDING_ANNUAL_MAX_DEALS);
  });
});
