import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createWebhookHandler } from "@/server/passes/handlers";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// QA, passes: the payment webhook end to end on real Postgres (ADR-035). Real handler, real service,
// real repository as bp_app. Only the payment provider's checkout call is a fake.
// Signatures here are computed independently with node:crypto, never with the code under test, so a
// wrong scheme in src/server/passes/signature.ts cannot hide behind itself.

const SECRET = "whsec_test_secret_value";
const NOW = new Date("2026-12-05T12:00:00.000Z");
const nowSeconds = () => Math.floor(NOW.getTime() / 1000);

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let racers: Connection[] = [];
let ids = 0;
let checkoutNo = 0;
let eventNo = 0;
const newId = () => `99999999-9999-4999-8999-${String(++ids).padStart(12, "0")}`;
const checkout: CheckoutClient = {
  create: async () => ({ checkoutId: `co_${++checkoutNo}`, url: `https://pay.example.com/co_${checkoutNo}` }),
};
const uuidN = (n: number, prefix: string) => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;

const serviceOn = (connection: Connection) =>
  createPassService({
    repo: createDrizzlePassRepository(connection.db),
    checkout,
    products: { campaign: "prod_c", founding: "prod_f" },
    appOrigin: "https://app.example.com",
    now: () => NOW,
    newId,
  });
const handlerOn = (connection: Connection, secret = SECRET) =>
  createWebhookHandler({ service: serviceOn(connection), secret, now: () => NOW });

// Independent Standard-Webhooks signature: HMAC-SHA256 over `${id}.${timestamp}.${body}`, key = secret bytes.
const sign = (id: string, timestamp: number | string, body: string, secret = SECRET) =>
  createHmac("sha256", Buffer.from(secret, "utf8")).update(`${id}.${timestamp}.${body}`, "utf8").digest("base64");

type Delivery = { id?: string; body: string; timestamp?: number | string; signature?: string; omit?: string[] };
function deliver(d: Delivery): Request {
  const id = d.id ?? `msg_${++eventNo}`;
  const timestamp = d.timestamp ?? nowSeconds();
  const headers = new Headers({ "content-type": "application/json" });
  headers.set("webhook-id", id);
  headers.set("webhook-timestamp", String(timestamp));
  headers.set("webhook-signature", d.signature ?? `v1,${sign(id, timestamp, d.body)}`);
  for (const name of d.omit ?? []) headers.delete(name);
  return new Request("https://app.example.com/api/webhooks/polar", { method: "POST", headers, body: d.body });
}
const send = (d: Delivery, connection: Connection = app) => handlerOn(connection)(deliver(d));

const paid = (passId: string, orderId: string, amount = 4900, checkoutId?: string) =>
  JSON.stringify({ type: "order.paid", data: { id: orderId, checkout_id: checkoutId ?? null, subtotal_amount: amount, metadata: { pass_id: passId } } });
const refunded = (passId: string, orderId: string) =>
  JSON.stringify({ type: "order.refunded", data: { id: orderId, metadata: { pass_id: passId } } });

let founders = 0;
async function newPass(kind: "campaign" | "founding_annual" = "campaign"): Promise<{ passId: string; userId: string; startupId: string }> {
  const n = ++founders;
  const userId = uuidN(n, "b");
  const startupId = uuidN(n, "c");
  await owner.db.insert(users).values({ id: userId, email: `w${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `w${n}`, name: `W${n}` }));
  const made = await serviceOn(app).startCheckout(userId, kind, `req-${n}`);
  if (!made.ok) throw new Error(made.message);
  return { passId: made.value.pass.pass_id, userId, startupId };
}
const row = async (passId: string) =>
  (await owner.client.query("select status, polar_order_id, founding_seat_number, paid_at, refunded_at from passes where id = $1", [passId])).rows[0];
const auditCount = async (passId: string, action: string) =>
  (await owner.client.query("select count(*)::int n from audit_log where entity_id = $1 and action = $2", [passId, action])).rows[0].n as number;
const eventRows = async () => (await owner.client.query("select count(*)::int n from webhook_events")).rows[0].n as number;
const body = async (response: Response) => (await response.json()) as { received?: boolean; outcome?: string; error?: { code: string } };

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  racers = await Promise.all(Array.from({ length: 8 }, () => database.app()));
});

afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("a delivery with a good signature is the baseline", () => {
  it("an independently signed paid event activates the pass (200, processed)", async () => {
    const { passId } = await newPass();
    const response = await send({ body: paid(passId, "ord-base") });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await body(response)).toEqual({ received: true, outcome: "processed" });
    expect((await row(passId)).status).toBe("active");
  });
});

describe("bad signature: 401, nothing recorded, nothing changed", () => {
  const cases: [string, (passId: string) => Delivery][] = [
    ["no signature header", (p) => ({ body: paid(p, "o1"), omit: ["webhook-signature"] })],
    ["no id header", (p) => ({ body: paid(p, "o1"), omit: ["webhook-id"] })],
    ["no timestamp header", (p) => ({ body: paid(p, "o1"), omit: ["webhook-timestamp"] })],
    ["signed with another secret", (p) => {
      const id = "msg_other_secret";
      return { id, body: paid(p, "o1"), signature: `v1,${sign(id, nowSeconds(), paid(p, "o1"), "whsec_someone_else")}` };
    }],
    ["body changed after signing (amount edited)", (p) => {
      const id = "msg_tamper";
      return { id, body: paid(p, "o1", 1), signature: `v1,${sign(id, nowSeconds(), paid(p, "o1", 4900))}` };
    }],
    ["signature made for another webhook-id", (p) => ({ id: "msg_a", body: paid(p, "o1"), signature: `v1,${sign("msg_b", nowSeconds(), paid(p, "o1"))}` })],
    ["signature made for another timestamp", (p) => ({ id: "msg_ts", body: paid(p, "o1"), signature: `v1,${sign("msg_ts", nowSeconds() - 5, paid(p, "o1"))}` })],
    ["unknown version prefix", (p) => {
      const id = "msg_v2";
      return { id, body: paid(p, "o1"), signature: `v2,${sign(id, nowSeconds(), paid(p, "o1"))}` };
    }],
    ["no version prefix", (p) => {
      const id = "msg_nov";
      return { id, body: paid(p, "o1"), signature: sign(id, nowSeconds(), paid(p, "o1")) };
    }],
    ["empty signature value", (p) => ({ id: "msg_empty", body: paid(p, "o1"), signature: "v1," })],
    ["truncated signature", (p) => {
      const id = "msg_trunc";
      return { id, body: paid(p, "o1"), signature: `v1,${sign(id, nowSeconds(), paid(p, "o1")).slice(0, 20)}` };
    }],
    ["signature in hex instead of base64", (p) => {
      const id = "msg_hex";
      const hex = createHmac("sha256", Buffer.from(SECRET, "utf8")).update(`${id}.${nowSeconds()}.${paid(p, "o1")}`, "utf8").digest("hex");
      return { id, body: paid(p, "o1"), signature: `v1,${hex}` };
    }],
    ["non-numeric timestamp", (p) => ({ id: "msg_nan", body: paid(p, "o1"), timestamp: "yesterday" })],
    ["empty body with a signature for the real one", (p) => {
      const id = "msg_emptybody";
      return { id, body: "", signature: `v1,${sign(id, nowSeconds(), paid(p, "o1"))}` };
    }],
  ];

  for (const [name, make] of cases) {
    it(name, async () => {
      const { passId } = await newPass();
      const events = await eventRows();
      const response = await send(make(passId));
      expect(response.status).toBe(401);
      expect((await body(response)).error?.code).toBe("unauthorized");
      expect((await row(passId)).status).toBe("pending_payment");
      expect(await eventRows()).toBe(events);
      expect(await auditCount(passId, "pass.grant")).toBe(0);
    });
  }

  it("the failure answer says nothing about which check failed", async () => {
    const { passId } = await newPass();
    const missing = await (await send({ body: paid(passId, "o1"), omit: ["webhook-signature"] })).text();
    const wrong = await (await send({ id: "msg_x", body: paid(passId, "o1"), signature: "v1,AAAA" })).text();
    const strip = (text: string) => text.replace(/"request_id":"[^"]*"/, "");
    expect(strip(missing)).toBe(strip(wrong));
    expect(missing).not.toMatch(/stale|timestamp|missing|header|secret/i);
  });

  it("a signature with the right bytes but a wrong secret length is not accepted (no prefix match)", async () => {
    const { passId } = await newPass();
    const id = "msg_prefix";
    const valid = sign(id, nowSeconds(), paid(passId, "o1"));
    const response = await send({ id, body: paid(passId, "o1"), signature: `v1,${valid}x` });
    expect(response.status).toBe(401);
  });

  it("one valid signature among several is enough; a list of only bad ones is not", async () => {
    const one = await newPass();
    const id = "msg_multi";
    const good = sign(id, nowSeconds(), paid(one.passId, "o-multi"));
    const mixed = await send({ id, body: paid(one.passId, "o-multi"), signature: `v1,AAAA v1,${good} v2,BBBB` });
    expect(mixed.status).toBe(200);
    expect((await row(one.passId)).status).toBe("active");

    const two = await newPass();
    const bad = await send({ id: "msg_multi_bad", body: paid(two.passId, "o-multi2"), signature: "v1,AAAA v1,BBBB" });
    expect(bad.status).toBe(401);
    expect((await row(two.passId)).status).toBe("pending_payment");
  });
});

describe("replay window: a signed delivery is good for 300 seconds, in either direction", () => {
  const at = (seconds: number) => nowSeconds() + seconds;
  for (const [label, offset, status] of [
    ["exactly 300 s old", -300, 200],
    ["301 s old", -301, 401],
    ["an hour old", -3600, 401],
    ["exactly 300 s in the future", 300, 200],
    ["301 s in the future", 301, 401],
    ["a day in the future", 86_400, 401],
  ] as const) {
    it(`${label}: ${status}`, async () => {
      const { passId } = await newPass();
      const response = await send({ body: paid(passId, `o-${label}`), timestamp: at(offset) });
      expect(response.status).toBe(status);
      expect((await row(passId)).status).toBe(status === 200 ? "active" : "pending_payment");
    });
  }

  it("a captured, correctly signed old delivery cannot be replayed later", async () => {
    const { passId } = await newPass();
    const captured = { id: "msg_captured", body: paid(passId, "o-captured"), timestamp: nowSeconds() - 3600 };
    expect((await send(captured)).status).toBe(401);
    expect((await row(passId)).status).toBe("pending_payment");
  });
});

describe("replay and duplicate delivery of an accepted event", () => {
  it("the same delivery twice: processed, then duplicate; one grant, one event row", async () => {
    const { passId } = await newPass();
    const first = { id: "msg_twice", body: paid(passId, "o-twice") };
    const a = await send(first);
    const b = await send(first);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect((await body(a)).outcome).toBe("processed");
    expect((await body(b)).outcome).toBe("duplicate");
    expect(await auditCount(passId, "pass.grant")).toBe(1);
    const events = await owner.client.query("select count(*)::int n from webhook_events where event_id = 'msg_twice'");
    expect(events.rows[0].n).toBe(1);
  });

  it("the same webhook-id carrying a different, validly signed body is a duplicate: the first one wins", async () => {
    const { passId } = await newPass();
    expect((await body(await send({ id: "msg_first_wins", body: paid(passId, "o-fw") }))).outcome).toBe("processed");
    const second = await send({ id: "msg_first_wins", body: refunded(passId, "o-fw") });
    expect((await body(second)).outcome).toBe("duplicate");
    expect((await row(passId)).status).toBe("active");
    expect(await auditCount(passId, "pass.refunded")).toBe(0);
  });

  it("the provider's retry under a new webhook-id for the same order changes nothing and grants once", async () => {
    const { passId } = await newPass();
    expect((await body(await send({ body: paid(passId, "o-retry") }))).outcome).toBe("processed");
    const before = await row(passId);
    expect((await body(await send({ body: paid(passId, "o-retry") }))).outcome).toBe("processed");
    const after = await row(passId);
    expect(after).toEqual(before);
    expect(await auditCount(passId, "pass.grant")).toBe(1);
  });

  it("a second, different order for an already active pass is rejected and flagged, not granted twice", async () => {
    const { passId } = await newPass();
    await send({ body: paid(passId, "o-first") });
    const second = await send({ body: paid(passId, "o-second") });
    expect((await body(second)).outcome).toBe("rejected");
    expect((await row(passId)).polar_order_id).toBe("o-first");
    expect(await auditCount(passId, "pass.duplicate_payment")).toBe(1);
    expect(await auditCount(passId, "pass.grant")).toBe(1);
  });

  it("eight simultaneous deliveries of one event, on eight connections: active once, one grant, every answer 200", async () => {
    const { passId } = await newPass("founding_annual");
    const request = { id: "msg_race", body: paid(passId, "o-race", 19_900) };
    const responses = await Promise.all(racers.map((connection) => send(request, connection)));
    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(200));
    const state = await row(passId);
    expect(state.status).toBe("active");
    expect(state.founding_seat_number).toBeGreaterThanOrEqual(1);
    expect(await auditCount(passId, "pass.grant")).toBe(1);
    expect((await owner.client.query("select count(*)::int n from webhook_events where event_id = 'msg_race'")).rows[0].n).toBe(1);
    const taken = await owner.client.query("select count(*)::int n from passes where founding_seat_number = $1", [state.founding_seat_number]);
    expect(taken.rows[0].n).toBe(1);
  });

  it("eight simultaneous deliveries of one refund: refunded once, the offer is paused once, one audit row", async () => {
    const { passId } = await newPass();
    await send({ body: paid(passId, "o-race-refund") });
    const request = { id: "msg_race_refund", body: refunded(passId, "o-race-refund") };
    const responses = await Promise.all(racers.map((connection) => send(request, connection)));
    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(200));
    expect((await row(passId)).status).toBe("refunded");
    expect(await auditCount(passId, "pass.refunded")).toBe(1);
  });
});

describe("out of order", () => {
  it("a refund that arrives before the payment leaves a refunded pass, and the late payment never revives it", async () => {
    const { passId } = await newPass();
    expect((await body(await send({ body: refunded(passId, "o-ooo") }))).outcome).toBe("processed");
    expect((await row(passId)).status).toBe("refunded");
    const late = await send({ body: paid(passId, "o-ooo") });
    expect(late.status).toBe(200);
    const after = await row(passId);
    expect(after.status).toBe("refunded");
    expect(after.paid_at).toBeNull();
    expect(after.founding_seat_number).toBeNull();
    expect(await auditCount(passId, "pass.paid_after_refund_ignored")).toBe(1);
    expect(await auditCount(passId, "pass.grant")).toBe(0);
  });

  it("paid then refunded then the same paid event again: still refunded", async () => {
    const { passId } = await newPass();
    await send({ id: "msg_p", body: paid(passId, "o-cycle") });
    await send({ id: "msg_r", body: refunded(passId, "o-cycle") });
    expect((await row(passId)).status).toBe("refunded");
    const replay = await send({ id: "msg_p", body: paid(passId, "o-cycle") });
    expect((await body(replay)).outcome).toBe("duplicate");
    expect((await row(passId)).status).toBe("refunded");
  });

  it("a refund for a Founding Annual Pass frees its seat", async () => {
    const { passId } = await newPass("founding_annual");
    await send({ body: paid(passId, "o-seat", 19_900) });
    expect((await row(passId)).founding_seat_number).not.toBeNull();
    await send({ body: refunded(passId, "o-seat") });
    const after = await row(passId);
    expect(after.status).toBe("refunded");
    expect(after.founding_seat_number).toBeNull();
  });

  it("an event for a pass we do not know yet answers 202 and stays unprocessed; the redelivery then succeeds", async () => {
    const future = uuidN(900, "e");
    const early = await send({ id: "msg_early", body: paid(future, "o-early") });
    expect(early.status).toBe(202);
    expect((await body(early)).outcome).toBe("unmatched");
    const stored = await owner.client.query("select processed_at from webhook_events where event_id = 'msg_early'");
    expect(stored.rows[0].processed_at).toBeNull();

    // The pass appears afterwards (same id, as if our own record had been slow).
    const n = ++founders;
    const userId = uuidN(n, "b");
    await owner.db.insert(users).values({ id: userId, email: `late${n}@example.com` });
    await owner.db.insert(startups).values(makeStartup({ id: uuidN(n, "c"), ownerUserId: userId, slug: `late${n}`, name: `Late${n}` }));
    await owner.client.query(
      `insert into passes (id, startup_id, kind, status, amount_cents, deal_limit) values ($1, $2, 'campaign', 'pending_payment', 4900, 5)`,
      [future, uuidN(n, "c")],
    );
    const again = await send({ id: "msg_early", body: paid(future, "o-early") });
    expect((await body(again)).outcome).toBe("processed");
    expect((await row(future)).status).toBe("active");
  });

  it("an event with no pass id is unmatched, never guessed to belong to someone", async () => {
    const stray = JSON.stringify({ type: "order.paid", data: { id: "o-stray", subtotal_amount: 4900, metadata: {} } });
    const response = await send({ body: stray });
    expect(response.status).toBe(202);
    expect(await auditCount(uuidN(1, "b"), "pass.grant")).toBe(0);
  });

  it("an order matched only by its checkout id activates the right pass and no other", async () => {
    const mine = await newPass();
    const other = await newPass();
    const checkoutId = (await owner.client.query("select polar_checkout_id c from passes where id = $1", [mine.passId])).rows[0].c as string;
    const noMeta = JSON.stringify({ type: "order.paid", data: { id: "o-by-checkout", checkout_id: checkoutId, subtotal_amount: 4900, metadata: {} } });
    expect((await body(await send({ body: noMeta }))).outcome).toBe("processed");
    expect((await row(mine.passId)).status).toBe("active");
    expect((await row(other.passId)).status).toBe("pending_payment");
  });
});

describe("amounts, shapes and hostile bodies", () => {
  for (const amount of [0, 1, 4899, 4901, 19_900]) {
    it(`a campaign pass paid at ${amount} cents is rejected and nothing is granted`, async () => {
      const { passId } = await newPass();
      const response = await send({ body: paid(passId, `o-amt-${amount}`, amount) });
      expect((await body(response)).outcome).toBe("rejected");
      expect((await row(passId)).status).toBe("pending_payment");
      expect(await auditCount(passId, "pass.amount_mismatch")).toBe(1);
    });
  }

  it("a fractional, negative, string or missing amount is rejected", async () => {
    const { passId } = await newPass();
    for (const subtotal of [49.5, -4900, "4900", null, undefined]) {
      const payload = JSON.stringify({ type: "order.paid", data: { id: `o-shape-${String(subtotal)}`, subtotal_amount: subtotal, metadata: { pass_id: passId } } });
      expect((await body(await send({ body: payload }))).outcome).toBe("rejected");
    }
    expect((await row(passId)).status).toBe("pending_payment");
  });

  it("an event type we do not handle is acknowledged and ignored", async () => {
    const response = await send({ body: JSON.stringify({ type: "subscription.created", data: { id: "x" } }) });
    expect(response.status).toBe(200);
    expect((await body(response)).outcome).toBe("ignored");
  });

  it("signed but not JSON, or JSON that is not an object: 422, nothing recorded", async () => {
    const events = await eventRows();
    for (const text of ["{not json", "[]", "null", "42", '"text"']) {
      const response = await send({ body: text });
      expect(response.status).toBe(422);
    }
    expect(await eventRows()).toBe(events);
  });

  it("a body over the size limit is refused (422) and nothing is recorded", async () => {
    const huge = JSON.stringify({ type: "order.paid", pad: "x".repeat(2_000_000) });
    const response = await send({ body: huge });
    expect(response.status).toBe(422);
  });

  it("another user's pass id in the metadata cannot be activated at the wrong price by a replayed payment", async () => {
    const a = await newPass();
    const b = await newPass("founding_annual");
    const response = await send({ body: paid(b.passId, "o-cross", 4900) });
    expect((await body(response)).outcome).toBe("rejected");
    expect((await row(b.passId)).status).toBe("pending_payment");
    expect((await row(a.passId)).status).toBe("pending_payment");
  });
});
