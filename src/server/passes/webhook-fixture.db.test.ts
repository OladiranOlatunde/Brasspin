import { afterAll, beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { CAMPAIGN_PASS_PRICE_CENTS } from "@/config/constants";
import { makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createWebhookHandler } from "@/server/passes/handlers";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";
import { signWebhook } from "@/server/passes/signature";

// WEBHOOK SHAPE FIXTURE. The events below are built at run time in the shape the code handles: a Standard Webhooks
// delivery (headers webhook-id, webhook-timestamp, webhook-signature "v1,<base64 HMAC-SHA256 of id.timestamp.body>")
// carrying an `order.paid` or `order.refunded` event with the pass id in `metadata`.
//
// NOT VERIFIED against a real Polar sandbox event. The shape is what this repository's code and ADR-035 assume;
// it was not checked against Polar's documentation (the docs host was unreachable from this session) or against a
// delivery from a Polar sandbox. The founder has not created the products yet. Check the first real delivery.
// The secret is built at run time from a repeated character: it is not key-shaped and is not a real secret.

const SECRET = "s".repeat(40);
const NOW = new Date("2026-12-05T12:00:00.000Z");
const ts = (at: Date = NOW) => String(Math.floor(at.getTime() / 1000));
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let ids = 0;
const newId = () => `55555555-5555-4555-8555-${String(++ids).padStart(12, "0")}`;
const checkout: CheckoutClient = { create: async () => ({ checkoutId: `co_${++ids}`, url: "https://pay.example.com/c" }) };

const passService = () =>
  createPassService({
    repo: createDrizzlePassRepository(app.db),
    checkout,
    products: { campaign: "prod_c", founding: "prod_f" },
    appOrigin: "https://app.example.com",
    now: () => NOW,
    newId,
  });
const handler = () => createWebhookHandler({ service: passService(), secret: SECRET, now: () => NOW });

function delivery(id: string, body: string, over: { timestamp?: string; secret?: string } = {}): Request {
  const timestamp = over.timestamp ?? ts();
  return new Request("https://app.example.com/api/webhooks/polar", {
    method: "POST",
    headers: { "content-type": "application/json", "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": `v1,${signWebhook(over.secret ?? SECRET, id, timestamp, body)}` },
    body,
  });
}
const orderPaid = (passId: string, orderId: string, amount = CAMPAIGN_PASS_PRICE_CENTS) =>
  JSON.stringify({ type: "order.paid", data: { id: orderId, checkout_id: null, subtotal_amount: amount, total_amount: amount, metadata: { pass_id: passId } } });

async function pendingPass(n: number): Promise<string> {
  const userId = `${String(n).repeat(8)}-0000-4000-8000-000000000001`;
  const startupId = `${String(n).repeat(8)}-0000-4000-8000-000000000002`;
  await owner.db.insert(users).values({ id: userId, email: `w${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `w${n}`, name: `W${n}` }));
  const started = await passService().startCheckout(userId, "campaign", `wh-${n}`);
  if (!started.ok) throw new Error(started.message);
  return started.value.pass.pass_id;
}
const statusOf = async (id: string) => (await owner.client.query("select status from passes where id = $1", [id])).rows[0].status as string;
const eventRows = async (id: string) => (await owner.client.query("select processed_at from webhook_events where provider = 'polar' and event_id = $1", [id])).rows;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
});
afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});
afterEach(() => vi.restoreAllMocks());

describe("Polar webhook shape fixture (NOT VERIFIED against a real Polar sandbox event)", () => {
  it("a validly signed order.paid activates the pass (200 processed) and records the event as processed", async () => {
    const passId = await pendingPass(1);
    const response = await handler()(delivery("evt_valid", orderPaid(passId, "ord_1")));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true, outcome: "processed" });
    expect(await statusOf(passId)).toBe("active");
    expect(await eventRows("evt_valid")).toHaveLength(1);
  });

  it("a wrong signature, a wrong secret and a tampered body are 401 and change nothing", async () => {
    const passId = await pendingPass(2);
    const body = orderPaid(passId, "ord_2");
    const wrongSecret = await handler()(delivery("evt_ws", body, { secret: "t".repeat(40) }));
    const tampered = new Request("https://app.example.com/api/webhooks/polar", {
      method: "POST",
      headers: { "webhook-id": "evt_tm", "webhook-timestamp": ts(), "webhook-signature": `v1,${signWebhook(SECRET, "evt_tm", ts(), body)}` },
      body: body.replace("ord_2", "ord_X"),
    });
    const garbage = new Request("https://app.example.com/api/webhooks/polar", {
      method: "POST",
      headers: { "webhook-id": "evt_gb", "webhook-timestamp": ts(), "webhook-signature": "v1,not-a-signature" },
      body,
    });
    for (const response of [wrongSecret, await handler()(tampered), await handler()(garbage)]) expect(response.status).toBe(401);
    expect(await statusOf(passId)).toBe("pending_payment");
    expect(await eventRows("evt_ws")).toHaveLength(0);
  });

  it("a stale or future timestamp is 401 even with a correct signature", async () => {
    const passId = await pendingPass(3);
    const body = orderPaid(passId, "ord_3");
    for (const skewMs of [-301_000, 301_000]) {
      const response = await handler()(delivery("evt_stale", body, { timestamp: ts(new Date(NOW.getTime() + skewMs)) }));
      expect(response.status).toBe(401);
    }
    expect(await statusOf(passId)).toBe("pending_payment");
  });

  it("replaying the same webhook-id is idempotent: 200 duplicate, one event row, the pass unchanged", async () => {
    const passId = await pendingPass(4);
    const body = orderPaid(passId, "ord_4");
    const first = await handler()(delivery("evt_replay", body));
    const second = await handler()(delivery("evt_replay", body));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect((await second.json()).outcome).toBe("duplicate");
    expect(await eventRows("evt_replay")).toHaveLength(1);
    expect(await statusOf(passId)).toBe("active");
  });

  it("a validly signed body that is not JSON, or not an object, is 422 and reaches nothing", async () => {
    for (const [i, body] of ["{not json", "[]", '"text"'].entries()) {
      const response = await handler()(delivery(`evt_bad_${i}`, body));
      expect(response.status).toBe(422);
      expect(await eventRows(`evt_bad_${i}`)).toHaveLength(0);
    }
  });

  it("an unknown event type is safely ignored: 200, recorded as processed, no pass touched", async () => {
    const passId = await pendingPass(5);
    const body = JSON.stringify({ type: "customer.created", data: { id: "cus_1", metadata: { pass_id: passId } } });
    const response = await handler()(delivery("evt_unknown", body));
    expect(response.status).toBe(200);
    expect((await response.json()).outcome).toBe("ignored");
    expect(await statusOf(passId)).toBe("pending_payment");
    expect(await eventRows("evt_unknown")).toHaveLength(1);
  });

  it("an order.paid for a pass we do not know is 202 (left unprocessed), not an error and not invented", async () => {
    const response = await handler()(delivery("evt_unmatched", orderPaid("33333333-3333-4333-8333-333333333333", "ord_9")));
    expect(response.status).toBe(202);
  });

  it("an order.refunded after payment refunds the pass (200)", async () => {
    const passId = await pendingPass(6);
    await handler()(delivery("evt_pay6", orderPaid(passId, "ord_6")));
    const body = JSON.stringify({ type: "order.refunded", data: { id: "ord_6", metadata: { pass_id: passId } } });
    const response = await handler()(delivery("evt_ref6", body));
    expect(response.status).toBe(200);
    expect(await statusOf(passId)).toBe("refunded");
  });

  it("the webhook secret appears in no log line and no response body, on success or failure", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => undefined));
    const passId = await pendingPass(7);
    const responses = [
      await handler()(delivery("evt_log_ok", orderPaid(passId, "ord_7"))),
      await handler()(delivery("evt_log_bad", orderPaid(passId, "ord_7"), { secret: "t".repeat(40) })),
      await handler()(delivery("evt_log_json", "{nope")),
    ];
    const seen = [
      ...spies.flatMap((spy) => spy.mock.calls.map((call) => JSON.stringify(call))),
      ...(await Promise.all(responses.map((r) => r.text()))),
    ].join("\n");
    expect(seen).not.toContain(SECRET);
    expect(seen).not.toContain("t".repeat(40));
  });
});
