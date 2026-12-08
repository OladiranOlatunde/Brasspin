import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { offers, startups, users } from "@/db/schema";
import { createBodySeal } from "@/server/idempotency/body-seal";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { createIdempotencyStore } from "@/server/idempotency/store.drizzle";
import { createInviteHandlers } from "@/server/invites/handlers";
import { createDrizzleInviteRepository } from "@/server/invites/repository.drizzle";
import { createInviteService } from "@/server/invites/service";
import { hashInviteeEmail, newInviteToken } from "@/server/invites/token";
import { makeOfferRow, makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";

// Real Postgres. B-1 (Codex finding on #124): after create, resend and accept, the idempotency table must not hold
// the raw invite token or the private link in any column, and a replay must still return the original answer.

const ORIGIN = "https://app.example.com";
const OFFER = "55555555-5555-4555-8555-555555555555";
const SECRET = "y".repeat(40);

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let currentUser: string = USER_A;
let ids = 0;
let lastToken = "";
const clock = new Date("2026-12-04T12:00:00.000Z");

const handlers = () =>
  createInviteHandlers({
    service: createInviteService({
      repo: createDrizzleInviteRepository(app.db),
      now: () => clock,
      newId: () => `77777777-7777-4777-8777-${String(++ids).padStart(12, "0")}`,
      newToken: () => {
        lastToken = newInviteToken();
        return lastToken;
      },
      hashSecret: SECRET,
      randomSuffix: () => "abcd",
    }),
    getUserId: async () => currentUser,
    appOrigin: ORIGIN,
    sealResponse: createBodySeal(SECRET),
    idempotency: createIdempotencyRunner({ store: createIdempotencyStore(app.db), now: () => clock, onHousekeepingError: (error) => { throw error; } }),
    limit: async () => ({ allowed: true, remaining: 99 }),
    hashAddress: (email) => hashInviteeEmail(SECRET, email),
    sendSignInLink: async () => {},
    defer: () => {},
  });

const post = (path: string, key: string, body?: unknown) =>
  new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, "idempotency-key": key, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  for (const [id, email] of [[USER_A, "founder@example.com"], [USER_B, "bea@example.com"]] as const) await owner.db.insert(users).values({ id, email });
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(offers).values(makeOfferRow({ id: OFFER, slug: "videos-abcd", status: "live", slotsTotal: 3 }));
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("idempotency storage holds no invite credential (B-1)", () => {
  it("create and accept leave the raw token out of every column, and a replay returns the first answer", async () => {
    currentUser = USER_A;
    const created = await handlers().create(post(`/api/v1/offers/${OFFER}/invites`, "create-1", { email: "bea@example.com", note: null, promo_code: null }), OFFER);
    expect(created.status).toBe(201);
    const first = (await created.json()) as { invite_id: string; private_link_path: string };
    const token = lastToken;
    expect(first.private_link_path).toBe(`/invite/${token}`);

    const replay = await handlers().create(post(`/api/v1/offers/${OFFER}/invites`, "create-1", { email: "bea@example.com", note: null, promo_code: null }), OFFER);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
    expect(((await replay.json()) as { private_link_path: string }).private_link_path).toBe(`/invite/${token}`);

    currentUser = USER_B;
    const accepted = await handlers().accept(post(`/api/v1/invites/${token}/accept`, "accept-1", { display_name: "Bea Creator", adult_attested: true }), token);
    expect(accepted.status).toBe(201);

    const dump = JSON.stringify((await owner.client.query("select * from idempotency_keys")).rows);
    expect(dump).toContain("create-1");
    expect(dump).toContain("accept-1");
    expect(dump).not.toContain(token);
    expect(dump).not.toContain("private_link_path");
  });
});
