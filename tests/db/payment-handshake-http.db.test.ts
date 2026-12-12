import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { createAcknowledgementHandlers } from "@/server/acknowledgement/handlers";
import { createDrizzleAcknowledgementRepository } from "@/server/acknowledgement/repository.drizzle";
import { createAcknowledgementService } from "@/server/acknowledgement/service";
import { freezeTerms } from "@/server/domain/terms-hash";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createPaymentHandlers } from "@/server/payments/handlers";
import { createDrizzlePaymentRepository } from "@/server/payments/repository.drizzle";
import { createPaymentService } from "@/server/payments/service";

// QA, F-18 US-11, PRD 10.5.3 and 10.6.4. The payment handshake over HTTP on real Postgres, as the application role:
// the founder marks a statement paid, the creator acknowledges or disputes. Written from the PRD and the route
// contract, not from the repository tests: who may do what, what a stranger learns, what a replayed key can leak, and
// that a refused request writes nothing. The platform holds no money; these routes only record what people say.

const APP = "https://app.example.com";
const FOUNDER_B = "bbbbbbbb-1111-4000-8000-000000000001";
const STARTUP_B = "cccccccc-1111-4000-8000-000000000001";
const CREATOR_USER = "eeeeeeee-1111-4000-8000-000000000001";
const CREATOR = "ffffffff-1111-4000-8000-000000000001";
const CREATOR2_USER = "eeeeeeee-1111-4000-8000-000000000002";
const CREATOR2 = "ffffffff-1111-4000-8000-000000000002";
const NOW = new Date("2026-12-10T12:00:00.000Z");
const frozen = freezeTerms(makeOfferRow().terms as never);

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `88888888-8888-4888-8888-${String(++n).padStart(12, "0")}`;
let key = 0;
const newKey = () => `qa-key-${++key}-${Math.random().toString(36).slice(2, 10)}`;

const idempotency = () =>
  createIdempotencyRunner({ store: createIdempotencyStore(app.db), now: () => NOW, onHousekeepingError: () => {} });
const allow = async () => ({ allowed: true as const });
const session = (request: Request) => request.headers.get("x-test-user");

const payments = () =>
  createPaymentHandlers({
    service: createPaymentService({ repo: createDrizzlePaymentRepository(app.db), now: () => NOW }),
    getUserId: async (r) => session(r),
    appOrigin: APP,
    idempotency: idempotency(),
    limit: allow as never,
  });
const acks = () =>
  createAcknowledgementHandlers({
    service: createAcknowledgementService({ repo: createDrizzleAcknowledgementRepository(app.db), now: () => NOW }),
    getUserId: async (r) => session(r),
    appOrigin: APP,
    idempotency: idempotency(),
    limit: allow as never,
  });

type Opts = { user?: string | null; origin?: string | null; key?: string | null; body?: unknown; contentType?: string | null };
function post(path: string, o: Opts = {}) {
  const headers = new Headers();
  if (o.origin !== null) headers.set("origin", o.origin ?? APP);
  if (o.user) headers.set("x-test-user", o.user);
  if (o.key !== null) headers.set("idempotency-key", o.key ?? newKey());
  if (o.contentType !== null) headers.set("content-type", o.contentType ?? "application/json");
  const body = o.body === undefined ? undefined : typeof o.body === "string" ? o.body : JSON.stringify(o.body);
  return new Request(`${APP}${path}`, { method: "POST", headers, body });
}
const PAID = { method: "Wise", reference: "TXN-1001", amount_cents: 75000 };
const markPaid = (dealId: string, o: Opts) => payments().markPaid(post(`/api/v1/deals/${dealId}/statement/mark-paid`, { body: PAID, ...o }), dealId);
const acknowledge = (dealId: string, o: Opts) => acks().acknowledge(post(`/api/v1/deals/${dealId}/acknowledge`, { body: {}, ...o }), dealId);
const dispute = (dealId: string, o: Opts) =>
  acks().dispute(post(`/api/v1/deals/${dealId}/dispute`, { body: { reason: "not_received", note: null }, ...o }), dealId);

type Seeded = { dealId: string; founder: string; creator: string };
async function seedDeal(founder = USER_A, startupId = makeStartup().id, creatorId = CREATOR, creatorUser = CREATOR_USER, status = "statement_issued"): Promise<Seeded> {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `qa-offer-${n}`, startupId, status: "live", slotsTotal: 1, slotsFilled: 1 }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, creatorId],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14, 14, 'wrapper')`,
    [dealId, offerId, applicationId, startupId, creatorId, status, JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion],
  );
  await owner.client.query(
    `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
     values ($1, $2, 1, $3, '{}'::jsonb, 'h', '[]'::jsonb, 75000, 0, 75000)`,
    [id(), dealId, frozen.hash],
  );
  return { dealId, founder, creator: creatorUser };
}

const snapshot = async (dealId: string) => {
  const q = async (sql: string) => Number((await owner.client.query(sql, [dealId])).rows[0].n);
  return {
    status: (await owner.client.query("select status from deals where id=$1", [dealId])).rows[0].status as string,
    confirmations: await q("select count(*)::int n from payment_confirmations c join settlements s on s.id=c.settlement_id where s.deal_id=$1"),
    audit: await q("select count(*)::int n from audit_log where entity_id=$1"),
    notices: await q("select count(*)::int n from notifications_outbox where payload::text like '%' || $1 || '%'"),
    events: await q("select count(*)::int n from reliability_events where deal_id=$1"),
  };
};

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "founder-a@example.com" },
    { id: FOUNDER_B, email: "founder-b@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
    { id: CREATOR2_USER, email: "creator2@example.com" },
  ]);
  await owner.db.insert(startups).values([makeStartup(), makeStartup({ id: STARTUP_B, ownerUserId: FOUNDER_B, slug: "bravo", name: "Bravo" })]);
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-one', 'Creator One'), ($3, $4, 'creator-two', 'Creator Two')", [CREATOR, CREATOR_USER, CREATOR2, CREATOR2_USER]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

const errorCode = async (response: Response) => ((await response.clone().json()) as { error?: { code?: string } }).error?.code;

describe("the whole handshake over HTTP", () => {
  it("founder marks paid, a repeat with the same key replays, the creator acknowledges once, and every later move is refused", async () => {
    const deal = await seedDeal();
    const k = newKey();
    const first = await markPaid(deal.dealId, { user: deal.founder, key: k });
    expect(first.status).toBe(201);
    const firstBody = (await first.json()) as { status: string; amount_cents: number; statement_total_cents: number };
    expect(firstBody).toMatchObject({ status: "paid_marked", amount_cents: 75000, statement_total_cents: 75000 });

    const replay = await markPaid(deal.dealId, { user: deal.founder, key: k });
    expect(replay.status).toBe(201);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
    expect(await replay.json()).toEqual(firstBody);
    expect((await snapshot(deal.dealId)).confirmations).toBe(1);

    // a different key is a new request, and the deal is no longer waiting to be paid
    expect((await markPaid(deal.dealId, { user: deal.founder })).status).toBe(409);

    const ack = await acknowledge(deal.dealId, { user: deal.creator });
    expect(ack.status).toBe(200);
    expect(await ack.json()).toMatchObject({ status: "completed" });
    expect((await snapshot(deal.dealId)).status).toBe("completed");

    expect((await acknowledge(deal.dealId, { user: deal.creator })).status).toBe(409);
    expect((await dispute(deal.dealId, { user: deal.creator })).status).toBe(409);
    expect((await snapshot(deal.dealId)).status).toBe("completed");
  });

  it("a dispute ends the acknowledge path: the deal is disputed and the creator cannot also acknowledge", async () => {
    const deal = await seedDeal();
    expect((await markPaid(deal.dealId, { user: deal.founder })).status).toBe(201);
    const disputed = await dispute(deal.dealId, { user: deal.creator, body: { reason: "wrong_amount", note: "Received 700.00" } });
    expect(disputed.status).toBe(200);
    expect((await snapshot(deal.dealId)).status).toBe("disputed");
    expect((await acknowledge(deal.dealId, { user: deal.creator })).status).toBe(409);
    expect((await snapshot(deal.dealId)).status).toBe("disputed");
  });

  it("a different amount from the statement is recorded as given and shown, never corrected", async () => {
    const deal = await seedDeal();
    const response = await markPaid(deal.dealId, { user: deal.founder, body: { ...PAID, amount_cents: 70000 } });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ amount_cents: 70000, statement_total_cents: 75000 });
    expect(Number((await owner.client.query("select count(*)::int n from payment_confirmations c join settlements s on s.id=c.settlement_id where s.deal_id=$1", [deal.dealId])).rows[0].n)).toBe(1);
  });
});

type Actor = { name: string; user: (d: Seeded) => string | null; origin?: string | null };
const ACTIONS = [
  { name: "mark-paid", run: markPaid, deal: () => seedDeal() },
  { name: "acknowledge", run: acknowledge, deal: async () => { const d = await seedDeal(); await markPaid(d.dealId, { user: d.founder }); return d; } },
  { name: "dispute", run: dispute, deal: async () => { const d = await seedDeal(); await markPaid(d.dealId, { user: d.founder }); return d; } },
] as const;

describe("who may call what, and what a refusal writes", () => {
  const strangers: Array<[string, Actor, number, string]> = [
    ["no session", { name: "anon", user: () => null }, 401, "unauthorized"],
    ["a valid session from another origin", { name: "xorigin", user: (d) => d.founder, origin: "https://evil.example.com" }, 403, "forbidden"],
    ["no Origin header at all", { name: "noorigin", user: (d) => d.founder, origin: null }, 403, "forbidden"],
    ["another founder", { name: "other-founder", user: () => FOUNDER_B }, 404, "not_found"],
    ["another creator", { name: "other-creator", user: () => CREATOR2_USER }, 404, "not_found"],
  ];
  for (const action of ACTIONS) {
    describe(action.name, () => {
      it.each(strangers)("%s is refused and the deal is unchanged", async (_label, actor, status, code) => {
        const deal = await action.deal();
        const before = await snapshot(deal.dealId);
        const response = await action.run(deal.dealId, { user: actor.user(deal), origin: actor.origin });
        expect(response.status).toBe(status);
        expect(await errorCode(response)).toBe(code);
        expect(await snapshot(deal.dealId)).toEqual(before);
      });
    });
  }

  it("the wrong party on a deal they belong to gets 403: the creator cannot mark paid; the founder cannot acknowledge or dispute", async () => {
    const paid = await ACTIONS[1]!.deal();
    const before = await snapshot(paid.dealId);
    expect((await acknowledge(paid.dealId, { user: paid.founder })).status).toBe(403);
    expect((await dispute(paid.dealId, { user: paid.founder })).status).toBe(403);
    expect(await snapshot(paid.dealId)).toEqual(before);

    const open = await seedDeal();
    const beforeOpen = await snapshot(open.dealId);
    expect((await markPaid(open.dealId, { user: open.creator })).status).toBe(403);
    expect(await snapshot(open.dealId)).toEqual(beforeOpen);
  });

  it("a stranger cannot tell a real deal from one that does not exist: same status, same code, same message", async () => {
    const deal = await seedDeal();
    const ghost = id();
    for (const action of ACTIONS) {
      const real = await action.run(deal.dealId, { user: FOUNDER_B });
      const none = await action.run(ghost, { user: FOUNDER_B });
      const strip = async (r: Response) => {
        const body = (await r.json()) as { error: { code: string; message: string } };
        return [r.status, body.error.code, body.error.message];
      };
      expect(await strip(real), action.name).toEqual(await strip(none));
    }
  });

  it("a deal id that is not a UUID is a plain 404 with no database lookup error", async () => {
    for (const action of ACTIONS) {
      const response = await action.run("not-a-uuid", { user: USER_A });
      expect(response.status).toBe(404);
    }
  });
});

describe("an idempotency key is never a way to read someone else's answer", () => {
  it("founder B replaying founder A's key on A's deal gets a refusal, not A's stored response", async () => {
    const deal = await seedDeal();
    const shared = newKey();
    const first = await markPaid(deal.dealId, { user: deal.founder, key: shared });
    expect(first.status).toBe(201);
    const stolen = await markPaid(deal.dealId, { user: FOUNDER_B, key: shared });
    expect(stolen.status).toBe(404);
    expect(stolen.headers.get("idempotent-replayed")).toBeNull();
    expect(JSON.stringify(await stolen.json())).not.toContain(deal.dealId.slice(0, 8) + "-8888");
  });

  it("the same key on another user's own deal is a fresh request and succeeds", async () => {
    const a = await seedDeal();
    const b = await seedDeal(FOUNDER_B, STARTUP_B, CREATOR2, CREATOR2_USER);
    const shared = newKey();
    expect((await markPaid(a.dealId, { user: a.founder, key: shared })).status).toBe(201);
    expect((await markPaid(b.dealId, { user: b.founder, key: shared })).status).toBe(201);
    expect((await snapshot(b.dealId)).status).toBe("paid_marked");
  });

  it("the same key with a different body is refused (422) and writes nothing more", async () => {
    const deal = await seedDeal();
    const k = newKey();
    expect((await markPaid(deal.dealId, { user: deal.founder, key: k })).status).toBe(201);
    const before = await snapshot(deal.dealId);
    expect((await markPaid(deal.dealId, { user: deal.founder, key: k, body: { ...PAID, amount_cents: 1 } })).status).toBe(422);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });

  it.each([
    ["mark-paid", (d: Seeded) => markPaid(d.dealId, { user: d.founder, key: null })],
    ["acknowledge", (d: Seeded) => acknowledge(d.dealId, { user: d.creator, key: null })],
    ["dispute", (d: Seeded) => dispute(d.dealId, { user: d.creator, key: null })],
  ])("%s without an Idempotency-Key is refused (422) and writes nothing", async (name, call) => {
    const deal = name === "mark-paid" ? await seedDeal() : await ACTIONS[1]!.deal();
    const before = await snapshot(deal.dealId);
    expect((await call(deal)).status).toBe(422);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });
});

describe("hostile bodies are refused before anything is written", () => {
  const BAD_PAID: Array<[string, unknown]> = [
    ["negative amount", { ...PAID, amount_cents: -1 }],
    ["zero amount", { ...PAID, amount_cents: 0 }],
    ["fractional amount", { ...PAID, amount_cents: 750.5 }],
    ["amount as text", { ...PAID, amount_cents: "75000" }],
    ["amount above the column", { ...PAID, amount_cents: 2_147_483_648 }],
    ["amount as null", { ...PAID, amount_cents: null }],
    ["amount in dollars key", { method: "Wise", reference: "TXN-1", amount: 750 }],
    ["unknown method", { ...PAID, method: "Bitcoin" }],
    ["method as a number", { ...PAID, method: 7 }],
    ["an extra field", { ...PAID, fee_cents: 10 }],
    ["reference of invisible characters only", { ...PAID, reference: "\u200b\u202e \u0007" }],
    ["reference over 100 characters", { ...PAID, reference: "R".repeat(101) }],
    ["empty body", {}],
    ["array body", [PAID]],
    ["string body", "\"x\""],
  ];
  it.each(BAD_PAID)("mark-paid with %s is 422 and nothing is written", async (_label, body) => {
    const deal = await seedDeal();
    const before = await snapshot(deal.dealId);
    const response = await markPaid(deal.dealId, { user: deal.founder, body });
    expect(response.status).toBe(422);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });

  it("mark-paid with a body that is not JSON, or a form content type, is 422", async () => {
    const deal = await seedDeal();
    expect((await markPaid(deal.dealId, { user: deal.founder, body: "{not json" })).status).toBe(422);
    expect((await markPaid(deal.dealId, { user: deal.founder, contentType: "application/x-www-form-urlencoded", body: "method=Wise" })).status).toBe(422);
    expect((await snapshot(deal.dealId)).status).toBe("statement_issued");
  });

  const BAD_DISPUTE: Array<[string, unknown]> = [
    ["a reason outside the list", { reason: "chargeback" }],
    ["no reason", { note: "hello" }],
    ["a note over the limit", { reason: "other", note: "n".repeat(5000) }],
    ["an extra field", { reason: "other", refund: true }],
    ["a reason as an array", { reason: ["other"] }],
  ];
  it.each(BAD_DISPUTE)("dispute with %s is 422 and nothing is written", async (_label, body) => {
    const deal = await ACTIONS[2]!.deal();
    const before = await snapshot(deal.dealId);
    expect((await dispute(deal.dealId, { user: deal.creator, body })).status).toBe(422);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });

  it("acknowledge takes no body: any field is refused", async () => {
    const deal = await ACTIONS[1]!.deal();
    const before = await snapshot(deal.dealId);
    expect((await acknowledge(deal.dealId, { user: deal.creator, body: { reason: "other" } })).status).toBe(422);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });

  it("a dispute note is stored with control characters removed, as text", async () => {
    const deal = await ACTIONS[2]!.deal();
    const response = await dispute(deal.dealId, { user: deal.creator, body: { reason: "other", note: "<script>x</script>\u0007\n  hi " } });
    expect(response.status).toBe(200);
    const audit = (await owner.client.query("select after from audit_log where entity_id=$1 and after->>'status'='disputed'", [deal.dealId])).rows as Array<{ after: { note: string | null; reason: string } }>;
    expect(audit).toHaveLength(1);
    // control characters and line breaks are removed, the ends trimmed; the markup is kept as plain text, never executed
    expect(audit[0]!.after).toMatchObject({ reason: "other", note: "<script>x</script>  hi" });
  });
});

describe("states the PRD does not allow", () => {
  it.each(["awaiting_confirmation", "active", "measuring", "completed", "disputed", "cancelled"])("mark-paid on a deal that is %s is refused and unchanged", async (status) => {
    const deal = await seedDeal(USER_A, makeStartup().id, CREATOR, CREATOR_USER, status);
    const before = await snapshot(deal.dealId);
    const response = await markPaid(deal.dealId, { user: deal.founder });
    expect([409, 422]).toContain(response.status);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });

  it.each(["statement_issued", "active", "completed", "disputed"])("acknowledge and dispute on a deal that is %s (never marked paid) are refused and unchanged", async (status) => {
    const deal = await seedDeal(USER_A, makeStartup().id, CREATOR, CREATOR_USER, status);
    const before = await snapshot(deal.dealId);
    expect((await acknowledge(deal.dealId, { user: deal.creator })).status).toBe(409);
    expect((await dispute(deal.dealId, { user: deal.creator })).status).toBe(409);
    expect(await snapshot(deal.dealId)).toEqual(before);
  });
});
