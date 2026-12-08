import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pixelSites, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeStartup, STARTUP_A, STARTUP_B, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createInstallCheck } from "@/server/pixel/install-check";
import { createDrizzleInstallCheckRepository } from "@/server/pixel/install-check.drizzle";

// Real Postgres, as bp_app: the install check reads the two timestamps the ingest endpoint writes.

let database: TestDatabase;
let owner: Connection;
let app: Connection;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values({ id: USER_A, email: "founder@example.com" });
  await owner.db.insert(startups).values(makeStartup());
  await owner.db.insert(pixelSites).values({ startupId: STARTUP_A, siteId: "bp_site_acme0001", domains: ["acme.example.com"], secretEnc: Buffer.from("x") });
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("install check against Postgres", () => {
  const check = () => createInstallCheck(createDrizzleInstallCheckRepository(app.db));

  it("moves waiting, receiving_events, verified as events are received, with no fetch of the founder's site", async () => {
    expect((await check().check(STARTUP_A)).state).toBe("waiting");
    await owner.client.query("update pixel_sites set last_event_at = '2026-12-08T10:00:00Z'");
    expect((await check().check(STARTUP_A)).state).toBe("receiving_events");
    await owner.client.query("update pixel_sites set verified_at = '2026-12-08T10:05:00Z'");
    const status = await check().check(STARTUP_A);
    expect(status.state).toBe("verified");
    expect(status.verifiedAt?.toISOString()).toBe("2026-12-08T10:05:00.000Z");
  });

  it("is waiting for a startup with no pixel site", async () => {
    expect((await check().check(STARTUP_B)).state).toBe("waiting");
  });
});
