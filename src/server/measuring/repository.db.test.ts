import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import { hashTerms } from "@/server/domain/terms-hash";
import type { Terms } from "@/server/domain/settlement/types";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleMeasuringRepository } from "@/server/measuring/repository.drizzle";
import { createMeasuringStart } from "@/server/measuring/run";
import { createDrizzleStatementRunRepository } from "@/server/statements/repository.drizzle";
import { createStatementRun } from "@/server/statements/run";

// Real Postgres, as bp_app. The SQL of the start-measuring step: which deals are picked, what one
// move writes (status, settle_after, one audit row), that it is all-or-nothing, that a second or an
// overlapping tick moves nothing twice, and that the statement run takes the deal on from there.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = new Date("2026-12-08T12:00:00.000Z");
const MEASUREMENT_DAYS = 14;
const posted = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * DAY);

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const terms: Terms = {
  currency: "USD",
  deliverablesTotal: 2,
  baseCents: 20_000,
  totalCapCents: 60_000,
  bonus: { capCents: 30_000, views: { mode: "per_deliverable", minViewsGate: 100, tiers: [{ thresholdViews: 1_000, amountCents: 5_000 }] } },
};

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

type Spec = { status: string; postedDaysAgo: number | null };

async function seedDeal(deliverables: Spec[], status = "active") {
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
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14)`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, status, JSON.stringify(terms), hashTerms(terms), MEASUREMENT_DAYS],
  );
  let seq = 0;
  const deliverableIds: string[] = [];
  for (const spec of deliverables) {
    const deliverableId = id();
    deliverableIds.push(deliverableId);
    await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at, status, first_posted_at) values ($1, $2, $3, 'Video', $4, $5, $6)", [
      deliverableId,
      dealId,
      ++seq,
      posted(30),
      spec.status,
      spec.postedDaysAgo === null ? null : posted(spec.postedDaysAgo),
    ]);
  }
  return { dealId, deliverableIds };
}

const step = () => createMeasuringStart({ repo: createDrizzleMeasuringRepository(app.db) });
const input = (now = NOW) => ({ now, limit: 50, requestId: "tick-req" });
const dealState = async (dealId: string) => (await owner.client.query("select status, settle_after from deals where id = $1", [dealId])).rows[0];
const auditsOf = async (dealId: string) => (await owner.client.query("select action, actor_kind, before, after, request_id from audit_log where entity_id = $1", [dealId])).rows;

describe("start measuring (SQL as bp_app)", () => {
  it("moves an all-terminal deal to measuring, sets settle_after to the last approved window end, and writes one audit row", async () => {
    const { dealId } = await seedDeal([
      { status: "approved", postedDaysAgo: 20 },
      { status: "approved", postedDaysAgo: 9 },
      { status: "rejected", postedDaysAgo: 1 },
    ]);
    expect(await step().run(input())).toBe(1);
    const state = await dealState(dealId);
    expect(state.status).toBe("measuring");
    expect(new Date(state.settle_after).toISOString()).toBe(new Date(posted(9).getTime() + MEASUREMENT_DAYS * DAY).toISOString());
    const audits = await auditsOf(dealId);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ action: "deal.transition", actor_kind: "system", request_id: "tick-req", before: { status: "active" } });
    expect(audits[0].after).toMatchObject({ status: "measuring", event: "deliverables_finished" });
  });

  it("leaves a deal alone while any deliverable is not terminal, and one with no deliverables", async () => {
    const waiting = await seedDeal([{ status: "approved", postedDaysAgo: 20 }, { status: "posted", postedDaysAgo: 1 }]);
    const pending = await seedDeal([{ status: "approved", postedDaysAgo: 20 }, { status: "fix_requested", postedDaysAgo: 2 }]);
    const empty = await seedDeal([]);
    expect(await step().run(input())).toBe(0);
    for (const { dealId } of [waiting, pending, empty]) {
      expect((await dealState(dealId)).status).toBe("active");
      expect((await dealState(dealId)).settle_after).toBeNull();
      expect(await auditsOf(dealId)).toEqual([]);
    }
  });

  it("leaves an all-lapsed or all-cancelled deal to the lapse edge, and ignores deals in other states", async () => {
    const lapsed = await seedDeal([{ status: "lapsed", postedDaysAgo: null }, { status: "cancelled", postedDaysAgo: null }]);
    const other = await seedDeal([{ status: "approved", postedDaysAgo: 20 }], "awaiting_confirmation");
    expect(await step().run(input())).toBe(0);
    expect((await dealState(lapsed.dealId)).status).toBe("active");
    expect((await dealState(other.dealId)).status).toBe("awaiting_confirmation");
  });

  it("a deal with nothing approved gets settle_after = now", async () => {
    const { dealId } = await seedDeal([{ status: "rejected", postedDaysAgo: 3 }, { status: "lapsed", postedDaysAgo: null }]);
    expect(await step().run(input())).toBe(1);
    expect(new Date((await dealState(dealId)).settle_after).toISOString()).toBe(NOW.toISOString());
  });

  it("window boundary: the deal measures at once but settle_after is the end of the window, so the run waits for end + 48 h", async () => {
    // First post exactly 14 days ago: the window ends now. Nothing is issued before now + the grace.
    const { dealId } = await seedDeal([{ status: "approved", postedDaysAgo: MEASUREMENT_DAYS }, { status: "approved", postedDaysAgo: MEASUREMENT_DAYS }]);
    await step().run(input());
    expect(new Date((await dealState(dealId)).settle_after).toISOString()).toBe(NOW.toISOString());
    const statements = createStatementRun({ repo: createDrizzleStatementRunRepository(app.db), newSettlementId: () => crypto.randomUUID() });
    const justBefore = new Date(NOW.getTime() + LATE_EVENT_GRACE_HOURS * HOUR - 60_000);
    expect(await statements.run("measuring", { now: justBefore, limit: 50, requestId: "r" })).toEqual({ lapsed: 0, routed: 0, issued: 0, blocked: 0 });
    expect((await dealState(dealId)).status).toBe("measuring");
    const atGrace = new Date(NOW.getTime() + LATE_EVENT_GRACE_HOURS * HOUR);
    expect(await statements.run("measuring", { now: atGrace, limit: 50, requestId: "r" })).toMatchObject({ issued: 1 });
    expect((await dealState(dealId)).status).toBe("statement_issued");
  });

  it("is idempotent: a second tick, and two ticks at once, move the deal and write its audit row exactly once", async () => {
    const { dealId } = await seedDeal([{ status: "approved", postedDaysAgo: 20 }, { status: "approved", postedDaysAgo: 20 }]);
    const results = await Promise.all([step().run(input()), step().run(input())]);
    expect(results.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(await step().run(input(new Date(NOW.getTime() + 300_000)))).toBe(0);
    expect(await auditsOf(dealId)).toHaveLength(1);
    expect((await dealState(dealId)).status).toBe("measuring");
  });

  it("many deals, many simultaneous ticks: every deal moves once and has one audit row", async () => {
    const deals = [];
    for (let i = 0; i < 6; i += 1) deals.push(await seedDeal([{ status: "approved", postedDaysAgo: 20 + i }]));
    const results = await Promise.all([step().run(input()), step().run(input()), step().run(input()), step().run(input())]);
    expect(results.reduce((sum, count) => sum + count, 0)).toBe(6);
    for (const { dealId } of deals) expect(await auditsOf(dealId)).toHaveLength(1);
  });

  it("a deliverable that turns non-terminal between the read and the write blocks the move (guard in the one statement)", async () => {
    const { dealId, deliverableIds } = await seedDeal([{ status: "approved", postedDaysAgo: 20 }, { status: "approved", postedDaysAgo: 20 }]);
    await owner.client.query("update deliverables set status = 'posted' where id = $1", [deliverableIds[1]]);
    const moved = await createDrizzleMeasuringRepository(app.db).start({
      dealId,
      from: "active",
      to: "measuring",
      terminalStatuses: ["approved", "rejected", "lapsed", "cancelled"],
      settleAfter: NOW,
      requestId: "r",
    });
    expect(moved).toBe(false);
    expect((await dealState(dealId)).status).toBe("active");
    expect(await auditsOf(dealId)).toEqual([]);
  });

  it("respects the batch limit and picks the oldest accepted deal first", async () => {
    const first = await seedDeal([{ status: "approved", postedDaysAgo: 20 }]);
    const second = await seedDeal([{ status: "approved", postedDaysAgo: 20 }]);
    await owner.client.query("update deals set accepted_at = $1 where id = $2", [posted(10), second.dealId]);
    await owner.client.query("update deals set accepted_at = $1 where id = $2", [posted(5), first.dealId]);
    expect(await step().run({ ...input(), limit: 1 })).toBe(1);
    expect((await dealState(second.dealId)).status).toBe("measuring");
    expect((await dealState(first.dealId)).status).toBe("active");
  });
});
