import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { INGEST_MAX_BODY_BYTES, INGEST_RATE_LIMIT_PER_MINUTE } from "@/config/constants";
import { offers, pixelSites, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeOfferRow, makeStartup, STARTUP_A, STARTUP_B, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import { countCustomers } from "@/server/ingest/customers";
import { createIngestHandler } from "@/server/ingest/handler";
import { createDrizzleIngestRepository } from "@/server/ingest/repository.drizzle";
import { sealSiteSecret } from "@/server/ingest/secret-box";
import { createIngestService } from "@/server/ingest/service";

// Real Postgres, as bp_app, through the HTTP handler: the whole of POST /api/track/event except the Next.js route
// file. Secrets and keys are built at run time from low-entropy parts.

const KEY = "k".repeat(40);
const SECRET = "s".repeat(40);
const NEW_SECRET = "n".repeat(40);
const SITE = "bp_site_acme0001";
const SITE_B = "bp_site_beta0001";
const NOW = new Date("2026-12-08T12:00:30.000Z");
const UNIX = Math.floor(NOW.getTime() / 1000);
const OFFER = "33333333-3333-4333-8333-333333333333";
const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const APPLICATION = "66666666-6666-4666-8666-666666666666";
const DEAL = "77777777-7777-4777-8777-777777777777";
const DELIVERABLE = "88888888-8888-4888-8888-888888888888";
const LINK = "99999999-9999-4999-8999-999999999999";
const TOKEN = "tok_known_click_0001";
const FIRST_CLICK = new Date("2026-12-08T10:00:00.000Z");
const ORIGIN = "https://acme.example.com";

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let logs: Record<string, unknown>[];
let nowValue = NOW;
let limit: number | undefined;
let counter = 0;

const repo = () => createDrizzleIngestRepository(app.db);
const service = () => createIngestService({ repo: repo(), secretKey: KEY, now: () => nowValue, ...(limit === undefined ? {} : { limitPerMinute: limit }) });
const handler = () => createIngestHandler({ service: service(), log: (entry) => logs.push(entry) });

const sign = (secret: string, timestamp: number, raw: string) => `t=${timestamp},v1=${createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex")}`;
const nextId = () => `evt-${++counter}`;

type Options = { origin?: string | null; signature?: string | "sign" | null; secret?: string; timestamp?: number; contentType?: string; raw?: string };

function request(payload: Record<string, unknown> | null, options: Options = {}): Request {
  const raw = options.raw ?? JSON.stringify(payload);
  const headers: Record<string, string> = { "content-type": options.contentType ?? "application/json" };
  if (options.origin) headers.origin = options.origin;
  if (options.signature === "sign") headers["x-bd-signature"] = sign(options.secret ?? SECRET, options.timestamp ?? UNIX, raw);
  else if (typeof options.signature === "string") headers["x-bd-signature"] = options.signature;
  return new Request("https://app.test/api/track/event", { method: "POST", headers, body: raw });
}

const event = (overrides: Record<string, unknown> = {}) => ({ site: SITE, ref: TOKEN, type: "signup", event_id: nextId(), ...overrides });
const pixel = (overrides: Record<string, unknown> = {}, options: Options = {}) => request(event(overrides), { origin: ORIGIN, ...options });
const server = (overrides: Record<string, unknown> = {}, options: Options = {}) => request(event(overrides), { signature: "sign", ...options });

const extraTokens = async (count: number) => {
  for (let i = 1; i <= count; i++) {
    await owner.client.query(
      "insert into click_events (link_id, occurred_at, ip_hash, ua_class, is_unique, kind, click_token) values ($1, $2, 'h', 'browser', true, 'outbound_click', $3) on conflict do nothing",
      [LINK, FIRST_CLICK, `tok_extra_${i}`],
    );
  }
};
const statusOf = async (response: Response) => ((await response.json()) as { status: string }).status;
const rows = async () => (await owner.client.query("select * from conversion_events order by id")).rows;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "founder@example.com" },
    { id: USER_B, email: "other@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
  ]);
  await owner.db.insert(startups).values([makeStartup(), makeStartup({ id: STARTUP_B, ownerUserId: USER_B, slug: "beta", name: "Beta" })]);
  await owner.db.insert(pixelSites).values([
    { startupId: STARTUP_A, siteId: SITE, domains: ["acme.example.com", "localhost"], secretEnc: sealSiteSecret(KEY, SECRET) },
    { startupId: STARTUP_B, siteId: SITE_B, domains: ["beta.example.com"], secretEnc: sealSiteSecret(KEY, SECRET) },
  ]);
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER, status: "live" }));
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [APPLICATION, OFFER, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, 'active', '{}'::jsonb, 'hash', 14, 14, 'wrapper')`,
    [DEAL, OFFER, APPLICATION, STARTUP_A, CREATOR],
  );
  await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at) values ($1, $2, 1, 'Video', now())", [DELIVERABLE, DEAL]);
  await owner.client.query("insert into tracking_links (id, deliverable_id, code, destination_url) values ($1, $2, 'abc12345', 'https://acme.example.com/')", [LINK, DELIVERABLE]);
  await owner.client.query(
    "insert into click_events (link_id, occurred_at, ip_hash, ua_class, is_unique, kind, click_token) values ($1, $2, 'h', 'browser', true, 'outbound_click', $3)",
    [LINK, FIRST_CLICK, TOKEN],
  );
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

beforeEach(async () => {
  logs = [];
  nowValue = NOW;
  limit = undefined;
  await owner.client.query("delete from ingest_rate_windows");
  await owner.client.query("truncate conversion_events");
  await owner.client.query("update pixel_sites set secret_enc = $1, secret_prev_enc = null, secret_rotated_at = null, verified_at = null, last_event_at = null where site_id = $2", [
    sealSiteSecret(KEY, SECRET),
    SITE,
  ]);
});

describe("pixel path (registered browser Origin)", () => {
  it("counts a conversion and labels it as an instrumented client event with the link resolved", async () => {
    const response = await handler()(pixel());
    expect(response.status).toBe(202);
    expect(await statusOf(response)).toBe("counted");
    const [row] = await rows();
    expect(row).toMatchObject({ source: "pixel", evidence_class: "instrumented_client_event", link_id: LINK, click_token: TOKEN, excluded_reason: null, startup_id: STARTUP_A });
  });

  it("answers CORS for the registered origin only", async () => {
    const ok = await handler()(pixel());
    expect(ok.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    const bad = await handler()(pixel({}, { origin: "https://evil.example.com" }));
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects an Origin that is not registered (403) and stores nothing", async () => {
    for (const origin of ["https://evil.example.com", "https://acme.example.com.evil.com", "https://sub.acme.example.com", "http://acme.example.com", "null"]) {
      const response = await handler()(pixel({}, { origin }));
      expect(response.status, origin).toBe(403);
    }
    expect(await rows()).toHaveLength(0);
  });

  it("rejects a browser event with no Origin (403)", async () => {
    const response = await handler()(request(event()));
    expect(response.status).toBe(403);
    expect(await rows()).toHaveLength(0);
  });

  it("treats an unknown site like a wrong origin, so site ids cannot be probed", async () => {
    const response = await handler()(pixel({ site: "bp_site_nosuch99" }));
    expect(response.status).toBe(403);
  });

  it("refuses the server-only fields email_sha256 and value_cents from a browser (422)", async () => {
    expect((await handler()(pixel({ email_sha256: "a".repeat(64) }))).status).toBe(422);
    expect((await handler()(pixel({ value_cents: 100 }))).status).toBe(422);
    expect(await rows()).toHaveLength(0);
  });

  it("ignores the browser's own occurred_at (its clock is not trusted): the row is stamped with receipt time", async () => {
    await handler()(pixel({ occurred_at: "2020-01-01T00:00:00Z" }));
    const [row] = await rows();
    expect(new Date(row.occurred_at).toISOString()).toBe(NOW.toISOString());
    expect(row.excluded_reason).toBeNull();
  });

  it("stores a localhost event as excluded test (IR-05)", async () => {
    const response = await handler()(pixel({}, { origin: "http://localhost" }));
    expect(await statusOf(response)).toBe("stored_excluded");
    expect((await rows())[0]).toMatchObject({ excluded_reason: "test" });
  });

  it("a verify event marks the site verified and is not a conversion; the first verify time sticks", async () => {
    const first = await handler()(pixel({ type: "verify", ref: undefined, event_id: "verify-1" }));
    expect(await statusOf(first)).toBe("stored_excluded");
    const verifiedAt = (await owner.client.query("select verified_at from pixel_sites where site_id = $1", [SITE])).rows[0].verified_at as Date;
    expect(verifiedAt.toISOString()).toBe(NOW.toISOString());
    nowValue = new Date(NOW.getTime() + 600_000);
    await handler()(pixel({ type: "verify", ref: undefined, event_id: "verify-2" }));
    const again = (await owner.client.query("select verified_at, last_event_at from pixel_sites where site_id = $1", [SITE])).rows[0];
    expect((again.verified_at as Date).toISOString()).toBe(NOW.toISOString());
    expect((again.last_event_at as Date).toISOString()).toBe(nowValue.toISOString());
    expect((await rows()).every((row) => row.excluded_reason === "not_a_conversion")).toBe(true);
  });
});

describe("server path (X-BD-Signature)", () => {
  it("counts a signed event with no Origin and labels it founder-signed (source server, server_verified)", async () => {
    const response = await handler()(server({ occurred_at: "2026-12-08T11:00:00Z", value_cents: 4900, user_ref: "u_1042" }));
    expect(response.status).toBe(202);
    expect(await statusOf(response)).toBe("counted");
    expect((await rows())[0]).toMatchObject({ source: "server", evidence_class: "server_verified", value_cents: 4900, user_ref: "u_1042", excluded_reason: null });
  });

  it("ignores an Origin on the server path", async () => {
    const response = await handler()(server({}, { origin: "https://evil.example.com" }));
    expect(response.status).toBe(202);
  });

  it("rejects a wrong signature (401), and a wrong secret", async () => {
    const response = await handler()(server({}, { secret: "x".repeat(40) }));
    expect(response.status).toBe(401);
    const forged = await handler()(request(event(), { signature: `t=${UNIX},v1=${"0".repeat(64)}` }));
    expect(forged.status).toBe(401);
    expect(await rows()).toHaveLength(0);
  });

  it("rejects a tampered body (401): signed over one body, sent another", async () => {
    const signedRaw = JSON.stringify(event({ value_cents: 100 }));
    const sent = signedRaw.replace('"value_cents":100', '"value_cents":999999');
    const response = await handler()(request(null, { raw: sent, signature: sign(SECRET, UNIX, signedRaw) }));
    expect(response.status).toBe(401);
    expect(await rows()).toHaveLength(0);
  });

  it("rejects extra whitespace added after signing (the raw bytes are what is signed)", async () => {
    const raw = JSON.stringify(event());
    const response = await handler()(request(null, { raw: `${raw} `, signature: sign(SECRET, UNIX, raw) }));
    expect(response.status).toBe(401);
  });

  it("answers an unknown site and a bad signature identically", async () => {
    const bad = await handler()(server({}, { secret: "x".repeat(40) }));
    const unknown = await handler()(server({ site: "bp_site_nosuch99" }));
    expect(unknown.status).toBe(401);
    const strip = async (response: Response) => {
      const body = (await response.json()) as { error: { code: string; message: string } };
      return [body.error.code, body.error.message];
    };
    expect(await strip(unknown)).toEqual(await strip(bad));
  });

  it("clock skew: 300 s either side is accepted, 301 s either side is refused", async () => {
    for (const delta of [-300, 300]) expect((await handler()(server({}, { timestamp: UNIX + delta }))).status, `${delta}`).toBe(202);
    for (const delta of [-301, 301, -3600, 3600]) expect((await handler()(server({}, { timestamp: UNIX + delta }))).status, `${delta}`).toBe(401);
  });

  it("rejects a malformed signature header (401)", async () => {
    for (const signature of ["", "garbage", `t=${UNIX}`, `v1=${"a".repeat(64)}`]) {
      const response = await handler()(request(event(), { signature }));
      expect(response.status, signature).toBe(401);
    }
  });

  it("accepts email_sha256 and value_cents on this path only", async () => {
    const response = await handler()(server({ email_sha256: "a".repeat(64), value_cents: 100 }));
    expect(response.status).toBe(202);
    expect((await rows())[0]).toMatchObject({ email_sha256: "a".repeat(64), value_cents: 100 });
  });

  it("secret rotation: the old secret works for 24 hours after rotation, then stops; the new one works at once", async () => {
    const rotatedAt = new Date(NOW.getTime() - 23 * 3_600_000);
    await owner.client.query("update pixel_sites set secret_enc = $1, secret_prev_enc = $2, secret_rotated_at = $3 where site_id = $4", [
      sealSiteSecret(KEY, NEW_SECRET),
      sealSiteSecret(KEY, SECRET),
      rotatedAt,
      SITE,
    ]);
    expect((await handler()(server({}, { secret: NEW_SECRET }))).status).toBe(202);
    expect((await handler()(server({}, { secret: SECRET }))).status).toBe(202);
    await owner.client.query("update pixel_sites set secret_rotated_at = $1 where site_id = $2", [new Date(NOW.getTime() - 25 * 3_600_000), SITE]);
    expect((await handler()(server({}, { secret: SECRET }))).status).toBe(401);
    expect((await handler()(server({}, { secret: NEW_SECRET }))).status).toBe(202);
  });

  it("answers 500 and no detail when the stored secret cannot be opened (wrong key)", async () => {
    await owner.client.query("update pixel_sites set secret_enc = $1 where site_id = $2", [sealSiteSecret("j".repeat(40), SECRET), SITE]);
    const response = await handler()(server());
    expect(response.status).toBe(500);
  });
});

describe("dedupe and replay (IR-06)", () => {
  it("the same event twice answers counted, then duplicate, and stores one row", async () => {
    const payload = event({ event_id: "replay-1" });
    const first = await handler()(request(payload, { origin: ORIGIN }));
    const second = await handler()(request(payload, { origin: ORIGIN }));
    expect(await statusOf(first)).toBe("counted");
    expect(second.status).toBe(202);
    expect(await statusOf(second)).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
  });

  it("a signed event replayed byte for byte inside the window is a duplicate", async () => {
    const raw = JSON.stringify(event({ event_id: "replay-2" }));
    const signature = sign(SECRET, UNIX, raw);
    expect(await statusOf(await handler()(request(null, { raw, signature })))).toBe("counted");
    expect(await statusOf(await handler()(request(null, { raw, signature })))).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
  });

  it("the same click token and type under a new event id is a duplicate (link + click token + type)", async () => {
    await handler()(pixel());
    expect(await statusOf(await handler()(pixel()))).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
  });

  it("the same user_ref and type is a duplicate even with another click token (site + user_ref + type)", async () => {
    await handler()(server({ user_ref: "u_1", ref: undefined }));
    expect(await statusOf(await handler()(server({ user_ref: "u_1", ref: undefined })))).toBe("duplicate");
    expect(await statusOf(await handler()(server({ user_ref: "u_1", ref: undefined, type: "trial" })))).toBe("stored_excluded");
    expect(await rows()).toHaveLength(2);
  });

  it("ruling (c) vs IR-06: a second purchase by the same user under a new event id is a duplicate, per the PRD", async () => {
    await extraTokens(2);
    expect(await statusOf(await handler()(server({ type: "purchase", user_ref: "u_p", ref: "tok_extra_1", value_cents: 1000 })))).toBe("counted");
    expect(await statusOf(await handler()(server({ type: "purchase", user_ref: "u_p", ref: "tok_extra_2", value_cents: 2000 })))).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
  });

  it("the same event id twice is a duplicate", async () => {
    const payload = event({ type: "purchase", event_id: "evt-same", user_ref: "u_s", value_cents: 500 });
    expect(await statusOf(await handler()(request(payload, { signature: "sign" })))).toBe("counted");
    expect(await statusOf(await handler()(request(payload, { signature: "sign" })))).toBe("duplicate");
    expect(await rows()).toHaveLength(1);
  });

  it("twenty concurrent copies of one event store exactly one row", async () => {
    const payload = event({ event_id: "race-1", user_ref: "u_race" });
    const results = await Promise.all(Array.from({ length: 20 }, () => handler()(request(payload, { origin: ORIGIN })).then(statusOf)));
    expect(results.filter((status) => status === "counted")).toHaveLength(1);
    expect(results.filter((status) => status === "duplicate")).toHaveLength(19);
    expect(await rows()).toHaveLength(1);
  });
});

describe("classification at ingest", () => {
  it("unknown ref and missing ref are stored excluded as unknown_ref (IR-03)", async () => {
    expect(await statusOf(await handler()(pixel({ ref: "tok_does_not_exist" })))).toBe("stored_excluded");
    expect(await statusOf(await handler()(pixel({ ref: undefined })))).toBe("stored_excluded");
    expect((await rows()).map((row) => row.excluded_reason)).toEqual(["unknown_ref", "unknown_ref"]);
  });

  it("another startup's click token is unknown_ref, not attributed to that startup's link", async () => {
    const response = await handler()(request(event({ site: SITE_B }), { origin: "https://beta.example.com" }));
    expect(await statusOf(response)).toBe("stored_excluded");
    expect((await rows())[0]).toMatchObject({ excluded_reason: "unknown_ref", link_id: null, click_token: null, startup_id: STARTUP_B });
  });

  it("test: true is excluded (IR-05)", async () => {
    expect(await statusOf(await handler()(pixel({ test: true })))).toBe("stored_excluded");
    expect((await rows())[0]).toMatchObject({ excluded_reason: "test" });
  });

  it("an event earlier than the link's first click is excluded time_travel (IR-04)", async () => {
    await handler()(server({ occurred_at: "2026-12-08T09:59:00Z" }));
    expect((await rows())[0]).toMatchObject({ excluded_reason: "time_travel" });
  });

  it("late events (C-52): 47 h 59 min old counts, 48 h 1 s old is stored excluded as late_event", async () => {
    const early = new Date("2026-12-01T00:00:00Z");
    await owner.client.query("update click_events set occurred_at = $1", [early]);
    try {
      const inside = new Date(NOW.getTime() - (48 * 3600 - 60) * 1000).toISOString();
      const outside = new Date(NOW.getTime() - (48 * 3600 + 1) * 1000).toISOString();
      expect(await statusOf(await handler()(server({ occurred_at: inside, ref: TOKEN })))).toBe("counted");
      expect(await statusOf(await handler()(server({ occurred_at: outside, ref: TOKEN, type: "trial" })))).toBe("stored_excluded");
      expect((await rows()).map((row) => row.excluded_reason)).toEqual([null, "late_event"]);
    } finally {
      await owner.client.query("update click_events set occurred_at = $1", [FIRST_CLICK]);
    }
  });
});

describe("validation", () => {
  it("rejects an unknown event type and an unknown field (422), storing nothing", async () => {
    expect((await handler()(pixel({ type: "refund" }))).status).toBe(422);
    expect((await handler()(pixel({ surprise: 1 }))).status).toBe(422);
    expect((await handler()(pixel({ event_id: "has space" }))).status).toBe(422);
    expect((await handler()(server({ value_cents: -1 }))).status).toBe(422);
    expect((await handler()(server({ value_cents: "1" }))).status).toBe(422);
    expect(await rows()).toHaveLength(0);
  });

  it("rejects malformed JSON (422) before any credential check", async () => {
    const response = await handler()(request(null, { raw: '{"site": "bp_site_acme0001", ', origin: ORIGIN }));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details).toEqual([{ field: "body", rule: "json" }]);
  });

  it("rejects a body that is JSON but not an object with a site (422)", async () => {
    for (const raw of ["[]", "null", '"x"', "{}", '{"site":5}']) expect((await handler()(request(null, { raw, origin: ORIGIN }))).status, raw).toBe(422);
  });

  it("rejects the wrong content type (415) and accepts text/plain, which a no-preflight beacon sends", async () => {
    expect((await handler()(pixel({}, { contentType: "application/x-www-form-urlencoded" }))).status).toBe(415);
    expect((await handler()(pixel({}, { contentType: "multipart/form-data" }))).status).toBe(415);
    expect((await handler()(pixel({}, { contentType: "text/plain;charset=UTF-8" }))).status).toBe(202);
  });
});

describe("body cap (64 KB, before any HMAC work)", () => {
  it("the cap is 64 KB", () => {
    expect(INGEST_MAX_BODY_BYTES).toBe(65_536);
  });

  it("refuses a declared oversize body with 413", async () => {
    const raw = JSON.stringify(event({ user_ref: "x".repeat(10) })) + " ".repeat(INGEST_MAX_BODY_BYTES);
    const response = await handler()(request(null, { raw, signature: "sign" }));
    expect(response.status).toBe(413);
    expect(await rows()).toHaveLength(0);
  });

  it("refuses an oversize body streamed with no Content-Length with 413", async () => {
    const chunk = new TextEncoder().encode("a".repeat(8192));
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += chunk.byteLength;
        if (sent > INGEST_MAX_BODY_BYTES * 20) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const streamed = new Request("https://app.test/api/track/event", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body,
      duplex: "half",
    } as RequestInit);
    expect(streamed.headers.get("content-length")).toBeNull();
    const response = await handler()(streamed);
    expect(response.status).toBe(413);
    // The reader stopped near the cap; it did not drain a 1.3 MB body.
    expect(sent).toBeLessThan(INGEST_MAX_BODY_BYTES + 3 * chunk.byteLength);
  });
});

describe("rate limit (600 per minute per startup) and the dropped count", () => {
  it("the limit is 600", () => {
    expect(INGEST_RATE_LIMIT_PER_MINUTE).toBe(600);
  });

  it("the 601st authenticated event in a minute is 429 with Retry-After, is not stored, and is counted as dropped", async () => {
    await owner.client.query("insert into ingest_rate_windows (startup_id, window_start, accepted_count) values ($1, $2, $3)", [
      STARTUP_A,
      new Date("2026-12-08T12:00:00.000Z"),
      INGEST_RATE_LIMIT_PER_MINUTE - 1,
    ]);
    expect((await handler()(pixel())).status).toBe(202);
    const limited = await handler()(pixel());
    expect(limited.status).toBe(429);
    // 12:00:30 now; the window ends at 12:01:00.
    expect(limited.headers.get("retry-after")).toBe("30");
    expect((await limited.json()).error.code).toBe("rate_limited");
    await handler()(server());
    expect(await rows()).toHaveLength(1);
    const window = (await owner.client.query("select accepted_count, dropped_count from ingest_rate_windows")).rows[0];
    expect(window).toEqual({ accepted_count: 600, dropped_count: 2 });
  });

  it("exposes the dropped count to the founder through a service function, per startup", async () => {
    limit = 1;
    await handler()(pixel());
    await handler()(pixel());
    await handler()(pixel());
    nowValue = new Date(NOW.getTime() + 60_000);
    await handler()(pixel());
    await handler()(pixel());
    const summary = await service().droppedSummary(STARTUP_A);
    expect(summary.total).toBe(3);
    expect(summary.windows.map((window) => window.dropped)).toEqual([2, 1]);
    expect((await service().droppedSummary(STARTUP_B)).total).toBe(0);
  });

  it("the window resets each minute and the limit is per startup", async () => {
    limit = 1;
    expect((await handler()(pixel())).status).toBe(202);
    expect((await handler()(pixel())).status).toBe(429);
    const other = await handler()(request(event({ site: SITE_B }), { origin: "https://beta.example.com" }));
    expect(other.status).toBe(202);
    nowValue = new Date(NOW.getTime() + 60_000);
    expect((await handler()(pixel())).status).toBe(202);
  });

  it("an unauthenticated flood cannot spend a startup's budget or inflate its dropped count", async () => {
    limit = 1;
    for (let i = 0; i < 5; i += 1) await handler()(pixel({}, { origin: "https://evil.example.com" }));
    for (let i = 0; i < 5; i += 1) await handler()(server({}, { secret: "x".repeat(40) }));
    expect((await owner.client.query("select count(*)::int as n from ingest_rate_windows")).rows[0].n).toBe(0);
    expect((await handler()(pixel())).status).toBe(202);
  });
});

describe("hygiene", () => {
  it("never sends Set-Cookie, on any outcome (L-04)", async () => {
    const responses = [
      await handler()(pixel()),
      await handler()(pixel()),
      await handler()(pixel({}, { origin: "https://evil.example.com" })),
      await handler()(server({}, { secret: "x".repeat(40) })),
      await handler()(pixel({}, { contentType: "text/html" })),
      await handler()(request(null, { raw: "{", origin: ORIGIN })),
    ];
    for (const response of responses) {
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("logs no secret, signature, body field, origin or key on any outcome", async () => {
    const raw = JSON.stringify(event({ user_ref: "u_private_marker", event_id: "evt-private-marker" }));
    const signature = sign(SECRET, UNIX, raw);
    await handler()(request(null, { raw, signature }));
    await handler()(request(null, { raw, signature: sign(NEW_SECRET, UNIX, raw), origin: "https://origin-marker.example.org" }));
    await handler()(request(null, { raw: `${raw}x`, signature }));
    await handler()(request(null, { raw, signature }));
    const logged = JSON.stringify(logs);
    expect(logs.length).toBeGreaterThan(0);
    for (const secret of [SECRET, NEW_SECRET, KEY, signature, sign(NEW_SECRET, UNIX, raw), "u_private_marker", "evt-private-marker", "origin-marker", TOKEN, SITE]) {
      expect(logged, secret).not.toContain(secret);
    }
  });
});

describe("countCustomers (distinct user_ref across counted events)", () => {
  const window = { startupId: STARTUP_A, eventType: "purchase", from: new Date("2026-12-08T00:00:00Z"), to: new Date("2026-12-09T00:00:00Z") };

  it("counts distinct user_ref over counted purchases only", async () => {
    await extraTokens(4);
    for (const [i, user] of ["u_a", "u_b", "u_a", "u_c"].entries()) {
      await handler()(server({ type: "purchase", user_ref: user, ref: `tok_extra_${i + 1}`, value_cents: 100 }));
    }
    // An excluded purchase (test) and a purchase without user_ref do not add customers.
    await handler()(server({ type: "purchase", user_ref: "u_test", ref: "tok_extra_4", test: true }));
    await handler()(server({ type: "purchase", ref: "tok_extra_4" }));
    expect(await countCustomers(app.db, window)).toBe(3);
    expect(await countCustomers(app.db, { ...window, siteId: SITE_B })).toBe(0);
    expect(await countCustomers(app.db, { ...window, from: new Date("2026-12-09T00:00:00Z"), to: new Date("2026-12-10T00:00:00Z") })).toBe(0);
  });

  it("counts a user once when repeat purchases were stored under different event ids", async () => {
    const insert = (id: string, token: string) =>
      owner.client.query(
        "insert into conversion_events (site_id, startup_id, event_id, event_type, occurred_at, source, user_ref, value_cents, click_token, link_id) values ($1,$2,$3,'purchase',$4,'server','u_repeat',100,$5,$6)",
        [SITE, STARTUP_A, id, NOW, token, LINK],
      );
    await extraTokens(2);
    await insert("e1", "tok_extra_1");
    await insert("e2", "tok_extra_2");
    expect(await countCustomers(app.db, window)).toBe(1);
  });
});
