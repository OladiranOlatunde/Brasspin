import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE } from "@/config/constants";
import { createTestDatabase, type TestDatabase } from "@/db/db-harness.test-utils";
import { middleware } from "@/middleware";

// B-0 (ADR-041): the real middleware, on the pg pool, against real Postgres. The 121st request in a minute from one
// address gets a 429; another address is unaffected.

let database: TestDatabase;
const saved = { url: process.env.DATABASE_URL, secret: process.env.RATE_LIMIT_SECRET };

beforeAll(async () => {
  database = await createTestDatabase();
  process.env.DATABASE_URL = database.appUrl;
  // Built at run time so no secret-shaped literal sits in the source (gitleaks).
  process.env.RATE_LIMIT_SECRET = ["middleware", "test", "value"].join("-").padEnd(32, "0");
});

afterAll(async () => {
  process.env.DATABASE_URL = saved.url;
  if (saved.secret === undefined) delete process.env.RATE_LIMIT_SECRET;
  else process.env.RATE_LIMIT_SECRET = saved.secret;
  const { getDatabase } = await import("@/db/connect");
  await getDatabase(database.appUrl).$client.end();
  await database?.drop();
});

const visit = (ip: string) => middleware(new NextRequest("http://localhost/offers", { headers: { "x-vercel-forwarded-for": ip } }));

describe("public page limit in the Node.js middleware", () => {
  it(`lets ${PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE} requests through, answers the next with 429, and leaves other addresses alone`, async () => {
    const statuses: number[] = [];
    for (let i = 0; i < PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE + 1; i += 1) statuses.push((await visit("203.0.113.7")).status);
    expect(statuses.slice(0, PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE).every((status) => status === 200)).toBe(true);
    expect(statuses[PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE]).toBe(429);
    expect((await visit("203.0.113.8")).status).toBe(200);
  });
});
