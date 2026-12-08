import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { hashTerms } from "@/server/domain/terms-hash";
import type { Terms } from "@/server/domain/settlement/types";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleLapseRepository } from "@/server/lapse/repository.drizzle";
import { createDealLapse } from "@/server/lapse/run";

// Real Postgres, as bp_app. The SQL of the deal-lapse step: which deals are picked, what one move
// writes (status, one audit row), that it is all-or-nothing, and that a second or an overlapping
// tick moves nothing twice.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const DAY = 24 * 3_600_000;
const NOW = new Date("2026-12-08T12:00:00.000Z");

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const terms: Terms = { currency: "USD", deliverablesTotal: 2, baseCents: 20_000, totalCapCents: 60_000, bonus: { capCents: 30_000 } };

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

// Every test starts with no active deal, so a deal left by an earlier test is never picked up.
beforeEach(async () => {
  await owner.client.query("update deals set status = 'cancelled' where status = 'active'");
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

async function seedDeal(statuses: string[], status = "active") {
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
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, 14, 14)`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, status, JSON.stringify(terms), hashTerms(terms)],
  );
  const deliverableIds: string[] = [];
  let seq = 0;
  for (const itemStatus of statuses) {
    const deliverableId = id();
    deliverableIds.push(deliverableId);
    await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at, status) values ($1, $2, $3, 'Video', $4, $5)", [
      deliverableId,
      dealId,
      ++seq,
      new Date(NOW.getTime() - 30 * DAY),
      itemStatus,
    ]);
  }
  return { dealId, deliverableIds };
}

const step = () => createDealLapse({ repo: createDrizzleLapseRepository(app.db) });
const input = { limit: 50, requestId: "tick-req" };
const statusOf = async (dealId: string) => (await owner.client.query("select status from deals where id = $1", [dealId])).rows[0].status as string;
const auditsOf = async (dealId: string) => (await owner.client.query("select action, actor_kind, before, after, request_id from audit_log where entity_id = $1", [dealId])).rows;

describe("deal lapse (SQL as bp_app)", () => {
  it("lapses an active deal whose deliverables are all lapsed or cancelled and writes one deal.transition audit row", async () => {
    const { dealId } = await seedDeal(["lapsed", "cancelled", "lapsed"]);
    expect(await step().run(input)).toBe(1);
    expect(await statusOf(dealId)).toBe("lapsed");
    const audits = await auditsOf(dealId);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ action: "deal.transition", actor_kind: "system", request_id: "tick-req", before: { status: "active" }, after: { status: "lapsed", event: "lapse" } });
  });

  it("leaves a deal alone when any deliverable is approved, rejected or in progress, when it has none, or when it is not active", async () => {
    const mixed = await Promise.all(
      ["approved", "rejected", "pending", "posted", "fix_requested", "draft_submitted"].map((other) => seedDeal(["lapsed", other])),
    );
    const empty = await seedDeal([]);
    const other = await seedDeal(["lapsed"], "awaiting_confirmation");
    expect(await step().run(input)).toBe(0);
    for (const { dealId } of mixed) expect(await statusOf(dealId)).toBe("active");
    expect(await statusOf(empty.dealId)).toBe("active");
    expect(await statusOf(other.dealId)).toBe("awaiting_confirmation");
    for (const { dealId } of [...mixed, empty, other]) expect(await auditsOf(dealId)).toEqual([]);
  });

  it("is idempotent: a second tick, and two ticks at once, lapse the deal and write its audit row exactly once", async () => {
    const { dealId } = await seedDeal(["lapsed", "cancelled"]);
    const results = await Promise.all([step().run(input), step().run(input)]);
    expect(results.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(await step().run(input)).toBe(0);
    expect(await auditsOf(dealId)).toHaveLength(1);
    expect(await statusOf(dealId)).toBe("lapsed");
  });

  it("many deals, four simultaneous ticks: every deal lapses once and has one audit row", async () => {
    const deals = [];
    for (let i = 0; i < 8; i += 1) deals.push(await seedDeal(i % 2 === 0 ? ["lapsed"] : ["cancelled", "lapsed"]));
    const results = await Promise.all([step().run(input), step().run(input), step().run(input), step().run(input)]);
    expect(results.reduce((sum, count) => sum + count, 0)).toBe(8);
    for (const { dealId } of deals) {
      expect(await auditsOf(dealId)).toHaveLength(1);
      expect(await statusOf(dealId)).toBe("lapsed");
    }
  });

  it("a deliverable that turns non-terminal between the read and the write blocks the move (guard in the one statement)", async () => {
    const { dealId, deliverableIds } = await seedDeal(["lapsed", "lapsed"]);
    const repo = createDrizzleLapseRepository(app.db);
    const [candidate] = (await repo.findCandidates({ status: "active", lapsedOrCancelled: ["lapsed", "cancelled"], limit: 50 })).filter((item) => item.dealId === dealId);
    expect(candidate).toBeDefined();
    await owner.client.query("update deliverables set status = 'posted' where id = $1", [deliverableIds[1]]);
    const moved = await repo.lapse({ dealId, from: "active", to: "lapsed", event: "lapse", lapsedOrCancelled: ["lapsed", "cancelled"], requestId: "r" });
    expect(moved).toBe(false);
    expect(await statusOf(dealId)).toBe("active");
    expect(await auditsOf(dealId)).toEqual([]);
  });

  it("a deliverable approved between the read and the write blocks the move too", async () => {
    const { dealId, deliverableIds } = await seedDeal(["lapsed", "cancelled"]);
    await owner.client.query("update deliverables set status = 'approved' where id = $1", [deliverableIds[0]]);
    expect(await createDrizzleLapseRepository(app.db).lapse({ dealId, from: "active", to: "lapsed", event: "lapse", lapsedOrCancelled: ["lapsed", "cancelled"], requestId: "r" })).toBe(false);
    expect(await statusOf(dealId)).toBe("active");
  });

  it("respects the batch limit and picks the oldest accepted deal first", async () => {
    const first = await seedDeal(["lapsed"]);
    const second = await seedDeal(["lapsed"]);
    await owner.client.query("update deals set accepted_at = $1 where id = $2", [new Date(NOW.getTime() - 10 * DAY), second.dealId]);
    await owner.client.query("update deals set accepted_at = $1 where id = $2", [new Date(NOW.getTime() - 5 * DAY), first.dealId]);
    expect(await step().run({ ...input, limit: 1 })).toBe(1);
    expect(await statusOf(second.dealId)).toBe("lapsed");
    expect(await statusOf(first.dealId)).toBe("active");
  });
});
