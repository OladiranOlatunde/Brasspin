import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createDrizzleDeliverableRepository } from "@/server/deliverables/repository.drizzle";
import { createDeliverableService } from "@/server/deliverables/service";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";

// Real Postgres, as bp_app. The SQL of the deliverable workflow: each move is gated on the
// deliverable's status and the deal's status, writes its post and audit row together, and the two
// silence jobs pick exactly the due rows.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const NOW = new Date("2026-12-10T12:00:00.000Z");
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

async function seed(options: { status?: string; dealStatus?: string; fixRequestedAt?: Date | null; requireDraft?: boolean } = {}) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  const deliverableId = id();
  await owner.db.insert(offers).values(
    makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", platforms: ["youtube", "tiktok"], requireDraftLink: options.requireDraft ?? false }),
  );
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, $6, '{}'::jsonb, 'hash', 14, 14, 'wrapper')`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, options.dealStatus ?? "active"],
  );
  await owner.client.query(
    "insert into deliverables (id, deal_id, seq, title, due_at, status, fix_requested_at) values ($1, $2, 1, 'Video', $3, $4, $5)",
    [deliverableId, dealId, new Date(NOW.getTime() + 10 * DAY), options.status ?? "pending", options.fixRequestedAt ?? null],
  );
  return { offerId, dealId, deliverableId };
}

const repo = () => createDrizzleDeliverableRepository(app.db);
const service = () => createDeliverableService({ repo: repo(), now: () => NOW, newId: () => crypto.randomUUID() });
const postInput = (change: Record<string, unknown> = {}) => ({
  platform: "youtube" as const,
  url: "https://www.youtube.com/watch?v=abc123",
  disclosure_attested: true,
  ...change,
});

describe("deliverable workflow (SQL as bp_app)", () => {
  it("logs a post: status posted, first_posted_at, one post row and one audit row", async () => {
    const { deliverableId } = await seed();
    const result = await service().logPost(CREATOR_USER, deliverableId, postInput(), "req-post");
    expect(result.ok).toBe(true);
    const state = await owner.client.query(
      `select d.status, d.first_posted_at,
              (select count(*)::int from deliverable_posts where deliverable_id = d.id) as posts,
              (select count(*)::int from audit_log where entity_id = d.id and action = 'deliverable.log_post') as audits
       from deliverables d where d.id = $1`,
      [deliverableId],
    );
    expect(state.rows[0]).toMatchObject({ status: "posted", posts: 1, audits: 1 });
    expect(state.rows[0].first_posted_at).toEqual(NOW);
  });

  it("a cross-post adds a post and keeps the first post time; the same URL again is refused and writes nothing", async () => {
    const { deliverableId } = await seed();
    await service().logPost(CREATOR_USER, deliverableId, postInput(), "r1");
    const later = createDeliverableService({ repo: repo(), now: () => new Date(NOW.getTime() + DAY), newId: () => crypto.randomUUID() });
    expect((await later.logPost(CREATOR_USER, deliverableId, postInput({ platform: "tiktok", url: "https://www.tiktok.com/@a/video/1" }), "r2")).ok).toBe(true);
    const dup = await later.logPost(CREATOR_USER, deliverableId, postInput(), "r3");
    expect(dup.ok).toBe(false);
    const state = await owner.client.query(
      "select d.first_posted_at, (select count(*)::int from deliverable_posts where deliverable_id = d.id) as posts, (select count(*)::int from audit_log where entity_id = d.id) as audits from deliverables d where d.id = $1",
      [deliverableId],
    );
    expect(state.rows[0].first_posted_at).toEqual(NOW);
    expect(state.rows[0].posts).toBe(2);
    expect(state.rows[0].audits).toBe(2);
  });

  it("nothing is written when the deal is not active", async () => {
    const { deliverableId } = await seed({ dealStatus: "cancelled" });
    const changed = await repo().applyChange({
      deliverableId,
      from: "pending",
      to: "posted",
      dealStatus: "active",
      firstPostedAt: NOW,
      post: { id: id(), platform: "youtube", url: "https://youtu.be/x", postedAt: NOW, disclosureAttested: true, ownerVerified: false, refreshIfExists: false },
      audit: { actorUserId: CREATOR_USER, actorKind: "user", action: "deliverable.log_post", detail: {}, requestId: "r" },
    });
    expect(changed).toBe(false);
    const state = await owner.client.query("select status, (select count(*)::int from deliverable_posts where deliverable_id = $1) as posts from deliverables where id = $1", [deliverableId]);
    expect(state.rows[0]).toEqual({ status: "pending", posts: 0 });
  });

  it("two simultaneous posts from pending: exactly one moves the deliverable, and no stray post or audit row is left", async () => {
    const { deliverableId } = await seed();
    const run = (url: string) =>
      repo().applyChange({
        deliverableId,
        from: "pending",
        to: "posted",
        dealStatus: "active",
        firstPostedAt: NOW,
        post: { id: id(), platform: "youtube", url, postedAt: NOW, disclosureAttested: true, ownerVerified: false, refreshIfExists: false },
        audit: { actorUserId: CREATOR_USER, actorKind: "user", action: "deliverable.log_post", detail: {}, requestId: "race" },
      });
    const results = await Promise.all([run("https://youtu.be/a"), run("https://youtu.be/b")]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const state = await owner.client.query(
      "select (select count(*)::int from deliverable_posts where deliverable_id = $1) as posts, (select count(*)::int from audit_log where entity_id = $1) as audits",
      [deliverableId],
    );
    expect(state.rows[0]).toEqual({ posts: 1, audits: 1 });
  });

  it("draft, approve draft, post, ask for a fix, resubmit the same URL (time moves forward), approve", async () => {
    const { deliverableId } = await seed({ requireDraft: true });
    const creator = service();
    expect((await creator.submitDraft(CREATOR_USER, deliverableId, { url: "https://www.loom.com/share/abc" }, "r1")).ok).toBe(true);
    expect((await creator.approveDraft(USER_A, deliverableId, "r2")).ok).toBe(true);
    expect((await creator.logPost(CREATOR_USER, deliverableId, postInput(), "r3")).ok).toBe(true);
    expect((await creator.requestFix(USER_A, deliverableId, "Add the price", "r4")).ok).toBe(true);
    const later = createDeliverableService({ repo: repo(), now: () => new Date(NOW.getTime() + 2 * DAY), newId: () => crypto.randomUUID() });
    expect((await later.resubmit(CREATOR_USER, deliverableId, postInput(), "r5")).ok).toBe(true);
    expect((await creator.requestFix(USER_A, deliverableId, undefined, "r6")).ok).toBe(false);
    expect((await creator.approve(USER_A, deliverableId, "r7")).ok).toBe(true);
    const state = await owner.client.query(
      `select d.status, d.draft_url, d.approved_at is not null as approved, d.fix_requested_at is not null as fixed,
              (select count(*)::int from deliverable_posts where deliverable_id = d.id) as posts,
              (select posted_at from deliverable_posts where deliverable_id = d.id) as posted_at
       from deliverables d where d.id = $1`,
      [deliverableId],
    );
    expect(state.rows[0]).toMatchObject({ status: "approved", draft_url: "https://www.loom.com/share/abc", approved: true, fixed: true, posts: 1 });
    expect(state.rows[0].posted_at).toEqual(new Date(NOW.getTime() + 2 * DAY));
    const note = await owner.client.query("select after from audit_log where entity_id = $1 and action = 'deliverable.request_fix'", [deliverableId]);
    expect(note.rows[0].after).toMatchObject({ status: "fix_requested", note: "Add the price" });
  });
});

describe("silence jobs (SQL as bp_app)", () => {
  const change = (days: number, from: string, to: string, limit = 50) => ({
    from,
    to,
    cutoff: new Date(NOW.getTime() - days * DAY),
    dealStatus: "active",
    now: NOW,
    limit,
    requestId: "tick",
  });

  async function post(deliverableId: string, postedAt: Date, url = `https://youtu.be/${id()}`) {
    await owner.client.query(
      "insert into deliverable_posts (id, deliverable_id, platform, url, posted_at, disclosure_attested) values ($1, $2, 'youtube', $3, $4, true)",
      [id(), deliverableId, url, postedAt],
    );
  }

  it("approves a posted deliverable once its newest post is 3 days old, and not a minute earlier", async () => {
    const due = await seed({ status: "posted" });
    await post(due.deliverableId, new Date(NOW.getTime() - 5 * DAY));
    await post(due.deliverableId, new Date(NOW.getTime() - 3 * DAY));
    const notYet = await seed({ status: "posted" });
    await post(notYet.deliverableId, new Date(NOW.getTime() - 5 * DAY));
    await post(notYet.deliverableId, new Date(NOW.getTime() - 3 * DAY + 60_000));
    const cancelledDeal = await seed({ status: "posted", dealStatus: "cancelled" });
    await post(cancelledDeal.deliverableId, new Date(NOW.getTime() - 9 * DAY));

    const moved = await repo().approveOnSilence(change(3, "posted", "approved"));
    expect(moved).toContain(due.deliverableId);
    expect(moved).not.toContain(notYet.deliverableId);
    expect(moved).not.toContain(cancelledDeal.deliverableId);
    const row = await owner.client.query("select status, approved_at from deliverables where id = $1", [due.deliverableId]);
    expect(row.rows[0].status).toBe("approved");
    expect(row.rows[0].approved_at).toEqual(NOW);
    const audit = await owner.client.query("select actor_kind, actor_user_id from audit_log where entity_id = $1 and action = 'deliverable.approve_on_silence'", [due.deliverableId]);
    expect(audit.rows).toEqual([{ actor_kind: "system", actor_user_id: null }]);
  });

  it("rejects a requested fix left for 3 days, and a second run finds nothing", async () => {
    const due = await seed({ status: "fix_requested", fixRequestedAt: new Date(NOW.getTime() - 3 * DAY) });
    const fresh = await seed({ status: "fix_requested", fixRequestedAt: new Date(NOW.getTime() - 2 * DAY) });
    const first = await repo().rejectOnSilence(change(3, "fix_requested", "rejected"));
    expect(first).toContain(due.deliverableId);
    expect(first).not.toContain(fresh.deliverableId);
    expect(await repo().rejectOnSilence(change(3, "fix_requested", "rejected"))).not.toContain(due.deliverableId);
  });

  it("a deliverable that has a status other than posted is never auto-approved", async () => {
    const pending = await seed({ status: "pending" });
    await post(pending.deliverableId, new Date(NOW.getTime() - 9 * DAY));
    expect(await repo().approveOnSilence(change(3, "posted", "approved"))).not.toContain(pending.deliverableId);
  });

  it("respects the batch limit", async () => {
    const ids: string[] = [];
    for (let index = 0; index < 3; index += 1) {
      const seeded = await seed({ status: "posted" });
      await post(seeded.deliverableId, new Date(NOW.getTime() - 10 * DAY));
      ids.push(seeded.deliverableId);
    }
    const first = (await repo().approveOnSilence(change(3, "posted", "approved", 2))).filter((value) => ids.includes(value));
    const second = (await repo().approveOnSilence(change(3, "posted", "approved", 2))).filter((value) => ids.includes(value));
    expect(first.length + second.length).toBe(3);
    expect(first).toHaveLength(2);
  });
});

describe("extension requests (SQL as bp_app, F-45)", () => {
  const extensionOf = async (deliverableId: string) =>
    (await owner.client.query("select status, requested_days, decided_at from deadline_extensions where deliverable_id = $1", [deliverableId])).rows[0];
  const dueOf = async (deliverableId: string) =>
    (await owner.client.query("select due_at from deliverables where id = $1", [deliverableId])).rows[0].due_at as Date;
  const audits = async (deliverableId: string, like: string) =>
    (await owner.client.query("select actor_kind from audit_log where entity_id = $1 and action like $2", [deliverableId, like])).rows;
  const request = (deliverableId: string, days: number, at = NOW) =>
    repo().requestExtension({
      deliverableId,
      extensionId: id(),
      days,
      now: at,
      eligibleStatuses: ["pending", "draft_submitted", "changes_requested", "draft_approved"],
      dealStatus: "active",
      actorUserId: CREATOR_USER,
      requestId: "r",
    });

  it("stores one request and one audit row; a second changes nothing", async () => {
    const { deliverableId } = await seed();
    expect(await request(deliverableId, 3)).toBe(true);
    expect(await request(deliverableId, 5)).toBe(false);
    expect(await extensionOf(deliverableId)).toMatchObject({ status: "requested", requested_days: 3 });
    expect(await audits(deliverableId, "deliverable.extension_requested")).toHaveLength(1);
  });

  it("two simultaneous requests: exactly one stored", async () => {
    const { deliverableId } = await seed();
    const results = await Promise.all([request(deliverableId, 2), request(deliverableId, 6)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await audits(deliverableId, "deliverable.extension_requested")).toHaveLength(1);
  });

  it("is refused when the due date has passed, the work is posted, or the deal is not active", async () => {
    const late = await seed();
    expect(await request(late.deliverableId, 2, new Date(NOW.getTime() + 11 * DAY))).toBe(false);
    const posted = await seed({ status: "posted" });
    expect(await request(posted.deliverableId, 2)).toBe(false);
    const cancelled = await seed({ dealStatus: "cancelled" });
    expect(await request(cancelled.deliverableId, 2)).toBe(false);
    for (const row of [late, posted, cancelled]) {
      expect(await extensionOf(row.deliverableId)).toBeUndefined();
      expect(await audits(row.deliverableId, "deliverable.extension%")).toHaveLength(0);
    }
  });

  it("the database refuses 0 and 8 days", async () => {
    const { deliverableId } = await seed();
    await expect(request(deliverableId, 8)).rejects.toThrow();
    await expect(request(deliverableId, 0)).rejects.toThrow();
  });

  it("accepting adds the days to due_at once; a repeat or a decline afterwards changes nothing", async () => {
    const { deliverableId } = await seed();
    const before = await dueOf(deliverableId);
    await request(deliverableId, 4);
    const decide = (to: string, grantDays: number) =>
      repo().decideExtension({ deliverableId, from: "requested", to, grantDays, dealStatus: "active", now: NOW, actorUserId: USER_A, requestId: "d" });
    expect(await decide("granted", 4)).toEqual(new Date(before.getTime() + 4 * DAY));
    expect(await decide("granted", 4)).toBeNull();
    expect(await decide("declined", 0)).toBeNull();
    expect(await dueOf(deliverableId)).toEqual(new Date(before.getTime() + 4 * DAY));
    expect(await extensionOf(deliverableId)).toMatchObject({ status: "granted" });
    expect(await audits(deliverableId, "deliverable.extension_granted")).toHaveLength(1);
  });

  it("declining leaves due_at alone", async () => {
    const { deliverableId } = await seed();
    const before = await dueOf(deliverableId);
    await request(deliverableId, 4);
    const due = await repo().decideExtension({ deliverableId, from: "requested", to: "declined", grantDays: 0, dealStatus: "active", now: NOW, actorUserId: USER_A, requestId: "d" });
    expect(due).toEqual(before);
    expect(await extensionOf(deliverableId)).toMatchObject({ status: "declined" });
  });

  it("deciding is refused while the deal is not active", async () => {
    const { deliverableId, dealId } = await seed();
    await request(deliverableId, 4);
    await owner.client.query("update deals set status = 'cancelled' where id = $1", [dealId]);
    const due = await repo().decideExtension({ deliverableId, from: "requested", to: "granted", grantDays: 4, dealStatus: "active", now: NOW, actorUserId: USER_A, requestId: "d" });
    expect(due).toBeNull();
    expect(await extensionOf(deliverableId)).toMatchObject({ status: "requested" });
  });

  it("auto-grant: requests older than the cutoff get min(asked, 3) days, system-audited, no reliability row; newer ones wait", async () => {
    const old5 = await seed();
    const old2 = await seed();
    const fresh = await seed();
    const wrongDeal = await seed({ dealStatus: "cancelled" });
    const longAgo = new Date(NOW.getTime() - 3 * DAY);
    await request(old5.deliverableId, 5, longAgo);
    await request(old2.deliverableId, 2, longAgo);
    await request(fresh.deliverableId, 5, new Date(NOW.getTime() - DAY));
    // The deal went inactive after the request was made.
    await owner.client.query(
      "insert into deadline_extensions (id, deliverable_id, requested_days, status, requested_at) values ($1, $2, 5, 'requested', $3)",
      [id(), wrongDeal.deliverableId, longAgo],
    );
    const dues = { old5: await dueOf(old5.deliverableId), old2: await dueOf(old2.deliverableId), fresh: await dueOf(fresh.deliverableId) };
    const change = {
      from: "requested",
      to: "auto_granted",
      cutoff: new Date(NOW.getTime() - 2 * DAY),
      maxDays: 3,
      dealStatus: "active",
      now: NOW,
      limit: 50,
      requestId: "tick",
    };
    const moved = await repo().autoGrantExtensions(change);
    expect(moved.sort()).toEqual([old5.deliverableId, old2.deliverableId].sort());
    expect(await dueOf(old5.deliverableId)).toEqual(new Date(dues.old5.getTime() + 3 * DAY));
    expect(await dueOf(old2.deliverableId)).toEqual(new Date(dues.old2.getTime() + 2 * DAY));
    expect(await dueOf(fresh.deliverableId)).toEqual(dues.fresh);
    expect(await extensionOf(old5.deliverableId)).toMatchObject({ status: "auto_granted" });
    expect(await extensionOf(fresh.deliverableId)).toMatchObject({ status: "requested" });
    expect(await extensionOf(wrongDeal.deliverableId)).toMatchObject({ status: "requested" });
    expect(await audits(old5.deliverableId, "deliverable.extension_auto_granted")).toEqual([{ actor_kind: "system" }]);
    // Run again: nothing left to do.
    expect(await repo().autoGrantExtensions(change)).toEqual([]);
    expect(await dueOf(old5.deliverableId)).toEqual(new Date(dues.old5.getTime() + 3 * DAY));
    const reliability = await owner.client.query("select count(*)::int as n from reliability_events");
    expect(reliability.rows[0].n).toBe(0);
  });

  it("the limit caps one run, and the rest wait for the next", async () => {
    const rows = [await seed(), await seed(), await seed()];
    for (const row of rows) await request(row.deliverableId, 2, new Date(NOW.getTime() - 3 * DAY));
    const run = () =>
      repo().autoGrantExtensions({ from: "requested", to: "auto_granted", cutoff: new Date(NOW.getTime() - 2 * DAY), maxDays: 3, dealStatus: "active", now: NOW, limit: 2, requestId: "t" });
    const first = await run();
    const second = await run();
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(1);
  });
});
