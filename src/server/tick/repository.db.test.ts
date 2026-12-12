import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleDealRepository } from "@/server/deals/repository.drizzle";
import { createDrizzleDeliverableRepository } from "@/server/deliverables/repository.drizzle";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleTickRepository } from "@/server/tick/repository.drizzle";
import { createTickService } from "@/server/tick/service";

// Real Postgres, as bp_app. The SQL of the tick: which rows are due, what each step writes, that a
// second run finds nothing, and that two overlapping runs never handle the same row.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-05T12:00:00.000Z");
const DAY = 86_400_000;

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

async function seedOffer(options: { status?: string; endsAt: Date | null; extensionUsed?: boolean; slotsTotal?: number; slotsFilled?: number }) {
  const offerId = id();
  await owner.db.insert(offers).values(
    makeOfferRow({
      id: offerId,
      slug: `offer-${n}`,
      status: options.status ?? "live",
      listingEndsAt: options.endsAt,
      extensionUsed: options.extensionUsed ?? false,
      slotsTotal: options.slotsTotal ?? 1,
      slotsFilled: options.slotsFilled ?? 0,
    }),
  );
  return offerId;
}

async function seedApplication(offerId: string, createdAt: Date, status = "submitted", handle?: string) {
  const creatorId = handle ? id() : CREATOR;
  if (handle) {
    const userId = id();
    await owner.client.query("insert into users (id, email) values ($1, $2)", [userId, `${handle}@example.com`]);
    await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, $3, 'C')", [creatorId, userId, handle]);
  }
  const applicationId = id();
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status, created_at) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', $4, $5)",
    [applicationId, offerId, creatorId, status, createdAt],
  );
  return applicationId;
}

const repo = () => createDrizzleTickRepository(app.db);

describe("application auto-close (T1)", () => {
  it("closes only submitted applications older than the cutoff, with a founder reliability event and an audit row each", async () => {
    const offerId = await seedOffer({ endsAt: new Date(NOW.getTime() + 20 * DAY) });
    const old = await seedApplication(offerId, new Date(NOW.getTime() - 8 * DAY), "submitted", "old-one");
    const fresh = await seedApplication(offerId, new Date(NOW.getTime() - 6 * DAY), "submitted", "fresh-one");
    const decided = await seedApplication(offerId, new Date(NOW.getTime() - 9 * DAY), "declined", "decided-one");
    const closed = await repo().autoCloseApplications({
      from: "submitted",
      to: "auto_closed",
      cutoff: new Date(NOW.getTime() - 7 * DAY),
      now: NOW,
      limit: 50,
      requestId: "tick-1",
    });
    expect(closed).toContain(old);
    expect(closed).not.toContain(fresh);
    expect(closed).not.toContain(decided);
    const rows = await owner.client.query("select id, status, decided_at from applications where id = any($1)", [[old, fresh, decided]]);
    const byId = Object.fromEntries(rows.rows.map((row) => [row.id, row]));
    expect(byId[old]).toMatchObject({ status: "auto_closed" });
    expect(byId[old].decided_at).toEqual(NOW);
    expect(byId[fresh].status).toBe("submitted");
    expect(byId[decided].status).toBe("declined");
    const events = await owner.client.query("select subject_type, subject_id, kind, deal_id from reliability_events where kind = 'no_response_7d'");
    expect(events.rows).toEqual([{ subject_type: "founder", subject_id: USER_A, kind: "no_response_7d", deal_id: null }]);
    const audit = await owner.client.query("select actor_kind, actor_user_id from audit_log where entity_id = $1 and action = 'application.transition'", [old]);
    expect(audit.rows).toEqual([{ actor_kind: "system", actor_user_id: null }]);
  });

  it("a second run finds nothing and writes no second event", async () => {
    const before = await owner.client.query("select count(*)::int as n from reliability_events");
    const again = await repo().autoCloseApplications({ from: "submitted", to: "auto_closed", cutoff: new Date(NOW.getTime() - 7 * DAY), now: NOW, limit: 50, requestId: "tick-2" });
    expect(again.filter((applicationId) => applicationId.startsWith("00000000"))).toEqual([]);
    const after = await owner.client.query("select count(*)::int as n from reliability_events");
    expect(after.rows[0].n).toBe(before.rows[0].n);
  });

  it("two overlapping runs close each application exactly once (SKIP LOCKED)", async () => {
    const offerId = await seedOffer({ endsAt: new Date(NOW.getTime() + 20 * DAY) });
    const ids: string[] = [];
    for (let index = 0; index < 6; index += 1) ids.push(await seedApplication(offerId, new Date(NOW.getTime() - 10 * DAY), "submitted", `race-${index}`));
    const run = (requestId: string) =>
      createDrizzleTickRepository(app.db).autoCloseApplications({ from: "submitted", to: "auto_closed", cutoff: new Date(NOW.getTime() - 7 * DAY), now: NOW, limit: 50, requestId });
    const [one, two] = await Promise.all([run("race-a"), run("race-b")]);
    const mine = [...one, ...two].filter((applicationId) => ids.includes(applicationId));
    expect(mine.sort()).toEqual([...ids].sort());
    const events = await owner.client.query(
      "select count(*)::int as n from audit_log where entity_id = any($1) and action = 'application.transition'",
      [ids],
    );
    expect(events.rows[0].n).toBe(6);
  });

  it("respects the batch limit and leaves the rest for the next tick", async () => {
    const offerId = await seedOffer({ endsAt: new Date(NOW.getTime() + 20 * DAY) });
    const ids: string[] = [];
    for (let index = 0; index < 3; index += 1) ids.push(await seedApplication(offerId, new Date(NOW.getTime() - 10 * DAY), "submitted", `batch-${index}`));
    const change = { from: "submitted", to: "auto_closed", cutoff: new Date(NOW.getTime() - 7 * DAY), now: NOW, limit: 2, requestId: "batch" };
    expect((await repo().autoCloseApplications(change)).filter((applicationId) => ids.includes(applicationId))).toHaveLength(2);
    expect((await repo().autoCloseApplications(change)).filter((applicationId) => ids.includes(applicationId))).toHaveLength(1);
  });
});

describe("offer expiry and extension (T13)", () => {
  it("extends a live offer with no applications once, by the given time, and never again", async () => {
    const endsAt = new Date(NOW.getTime() - DAY);
    const offerId = await seedOffer({ endsAt });
    const change = { from: "live", now: NOW, extendMs: 30 * DAY, limit: 50, requestId: "ext" };
    expect(await repo().extendOffers(change)).toContain(offerId);
    const row = await owner.client.query("select listing_ends_at, extension_used, status from offers where id = $1", [offerId]);
    expect(row.rows[0].listing_ends_at).toEqual(new Date(endsAt.getTime() + 30 * DAY));
    expect(row.rows[0]).toMatchObject({ extension_used: true, status: "live" });
    expect(await repo().extendOffers(change)).not.toContain(offerId);
  });

  it("does not extend an offer that has an application, or one not yet at its end, or a paused one", async () => {
    const withApplication = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY) });
    await seedApplication(withApplication, new Date(NOW.getTime() - 2 * DAY), "submitted", "has-app-1");
    const notYet = await seedOffer({ endsAt: new Date(NOW.getTime() + DAY) });
    const paused = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY), status: "paused" });
    const extended = await repo().extendOffers({ from: "live", now: NOW, extendMs: 30 * DAY, limit: 50, requestId: "ext-2" });
    for (const offerId of [withApplication, notYet, paused]) expect(extended).not.toContain(offerId);
  });

  it("expires live and filled offers at their end when they have an application or used the extension", async () => {
    const withApplication = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY) });
    await seedApplication(withApplication, new Date(NOW.getTime() - 2 * DAY), "submitted", "has-app-2");
    const extendedBefore = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY), extensionUsed: true });
    const filled = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY), status: "filled", extensionUsed: true, slotsFilled: 1 });
    const expired = await repo().expireOffers({ from: ["live", "filled"], to: "expired", now: NOW, limit: 50, requestId: "exp" });
    for (const offerId of [withApplication, extendedBefore, filled]) expect(expired).toContain(offerId);
    const rows = await owner.client.query("select status from offers where id = any($1)", [[withApplication, extendedBefore, filled]]);
    expect(rows.rows.map((row) => row.status)).toEqual(["expired", "expired", "expired"]);
    const audit = await owner.client.query("select before, after from audit_log where entity_id = $1 and action = 'offer.transition'", [filled]);
    expect(audit.rows).toEqual([{ before: { status: "filled" }, after: { status: "expired" } }]);
  });

  it("does not expire an offer with no application and an unused extension: it is extended instead", async () => {
    const offerId = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY) });
    const expired = await repo().expireOffers({ from: ["live", "filled"], to: "expired", now: NOW, limit: 50, requestId: "exp-2" });
    expect(expired).not.toContain(offerId);
    const extended = await repo().extendOffers({ from: "live", now: NOW, extendMs: 30 * DAY, limit: 50, requestId: "ext-3" });
    expect(extended).toContain(offerId);
  });

  it("a paused, closed or already expired offer is never expired, and an offer with no end date is left alone", async () => {
    const paused = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY), status: "paused", extensionUsed: true });
    const closed = await seedOffer({ endsAt: new Date(NOW.getTime() - DAY), status: "closed", extensionUsed: true });
    const noEnd = await seedOffer({ endsAt: null, extensionUsed: true });
    const expired = await repo().expireOffers({ from: ["live", "filled"], to: "expired", now: NOW, limit: 50, requestId: "exp-3" });
    for (const offerId of [paused, closed, noEnd]) expect(expired).not.toContain(offerId);
  });
});

describe("the whole tick against a real database", () => {
  it("runs every step, reports counts, and a second run reports zeros", async () => {
    const stale = await seedOffer({ endsAt: new Date(NOW.getTime() + 20 * DAY) });
    const application = await seedApplication(stale, new Date(NOW.getTime() - 9 * DAY), "submitted", "full-run");
    const service = createTickService({
      repo: repo(),
      deals: createDrizzleDealRepository(app.db),
      deliverables: createDrizzleDeliverableRepository(app.db),
      clock: { now: () => NOW, elapsedMs: () => 0 },
      newRequestId: () => "full-run",
    });
    const first = await service.run();
    expect(first.complete).toBe(true);
    const closed = first.steps.find((step) => step.step === "application_auto_close");
    expect(closed?.status === "done" && closed.count).toBeGreaterThanOrEqual(1);
    const status = await owner.client.query("select status from applications where id = $1", [application]);
    expect(status.rows[0].status).toBe("auto_closed");
    const second = await service.run();
    expect(second.steps.map((step) => (step.status === "done" ? step.count : -1))).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
