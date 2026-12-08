import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createPassHandlers } from "@/server/passes/handlers";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// QA, cross-tenant: one founder must not read, list, buy for or learn anything about another founder's passes.
// Real handlers, service and repository on real Postgres as bp_app. The caller comes from the x-test-user header.

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-07T12:00:00.000Z");
const A = "bbbbbbbb-0000-4000-8000-00000000000a";
const B = "bbbbbbbb-0000-4000-8000-00000000000b";
const A_STARTUP = "cccccccc-0000-4000-8000-00000000000a";
const B_STARTUP = "cccccccc-0000-4000-8000-00000000000b";
const MISSING = "99999999-0000-4000-8000-000000000999";

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let ids = 0;
let checkoutNo = 0;
let keys = 0;
const newId = () => `66666666-6666-4666-8666-${String(++ids).padStart(12, "0")}`;
const checkout: CheckoutClient = { create: async () => ({ checkoutId: `xt_${++checkoutNo}`, url: `https://pay.example.com/xt_${checkoutNo}` }) };

function handlers() {
  const service = createPassService({ repo: createDrizzlePassRepository(app.db), checkout, products: { campaign: "prod_c", founding: "prod_f" }, appOrigin: ORIGIN, now: () => NOW, newId });
  return createPassHandlers({
    service,
    getUserId: async (request) => request.headers.get("x-test-user"),
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => NOW, onHousekeepingError: () => {} }),
    limit: async () => ({ allowed: true, remaining: 99 }),
  });
}
const req = (path: string, user: string | null, init: { method?: string; body?: unknown } = {}) => {
  const headers: Record<string, string> = { origin: ORIGIN, "idempotency-key": `xt-${++keys}` };
  if (user) headers["x-test-user"] = user;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
};
const scrub = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(scrub) : value !== null && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([k]) => !/request/i.test(k)).map(([k, v]) => [k, scrub(v)])) : value;
const shape = async (response: Response) => ({ status: response.status, body: scrub(await response.json()), cache: response.headers.get("cache-control") });

let passOfA = "";

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([{ id: A, email: "a@example.com" }, { id: B, email: "b@example.com" }]);
  await owner.db.insert(startups).values([
    makeStartup({ id: A_STARTUP, ownerUserId: A, slug: "ta", name: "TA" }),
    makeStartup({ id: B_STARTUP, ownerUserId: B, slug: "tb", name: "TB" }),
  ]);
  const made = await handlers().create(req("/api/v1/passes", A, { method: "POST", body: { kind: "campaign" } }));
  expect(made.status).toBe(201);
  passOfA = ((await made.json()) as { pass: { pass_id: string } }).pass.pass_id;
});
afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("passes across founders", () => {
  it("the owner can read their pass", async () => {
    const response = await handlers().get(req(`/api/v1/passes/${passOfA}`, A), passOfA);
    expect(response.status).toBe(200);
  });

  it("another founder reading it gets exactly the answer a missing pass gets", async () => {
    const theirs = await shape(await handlers().get(req(`/api/v1/passes/${passOfA}`, B), passOfA));
    const missing = await shape(await handlers().get(req(`/api/v1/passes/${MISSING}`, B), MISSING));
    expect(theirs.status).toBe(404);
    expect(theirs).toEqual(missing);
    expect(JSON.stringify(theirs.body)).not.toContain(passOfA);
  });

  it("a signed-out visitor is refused the same way for a real pass and a missing one (401, nothing else leaks)", async () => {
    const real = await shape(await handlers().get(req(`/api/v1/passes/${passOfA}`, null), passOfA));
    const missing = await shape(await handlers().get(req(`/api/v1/passes/${MISSING}`, null), MISSING));
    expect(real.status).toBe(401);
    expect(real).toEqual(missing);
  });

  it("the list shows each founder only their own passes", async () => {
    const mine = (await (await handlers().list(req("/api/v1/passes", A))).json()) as { items: { pass_id: string }[] };
    const theirs = (await (await handlers().list(req("/api/v1/passes", B))).json()) as { items: { pass_id: string }[] };
    expect(mine.items.map((i) => i.pass_id)).toContain(passOfA);
    expect(theirs.items.map((i) => i.pass_id)).not.toContain(passOfA);
  });

  it("a founder's checkout is bound to their own startup, whatever else the request carries", async () => {
    const forged = await handlers().create(req("/api/v1/passes", B, { method: "POST", body: { kind: "campaign", startup_id: A_STARTUP } }));
    expect(forged.status).toBe(422);
    const honest = await handlers().create(req("/api/v1/passes", B, { method: "POST", body: { kind: "campaign" } }));
    expect(honest.status).toBe(201);
    const id = ((await honest.json()) as { pass: { pass_id: string } }).pass.pass_id;
    const row = (await owner.client.query("select startup_id from passes where id = $1", [id])).rows[0];
    expect(row.startup_id).toBe(B_STARTUP);
    expect((await owner.client.query("select count(*)::int n from passes where startup_id = $1", [A_STARTUP])).rows[0].n).toBe(1);
  });

  it("the public seat count carries no ids, emails or startup names", async () => {
    const response = await handlers().seats();
    const body = (await response.json()) as Record<string, unknown>;
    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(["seats_left", "seats_total"]);
    expect(Object.values(body).every((v) => typeof v === "number")).toBe(true);
  });

  it("another founder's pass is not an entitlement for their startup", async () => {
    // Make A's pass active, then ask the service about B's startup: B still has nothing.
    await owner.client.query("update passes set status = 'active', polar_order_id = 'ord-xt', paid_at = now() where id = $1", [passOfA]);
    const service = createPassService({ repo: createDrizzlePassRepository(app.db), checkout, products: { campaign: "prod_c", founding: "prod_f" }, appOrigin: ORIGIN, now: () => NOW, newId });
    const forA = await service.checkPublish(A_STARTUP, { id: "dddddddd-0000-4000-8000-000000000001", slotsTotal: 3 });
    expect(forA.ok).toBe(true);
    // B has a pending pass (not paid) from the test above, so publishing is refused with a payment-required answer.
    const forB = await service.checkPublish(B_STARTUP, { id: "dddddddd-0000-4000-8000-000000000002", slotsTotal: 3 });
    expect(!forB.ok && forB.code).toBe("payment_required");
  });
});
