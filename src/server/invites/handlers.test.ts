import { describe, expect, it, vi } from "vitest";
import { INVITES_PER_ADDRESS_PER_DAY, INVITES_PER_FOUNDER_PER_DAY, INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE } from "@/config/constants";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createInviteHandlers } from "@/server/invites/handlers";
import type { InviteService } from "@/server/invites/service";

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-04T12:00:00.000Z");
const USER = "11111111-1111-4111-8111-111111111111";
const OFFER = "33333333-3333-4333-8333-333333333333";
const INVITE = "44444444-4444-4444-8444-444444444444";
const TOKEN = "abcdefghijklmnopqrstuv";
const view = { invite_id: INVITE, status: "pending" };

function setup(opts: { user?: string | null; deny?: string } = {}) {
  const service = {
    createInvite: vi.fn(async () => ({ ok: true as const, value: view })),
    listInvites: vi.fn(async () => ({ ok: true as const, value: { items: [] } })),
    resendInvite: vi.fn(async () => ({ ok: true as const, value: view })),
    revokeInvite: vi.fn(async () => ({ ok: true as const, value: view })),
    viewInvite: vi.fn(async () => ({ ok: true as const, value: {} })),
    declineInvite: vi.fn(async () => ({ ok: true as const, value: { status: "declined" } })),
    stopInvites: vi.fn(async () => ({ ok: true as const, value: { status: "declined" } })),
    acceptInvite: vi.fn(async () => ({ ok: true as const, value: { deal_id: INVITE, created: true } })),
    expirePending: vi.fn(async () => []),
  };
  const limits: string[] = [];
  const handlers = createInviteHandlers({
    service: service as unknown as InviteService,
    getUserId: async () => (opts.user === undefined ? USER : opts.user),
    appOrigin: ORIGIN,
    sealResponse: createBodySeal(["handlers", "test", "value"].join("-").padEnd(32, "x")),
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => NOW, onHousekeepingError: () => {} }),
    limit: async (request) => {
      limits.push(`${request.scope}:${request.limit}`);
      return opts.deny === request.scope ? { allowed: false, retryAfterSeconds: 42 } : { allowed: true, remaining: 1 };
    },
    hashAddress: (email) => `h(${email})`,
    sendSignInLink: async () => {},
    defer: () => {},
  });
  return { service, handlers, limits };
}

let keys = 0;
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, "idempotency-key": `k-${++keys}`, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const withoutKey = (request: Request) => {
  request.headers.delete("idempotency-key");
  return request;
};
const body = { email: "bea@example.com" };

describe("Origin and Idempotency-Key (OQ-56, OQ-60)", () => {
  const cases: [string, (h: ReturnType<typeof setup>["handlers"], r: Request) => Promise<Response>, string, unknown][] = [
    ["create", (h, r) => h.create(r, OFFER), `/api/v1/offers/${OFFER}/invites`, body],
    ["resend", (h, r) => h.resend(r, OFFER, INVITE), `/x`, undefined],
    ["revoke", (h, r) => h.revoke(r, OFFER, INVITE), `/x`, undefined],
    ["accept", (h, r) => h.accept(r, TOKEN), `/x`, { display_name: "Bea Creator", adult_attested: true }],
  ];
  for (const [name, call, path, payload] of cases) {
    it(`${name}: a foreign Origin is 403 before the session or the service is touched`, async () => {
      const { handlers, service } = setup();
      const response = await call(handlers, post(path, payload, { origin: "https://evil.example" }));
      expect(response.status).toBe(403);
      expect(Object.values(service).every((fn) => fn.mock.calls.length === 0)).toBe(true);
    });
    it(`${name}: no Idempotency-Key is 422 naming it, and nothing runs`, async () => {
      const { handlers, service } = setup();
      const response = await call(handlers, withoutKey(post(path, payload)));
      expect(response.status).toBe(422);
      expect(JSON.stringify(await response.json())).toContain("Idempotency-Key");
      expect(Object.values(service).every((fn) => fn.mock.calls.length === 0)).toBe(true);
    });
    it(`${name}: not signed in is 401`, async () => {
      const { handlers } = setup({ user: null });
      expect((await call(handlers, post(path, payload))).status).toBe(401);
    });
  }

  it("decline and stop need the app's Origin but no session", async () => {
    const { handlers, service } = setup({ user: null });
    expect((await handlers.decline(post("/x", undefined, { origin: "https://evil.example" }), TOKEN)).status).toBe(403);
    expect((await handlers.stop(post("/x"), TOKEN)).status).toBe(200);
    expect(service.stopInvites).toHaveBeenCalledOnce();
    expect(service.declineInvite).not.toHaveBeenCalled();
  });
});

describe("responses", () => {
  it("create answers 201, a retry with the same key replays the first answer once", async () => {
    const { handlers, service } = setup();
    const first = post(`/api/v1/offers/${OFFER}/invites`, body, { "idempotency-key": "same" });
    const again = post(`/api/v1/offers/${OFFER}/invites`, body, { "idempotency-key": "same" });
    expect((await handlers.create(first, OFFER)).status).toBe(201);
    expect((await handlers.create(again, OFFER)).status).toBe(201);
    expect(service.createInvite).toHaveBeenCalledOnce();
  });

  it("token responses are never cached and send no referrer", async () => {
    const { handlers } = setup();
    const response = await handlers.view(new Request(`${ORIGIN}/api/v1/invites/${TOKEN}`), TOKEN);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("accept is 201 for a new deal and 200 for a replay", async () => {
    const { handlers, service } = setup();
    service.acceptInvite.mockResolvedValueOnce({ ok: true, value: { deal_id: INVITE, created: false } });
    expect((await handlers.accept(post("/x", {}), TOKEN)).status).toBe(200);
    expect((await handlers.accept(post("/x", {}), TOKEN)).status).toBe(201);
  });

  it("unknown fields in the create body are refused", async () => {
    const { handlers } = setup();
    expect((await handlers.create(post("/x", { ...body, role: "admin" }), OFFER)).status).toBe(422);
  });
});

describe("rate limits", () => {
  it("create counts per founder and per invited address, each with its limit", async () => {
    const { handlers, limits } = setup();
    await handlers.create(post("/x", body), OFFER);
    expect(limits).toEqual([`invite_founder:${INVITES_PER_FOUNDER_PER_DAY}`, `invite_address:${INVITES_PER_ADDRESS_PER_DAY}`]);
  });

  for (const scope of ["invite_founder", "invite_address"]) {
    it(`create answers 429 with Retry-After when ${scope} is spent, and creates nothing`, async () => {
      const { handlers, service } = setup({ deny: scope });
      const response = await handlers.create(post("/x", body), OFFER);
      expect(response.status).toBe(429);
      expect(response.headers.get("retry-after")).toBe("42");
      expect(service.createInvite).not.toHaveBeenCalled();
    });
  }

  it("token endpoints are limited per client address", async () => {
    const { handlers, service, limits } = setup({ deny: "invite_token_ip" });
    expect((await handlers.view(new Request(`${ORIGIN}/x`, { headers: { "x-forwarded-for": "203.0.113.9" } }), TOKEN)).status).toBe(429);
    expect((await handlers.accept(post("/x", {}), TOKEN)).status).toBe(429);
    expect(service.viewInvite).not.toHaveBeenCalled();
    expect(service.acceptInvite).not.toHaveBeenCalled();
    expect(limits[0]).toBe(`invite_token_ip:${INVITE_TOKEN_LOOKUPS_PER_IP_PER_MINUTE}`);
  });
});
