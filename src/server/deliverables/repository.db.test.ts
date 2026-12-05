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
