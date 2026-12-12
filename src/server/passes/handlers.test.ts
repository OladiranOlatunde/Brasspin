import { describe, expect, it, vi } from "vitest";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createPassHandlers, createWebhookHandler } from "@/server/passes/handlers";
import { signWebhook } from "@/server/passes/signature";
import type { PassService } from "@/server/passes/service";

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-05T12:00:00.000Z");
const USER = "11111111-1111-4111-8111-111111111111";
const PASS = "22222222-2222-4222-8222-222222222222";
const SECRET = "webhook-secret-0123456789";

function setup(opts: { user?: string | null; deny?: boolean } = {}) {
  const service = {
    startCheckout: vi.fn(async () => ({ ok: true as const, value: { pass: { pass_id: PASS }, checkout_url: "https://pay.example.com/x" } })),
    listPasses: vi.fn(async () => ({ ok: true as const, value: { items: [] } })),
    getPass: vi.fn(async () => ({ ok: true as const, value: { pass_id: PASS } })),
    seats: vi.fn(async () => ({ seats_total: 20, seats_left: 3 })),
    handleWebhook: vi.fn(async () => "processed" as const),
  };
  const handlers = createPassHandlers({
    service: service as unknown as PassService,
    getUserId: async () => (opts.user === undefined ? USER : opts.user),
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => NOW, onHousekeepingError: () => {} }),
    limit: async () => (opts.deny ? { allowed: false, retryAfterSeconds: 9 } : { allowed: true, remaining: 1 }),
  });
  return { service, handlers };
}
let keys = 0;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/v1/passes`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", "idempotency-key": `k-${++keys}`, ...headers },
    body: JSON.stringify(body),
  });

describe("POST /api/v1/passes", () => {
  it("a foreign Origin is 403 and nothing runs", async () => {
    const { handlers, service } = setup();
    expect((await handlers.create(post({ kind: "campaign" }, { origin: "https://evil.example" }))).status).toBe(403);
    expect(service.startCheckout).not.toHaveBeenCalled();
  });
  it("no Idempotency-Key is 422 naming it", async () => {
    const { handlers, service } = setup();
    const request = post({ kind: "campaign" });
    request.headers.delete("idempotency-key");
    const response = await handlers.create(request);
    expect(response.status).toBe(422);
    expect(JSON.stringify(await response.json())).toContain("Idempotency-Key");
    expect(service.startCheckout).not.toHaveBeenCalled();
  });
  it("not signed in is 401", async () => {
    expect((await setup({ user: null }).handlers.create(post({ kind: "campaign" }))).status).toBe(401);
  });
  it("only the two kinds and nothing else in the body", async () => {
    const { handlers } = setup();
    expect((await handlers.create(post({ kind: "premium" }))).status).toBe(422);
    expect((await handlers.create(post({ kind: "campaign", price: 1 }))).status).toBe(422);
    expect((await handlers.create(post({}))).status).toBe(422);
  });
  it("creates once for a repeated key, answering 201 with the checkout link", async () => {
    const { handlers, service } = setup();
    const first = await handlers.create(post({ kind: "campaign" }, { "idempotency-key": "same" }));
    const again = await handlers.create(post({ kind: "campaign" }, { "idempotency-key": "same" }));
    expect(first.status).toBe(201);
    expect(again.status).toBe(201);
    expect(service.startCheckout).toHaveBeenCalledOnce();
  });
  it("429 with Retry-After when the daily checkout limit is spent", async () => {
    const response = await setup({ deny: true }).handlers.create(post({ kind: "campaign" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("9");
  });
});

describe("reads", () => {
  it("the seat counter is public and cacheable for a minute, with no user data", async () => {
    const response = await setup({ user: null }).handlers.seats();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=60");
    expect(await response.json()).toEqual({ seats_total: 20, seats_left: 3 });
  });
  it("passes are private and need a session; a bad id is 404", async () => {
    expect((await setup({ user: null }).handlers.list(new Request(`${ORIGIN}/x`))).status).toBe(401);
    const { handlers } = setup();
    expect((await handlers.list(new Request(`${ORIGIN}/x`))).headers.get("cache-control")).toBe("private, no-store");
    expect((await handlers.get(new Request(`${ORIGIN}/x`), "nope")).status).toBe(404);
  });
});

describe("POST /api/webhooks/polar", () => {
  const body = JSON.stringify({ type: "order.paid", data: { id: "o" } });
  const ts = String(Math.floor(NOW.getTime() / 1000));
  const request = (over: { headers?: Record<string, string>; body?: string } = {}) =>
    new Request(`${ORIGIN}/api/webhooks/polar`, {
      method: "POST",
      headers: { "webhook-id": "evt_1", "webhook-timestamp": ts, "webhook-signature": `v1,${signWebhook(SECRET, "evt_1", ts, over.body ?? body)}`, ...over.headers },
      body: over.body ?? body,
    });
  const make = () => {
    const service = { handleWebhook: vi.fn(async () => "processed" as string) };
    return { service, handle: createWebhookHandler({ service: service as unknown as PassService, secret: SECRET, now: () => NOW }) };
  };

  it("a valid signature reaches the service with the delivery id", async () => {
    const { handle, service } = make();
    const response = await handle(request());
    expect(response.status).toBe(200);
    expect(service.handleWebhook).toHaveBeenCalledWith("evt_1", { type: "order.paid", data: { id: "o" } }, expect.any(String));
  });
  it("a bad signature, a tampered body, a stale timestamp and missing headers are 401 and reach nothing", async () => {
    const { handle, service } = make();
    expect((await handle(request({ headers: { "webhook-signature": "v1,AAAA" } }))).status).toBe(401);
    expect((await handle(request({ body: body + " " , headers: { "webhook-signature": `v1,${signWebhook(SECRET, "evt_1", ts, body)}` } }))).status).toBe(401);
    expect((await handle(request({ headers: { "webhook-timestamp": String(Number(ts) - 3600) } }))).status).toBe(401);
    expect((await handle(new Request(`${ORIGIN}/x`, { method: "POST", body }))).status).toBe(401);
    expect(service.handleWebhook).not.toHaveBeenCalled();
  });
  it("needs no Origin or session: the signature is the credential", async () => {
    expect((await make().handle(request())).status).toBe(200);
  });
  it("an unmatched event is 202 so it stays unprocessed; a duplicate is 200", async () => {
    const { handle, service } = make();
    service.handleWebhook.mockResolvedValueOnce("unmatched");
    expect((await handle(request())).status).toBe(202);
    service.handleWebhook.mockResolvedValueOnce("duplicate");
    expect((await handle(request())).status).toBe(200);
  });
  it("a signed body that is not a JSON object is 422", async () => {
    const { handle } = make();
    const raw = "[1,2]";
    expect((await handle(request({ body: raw }))).status).toBe(422);
  });
});
