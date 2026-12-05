import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleTrackingRepository } from "@/server/tracking/repository.drizzle";
import { createTryService } from "@/server/tracking/service";

// Real Postgres, as bp_app. The click path's SQL: the one-join link lookup, and the one-statement
// click insert that decides uniqueness inside the insert (PRD 10.8.1 step 4).

const OFFER = "33333333-3333-4333-8333-333333333333";
const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const APPLICATION = "66666666-6666-4666-8666-666666666666";
const DEAL = "77777777-7777-4777-8777-777777777777";
const DELIVERABLE = "88888888-8888-4888-8888-888888888888";
const SECOND_DELIVERABLE = "88888888-8888-4888-8888-888888888889";
const LINK = "99999999-9999-4999-8999-999999999999";
const REVOKED_LINK = "99999999-9999-4999-8999-999999999998";
const NOW = new Date("2026-12-04T12:00:00.000Z");

let database: TestDatabase;
let owner: Connection;
let app: Connection;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "founder@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER, status: "live" }));
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [APPLICATION, OFFER, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, 'active', '{}'::jsonb, 'hash', 14, 14, 'wrapper')`,
    [DEAL, OFFER, APPLICATION, makeStartup().id, CREATOR],
  );
  await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at) values ($1, $2, 1, 'Video', now())", [DELIVERABLE, DEAL]);
  await owner.client.query(
    "insert into tracking_links (id, deliverable_id, code, destination_url) values ($1, $2, 'abc12345', 'https://acme.example.com/?ref=1')",
    [LINK, DELIVERABLE],
  );
  await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at) values ($1, $2, 2, 'Video 2', now())", [SECOND_DELIVERABLE, DEAL]);
  await owner.client.query(
    "insert into tracking_links (id, deliverable_id, code, destination_url, revoked_at) values ($1, $2, 'revoked1', 'https://acme.example.com/', now())",
    [REVOKED_LINK, SECOND_DELIVERABLE],
  );
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

const click = (overrides: Record<string, unknown> = {}) => ({
  linkId: LINK,
  occurredAt: NOW,
  ipHash: "iphash-1",
  uaClass: "browser",
  dedupeMinutes: 30,
  kind: "outbound_click",
  clickToken: null,
  ...overrides,
});

describe("tracking repository (SQL as bp_app)", () => {
  it("findLinkByCode joins link, deliverable, deal and offer in one query", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    const found = await repo.findLinkByCode("abc12345");
    expect(found).toMatchObject({
      linkId: LINK,
      destinationUrl: "https://acme.example.com/?ref=1",
      revokedAt: null,
      dealStatus: "active",
      linkMode: "wrapper",
      offerSlug: makeOfferRow().slug,
    });
  });

  it("findLinkByCode returns the revoked link with revokedAt set, and null for an unknown code", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    expect((await repo.findLinkByCode("revoked1"))?.revokedAt).toBeInstanceOf(Date);
    expect(await repo.findLinkByCode("nope")).toBeNull();
  });

  it("recordClick marks the first click from an ip unique, and a repeat inside the window not unique", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    await repo.recordClick(click() as never);
    await repo.recordClick(click({ occurredAt: new Date(NOW.getTime() + 60_000) }) as never);
    const rows = await owner.client.query("select is_unique from click_events where link_id = $1 order by occurred_at", [LINK]);
    expect(rows.rows.map((row) => row.is_unique)).toEqual([true, false]);
  });

  it("a click after the window, or from another ip, is unique again", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    await repo.recordClick(click({ occurredAt: new Date(NOW.getTime() + 31 * 60_000) }) as never);
    await repo.recordClick(click({ ipHash: "iphash-2", occurredAt: new Date(NOW.getTime() + 61_000) }) as never);
    const rows = await owner.client.query("select ip_hash, is_unique from click_events where link_id = $1 order by occurred_at", [LINK]);
    expect(rows.rows.map((row) => [row.ip_hash, row.is_unique])).toEqual([
      ["iphash-1", true],
      ["iphash-1", false],
      ["iphash-2", true],
      ["iphash-1", true],
    ]);
  });

  it("bp_app can insert clicks but cannot rewrite them (append-only)", async () => {
    await expect(app.client.query("update click_events set is_unique = true")).rejects.toMatchObject({ code: "42501" });
    await expect(app.client.query("delete from click_events")).rejects.toMatchObject({ code: "42501" });
  });

  it("findWrapperByCode reads the link page in one query; the handle is null until the application carries one (left joins)", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    const record = await repo.findWrapperByCode("abc12345");
    expect(record).toMatchObject({
      linkRevokedAt: null,
      dealStatus: "active",
      linkMode: "wrapper",
      offerStatus: "live",
      ctaLabel: "Try it",
      startupName: "Acme",
      startupWebsiteUrl: "https://acme.example.com",
      creatorDisplayName: "Creator",
      socialPlatform: null,
      socialVerification: null,
    });
  });

  it("findWrapperByCode returns the hook, promo code, demo and the creator's handle verification when set", async () => {
    await owner.client.query(
      "insert into social_accounts (id, creator_id, platform, handle, verification) values ('aaaaaaaa-0000-4000-8000-0000000000a1', $1, 'youtube', 'creator-yt', 'code_verified')",
      [CREATOR],
    );
    await owner.client.query("update applications set social_account_id = 'aaaaaaaa-0000-4000-8000-0000000000a1' where id = $1", [APPLICATION]);
    await owner.client.query("update deals set hook_line = 'My hook', promo_code = 'ALEX20' where id = $1", [DEAL]);
    await owner.client.query(
      "update offers set wrapper_subheadline = 'Sub', demo_video_url = 'https://www.youtube-nocookie.com/embed/x', coupon_text = '20% off', cta_label = 'Try Acme' where id = $1",
      [OFFER],
    );
    const record = await createDrizzleTrackingRepository(app.db).findWrapperByCode("abc12345");
    expect(record).toMatchObject({
      dealHookLine: "My hook",
      promoCode: "ALEX20",
      wrapperSubheadline: "Sub",
      demoVideoUrl: "https://www.youtube-nocookie.com/embed/x",
      couponText: "20% off",
      ctaLabel: "Try Acme",
      socialPlatform: "youtube",
      socialVerification: "code_verified",
    });
  });

  it("findWrapperByCode returns the revoked link (so the page can say so) and null for an unknown code", async () => {
    const repo = createDrizzleTrackingRepository(app.db);
    expect((await repo.findWrapperByCode("revoked1"))?.linkRevokedAt).toBeInstanceOf(Date);
    expect(await repo.findWrapperByCode("nope")).toBeNull();
  });

  it("the whole path, loadWrapper over the real SQL, returns published data without the destination", async () => {
    const service = createTryService({
      repo: createDrizzleTrackingRepository(app.db),
      now: () => NOW,
      randomBytes: (length) => new Uint8Array(length).fill(1),
      hashVisitor: () => "unused",
    });
    const result = await service.loadWrapper("ABC12345");
    expect(result).toMatchObject({
      kind: "wrapper",
      data: { state: "published", code: "abc12345", hook: "My hook", ctaHref: "/try/abc12345/go", creator: { verification: "youtube_verified" } },
    });
    expect(JSON.stringify(result)).not.toContain("?ref=1");
  });
});
