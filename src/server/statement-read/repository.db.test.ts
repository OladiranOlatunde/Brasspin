import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addCents } from "@/lib/money";
import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import type { Terms } from "@/server/domain/settlement/types";
import { hashTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzleStatementRunRepository } from "@/server/statements/repository.drizzle";
import { createStatementRun } from "@/server/statements/run";
import { createStatementReadHandlers } from "@/server/statement-read/handlers";
import { createDrizzleStatementReadRepository } from "@/server/statement-read/repository.drizzle";
import { createStatementReadService } from "@/server/statement-read/service";

// Real Postgres, as bp_app. GET /deals/{id}/statement: empty before a statement is issued, one
// version after the statement run, two (oldest first) after a revision row, parties only, and no
// mark-paid reference or email anywhere in the answer.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const STRANGER_USER = "99999999-9999-4999-8999-999999999999";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SETTLE_AFTER = new Date("2026-12-01T00:00:00.000Z");
const NOW = new Date(SETTLE_AFTER.getTime() + LATE_EVENT_GRACE_HOURS * HOUR);
const POSTED_AT = new Date(SETTLE_AFTER.getTime() - 14 * DAY);
const REFERENCE = "TXN-SECRET-REF-7788";

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

const terms: Terms = {
  currency: "USD",
  deliverablesTotal: 1,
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
    { id: STRANGER_USER, email: "stranger@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

// Every test starts with no other deal waiting for a statement run, so one left by an earlier test is not issued.
beforeEach(async () => {
  await owner.client.query("update deals set status = 'cancelled' where status = 'measuring'");
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

// A measuring deal with one approved deliverable (5,000 verified views), ready for the statement run.
async function seedMeasuringDeal() {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", platforms: ["youtube", "tiktok"] }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, measurement_days, attribution_days, settle_after)
     values ($1, $2, $3, $4, $5, 'measuring', $6::jsonb, $7, 14, 14, $8)`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, JSON.stringify(terms), hashTerms(terms), SETTLE_AFTER],
  );
  const deliverableId = id();
  const postId = id();
  await owner.client.query("insert into deliverables (id, deal_id, seq, title, due_at, status, first_posted_at) values ($1, $2, 1, 'Video', $3, 'approved', $3)", [deliverableId, dealId, POSTED_AT]);
  await owner.client.query("insert into deliverable_posts (id, deliverable_id, platform, url, posted_at, disclosure_attested) values ($1, $2, 'youtube', $3, $4, true)", [postId, deliverableId, `https://example.com/${postId}`, POSTED_AT]);
  await owner.client.query("insert into metric_snapshots (post_id, taken_at, views, source, verification) values ($1, $2, 5000, 'api', 'verified')", [postId, new Date(SETTLE_AFTER.getTime() - HOUR)]);
  return dealId;
}

const runStatements = () => createStatementRun({ repo: createDrizzleStatementRunRepository(app.db), newSettlementId: () => crypto.randomUUID() });

const handlersFor = (userId: string) =>
  createStatementReadHandlers({ service: createStatementReadService({ repo: createDrizzleStatementReadRepository(app.db) }), getUserId: async () => userId });

const get = (userId: string, dealId: string) => handlersFor(userId).get(new Request(`https://app.test/api/v1/deals/${dealId}/statement`), dealId);

type Body = { status: string; currency: string; versions: { version: number; issued_at: string; total_cents: number; terms_hash: string; lines: { cents: number }[] }[] };

describe("GET /deals/{id}/statement (real Postgres as bp_app)", () => {
  it("is 200 with versions [] before a statement is issued, for both parties", async () => {
    const dealId = await seedMeasuringDeal();
    for (const user of [USER_A, CREATOR_USER]) {
      const res = await get(user, dealId);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ deal_id: dealId, status: "measuring", currency: "USD", versions: [] });
    }
  });

  it("shows one version after the statement run issues it, in integer cents with the terms hash", async () => {
    const dealId = await seedMeasuringDeal();
    expect(await runStatements().run("measuring", { now: NOW, limit: 50, requestId: "tick-req" })).toMatchObject({ issued: 1 });
    const res = await get(CREATOR_USER, dealId);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Body;
    expect(body.status).toBe("statement_issued");
    expect(body.versions).toHaveLength(1);
    const [v1] = body.versions;
    expect(v1).toMatchObject({ version: 1, total_cents: 25_000, terms_hash: hashTerms(terms) });
    expect(Number.isInteger(v1?.total_cents)).toBe(true);
    expect(v1?.lines.reduce((sum, line) => addCents(sum, line.cents), 0)).toBe(25_000);
    expect(new Date(v1?.issued_at ?? "").toISOString()).toBe(v1?.issued_at);
  });

  it("shows both versions, oldest first, once a version 2 exists", async () => {
    const dealId = await seedMeasuringDeal();
    await runStatements().run("measuring", { now: NOW, limit: 50, requestId: "tick-req" });
    // No revise route exists yet (PRD 10.6.2 /revise), so version 2 is written directly as the table owner.
    await owner.client.query(
      `insert into settlements (deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents, revision_reason, issued_at)
       select deal_id, 2, terms_hash, inputs, inputs_hash, '[{"code":"BASE","label":"Base","cents":22000}]'::jsonb, 22000, 0, 22000, 'Corrected the base', issued_at + interval '1 hour'
       from settlements where deal_id = $1 and version = 1`,
      [dealId],
    );
    const body = (await (await get(USER_A, dealId)).json()) as Body & { versions: { revision_reason: string | null }[] };
    expect(body.versions.map((v) => [v.version, v.total_cents])).toEqual([[1, 25_000], [2, 22_000]]);
    expect(body.versions[1]?.revision_reason).toBe("Corrected the base");
    expect(new Date(body.versions[0]?.issued_at ?? 0).getTime()).toBeLessThan(new Date(body.versions[1]?.issued_at ?? 0).getTime());
  });

  it("answers a non-party and an unknown deal with the same 404 and none of the deal's data", async () => {
    const dealId = await seedMeasuringDeal();
    await runStatements().run("measuring", { now: NOW, limit: 50, requestId: "tick-req" });
    const stranger = await get(STRANGER_USER, dealId);
    const unknown = await get(STRANGER_USER, "00000000-0000-4000-8000-0000000fffff");
    expect(stranger.status).toBe(404);
    expect(await stranger.json()).toEqual({ error: expect.objectContaining({ code: "not_found", message: "Deal not found." }) });
    const a = await get(STRANGER_USER, dealId).then((r) => r.json()) as { error: Record<string, unknown> };
    const b = (await unknown.json()) as { error: Record<string, unknown> };
    expect({ ...a.error, request_id: "x" }).toEqual({ ...b.error, request_id: "x" });
  });

  it("never carries the mark-paid reference or an email address", async () => {
    const dealId = await seedMeasuringDeal();
    await runStatements().run("measuring", { now: NOW, limit: 50, requestId: "tick-req" });
    await owner.client.query(
      "insert into payment_confirmations (settlement_id, kind, actor_user_id, method, reference, amount_cents) select id, 'founder_marked_paid', $2, 'wise', $3, 25000 from settlements where deal_id = $1",
      [dealId, USER_A, REFERENCE],
    );
    await owner.client.query("update deals set status = 'paid_marked' where id = $1", [dealId]);
    const res = await get(CREATOR_USER, dealId);
    const text = await res.text();
    expect(JSON.parse(text).status).toBe("paid_marked");
    expect(text).not.toContain(REFERENCE);
    expect(text).not.toContain("@");
  });
});
