import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleLiveCheckRepository } from "@/server/youtube/repository.drizzle";

// Real Postgres, as bp_app. The SQL of the YouTube post-live check: which posts are due, and the
// one statement that records a check.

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

async function seed(options: { status?: string; dealStatus?: string; fixRequestedAt?: Date | null; requireDraft?: boolean; disclosure?: boolean } = {}) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  const deliverableId = id();
  await owner.db.insert(offers).values(
    makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", platforms: ["youtube", "tiktok"], requireDraftLink: options.requireDraft ?? false, disclosureRequired: options.disclosure ?? true }),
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

const repo = () => createDrizzleLiveCheckRepository(app.db);
const ID = "dQw4w9WgXcQ";

async function addPost(deliverableId: string, options: { platform?: string; url?: string; postedAt?: Date } = {}) {
  const postId = id();
  await owner.client.query(
    "insert into deliverable_posts (id, deliverable_id, platform, url, posted_at, disclosure_attested) values ($1, $2, $3, $4, $5, true)",
    [postId, deliverableId, options.platform ?? "youtube", options.url ?? `https://youtu.be/${ID}`, options.postedAt ?? new Date(NOW.getTime() - DAY)],
  );
  return postId;
}

const query = (change: Record<string, unknown> = {}) => ({
  deliverableStatuses: ["posted", "fix_requested"],
  dealStatus: "active",
  postedSince: new Date(NOW.getTime() - 7 * DAY),
  recheckBefore: new Date(NOW.getTime() - 6 * 3_600_000),
  limit: 50,
  ...change,
});
const record = (postId: string, deliverableId: string, live: boolean | null, change: Record<string, unknown> = {}) =>
  repo().record({ postId, deliverableId, videoId: ID, live, disclosureFound: live === null ? null : true, reason: live ? "public_and_processed" : "not_public", requestId: "t", checkedAt: new Date(), ...change });
const dueIds = async (change: Record<string, unknown> = {}) => (await repo().listDue(query(change))).map((post) => post.postId);

describe("YouTube live check (SQL as bp_app)", () => {
  it("lists a posted YouTube post, with the offer's disclosure requirement (required for sponsored work)", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    const due = (await repo().listDue(query())).find((post) => post.postId === postId);
    expect(due).toEqual({ postId, deliverableId, url: `https://youtu.be/${ID}`, disclosureRequired: true });
  });

  it("leaves out other platforms, other statuses, an inactive deal and a post older than 7 days", async () => {
    const tiktok = await seed({ status: "posted" });
    const tiktokPost = await addPost(tiktok.deliverableId, { platform: "tiktok", url: "https://www.tiktok.com/@a/video/1" });
    const approved = await seed({ status: "approved" });
    const approvedPost = await addPost(approved.deliverableId);
    const cancelled = await seed({ status: "posted", dealStatus: "cancelled" });
    const cancelledPost = await addPost(cancelled.deliverableId);
    const old = await seed({ status: "posted" });
    const oldPost = await addPost(old.deliverableId, { postedAt: new Date(NOW.getTime() - 8 * DAY) });
    const ids = await dueIds();
    for (const excluded of [tiktokPost, approvedPost, cancelledPost, oldPost]) expect(ids).not.toContain(excluded);
  });

  it("a fix_requested deliverable is checked too", async () => {
    const { deliverableId } = await seed({ status: "fix_requested" });
    const postId = await addPost(deliverableId);
    expect(await dueIds()).toContain(postId);
  });

  it("record writes one system audit row and keeps the video id on the post, once", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    await record(postId, deliverableId, true);
    const post = await owner.client.query("select platform_post_id, live_status, live_checked_at from deliverable_posts where id = $1", [postId]);
    expect(post.rows[0]).toMatchObject({ platform_post_id: ID, live_status: "live" });
    expect(post.rows[0].live_checked_at).toBeInstanceOf(Date);
    const audit = await owner.client.query("select actor_kind, after from audit_log where entity_id = $1 and action = 'deliverable.post_live_checked'", [deliverableId]);
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]).toMatchObject({ actor_kind: "system", after: { post_id: postId, video_id: ID, live: true, disclosure_found: true, reason: "public_and_processed" } });
  });

  it("the status column follows the result: live, not_live, unknown; other platforms stay null", async () => {
    const results: [boolean | null, string][] = [[true, "live"], [false, "not_live"], [null, "unknown"]];
    for (const [live, expected] of results) {
      const { deliverableId } = await seed({ status: "posted" });
      const postId = await addPost(deliverableId);
      await record(postId, deliverableId, live);
      const row = await owner.client.query("select live_status from deliverable_posts where id = $1", [postId]);
      expect(row.rows[0].live_status).toBe(expected);
    }
    const tiktok = await seed({ status: "posted" });
    const other = await addPost(tiktok.deliverableId, { platform: "tiktok", url: "https://www.tiktok.com/@a/video/9" });
    const untouched = await owner.client.query("select live_status, live_checked_at from deliverable_posts where id = $1", [other]);
    expect(untouched.rows[0]).toEqual({ live_status: null, live_checked_at: null });
  });

  it("the database refuses a live_status outside live, not_live, unknown", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    await expect(owner.client.query("update deliverable_posts set live_status = 'maybe' where id = $1", [postId])).rejects.toThrow(/live_status_check/);
  });

  it("a post found live is never listed again", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    await record(postId, deliverableId, true);
    expect(await dueIds({ recheckBefore: new Date(NOW.getTime() + DAY) })).not.toContain(postId);
  });

  it("a post not found live waits for the recheck time, then is listed again", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    await record(postId, deliverableId, false);
    // Checked just now: a cutoff six hours ago leaves it alone.
    expect(await dueIds({ recheckBefore: new Date(Date.now() - 6 * 3_600_000) })).not.toContain(postId);
    // A cutoff in the future means the check is old enough.
    expect(await dueIds({ recheckBefore: new Date(Date.now() + 1000) })).toContain(postId);
  });

  it("an API error (live null) is retried like a not-live result", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId);
    await record(postId, deliverableId, null, { reason: "api_http" });
    expect(await dueIds({ recheckBefore: new Date(Date.now() - 6 * 3_600_000) })).not.toContain(postId);
    expect(await dueIds({ recheckBefore: new Date(Date.now() + 1000) })).toContain(postId);
  });

  it("an empty video id is not stored on the post", async () => {
    const { deliverableId } = await seed({ status: "posted" });
    const postId = await addPost(deliverableId, { url: "https://www.youtube.com/@channel" });
    await record(postId, deliverableId, null, { videoId: "", reason: "not_a_video_link" });
    const post = await owner.client.query("select platform_post_id from deliverable_posts where id = $1", [postId]);
    expect(post.rows[0].platform_post_id).toBeNull();
    const audit = await owner.client.query("select after from audit_log where entity_id = $1 and action = 'deliverable.post_live_checked'", [deliverableId]);
    expect(audit.rows[0].after.video_id).toBeNull();
  });

  it("the limit caps the list, oldest post first", async () => {
    const first = await seed({ status: "posted" });
    const second = await seed({ status: "posted" });
    const early = await addPost(first.deliverableId, { postedAt: new Date(NOW.getTime() - 6 * DAY) });
    await addPost(second.deliverableId, { postedAt: new Date(NOW.getTime() - 5 * DAY + 1000) });
    const ids = await dueIds({ limit: 1 });
    expect(ids).toEqual([early]);
  });
});
