import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { UniqueViolation } from "@/server/offers/repository";
import { createDrizzleStartupRepository } from "@/server/startups/repository.drizzle";

// Real Postgres, as bp_app. The SQL of the startup profile: insert with the founder flag and an
// audit row in one transaction, one startup per owner, and the single-statement update.

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

let database: TestDatabase;
let owner: Connection;
let app: Connection;

const audit = (entityId: string, action: string, requestId: string) => ({
  actorUserId: OWNER,
  action,
  entityType: "startup" as const,
  entityId,
  before: null,
  after: { name: "Acme" },
  requestId,
});

const newStartup = (id: string, ownerUserId: string, slug: string) => ({
  id,
  ownerUserId,
  slug,
  name: "Acme",
  websiteUrl: "https://acme.example.com",
  pitch: "Invoices in a minute",
  country: "US",
});

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: OWNER, email: "founder@example.com" },
    { id: OTHER, email: "other@example.com" },
  ]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

describe("startup repository (SQL as bp_app)", () => {
  const startupId = "aaaaaaaa-0000-4000-8000-000000000001";

  it("inserts the startup, sets is_founder and writes the audit row together", async () => {
    const repo = createDrizzleStartupRepository(app.db);
    const row = await repo.insertStartup(newStartup(startupId, OWNER, "acme"), audit(startupId, "startup.create", "req-1"));
    expect(row.id).toBe(startupId);
    const state = await owner.client.query(
      "select u.is_founder, (select count(*)::int from audit_log where request_id = 'req-1') as audits from users u where u.id = $1",
      [OWNER],
    );
    expect(state.rows[0]).toEqual({ is_founder: true, audits: 1 });
  });

  it("a second startup for the same owner is a UniqueViolation and leaves no audit row behind", async () => {
    const repo = createDrizzleStartupRepository(app.db);
    await expect(
      repo.insertStartup(newStartup("aaaaaaaa-0000-4000-8000-000000000002", OWNER, "acme-two"), audit(startupId, "startup.create", "req-dup")),
    ).rejects.toBeInstanceOf(UniqueViolation);
    const audits = await owner.client.query("select count(*)::int as n from audit_log where request_id = 'req-dup'");
    expect(audits.rows[0].n).toBe(0);
  });

  it("a taken slug is a UniqueViolation", async () => {
    const repo = createDrizzleStartupRepository(app.db);
    await expect(
      repo.insertStartup(newStartup("aaaaaaaa-0000-4000-8000-000000000003", OTHER, "acme"), audit(startupId, "startup.create", "req-slug")),
    ).rejects.toBeInstanceOf(UniqueViolation);
    const flag = await owner.client.query("select is_founder from users where id = $1", [OTHER]);
    expect(flag.rows[0].is_founder).toBe(false);
  });

  it("updates the owner's startup in one statement with its audit row, and returns the new row", async () => {
    const repo = createDrizzleStartupRepository(app.db);
    const updated = await repo.updateStartup(
      OWNER,
      { name: "Acme Inc", websiteUrl: "https://acme.example.org", pitch: "New pitch", country: "GB" },
      { ...audit(startupId, "startup.update", "req-upd"), before: { name: "Acme" }, after: { name: "Acme Inc" } },
    );
    expect(updated).toMatchObject({ id: startupId, name: "Acme Inc", country: "GB" });
    const audits = await owner.client.query("select after from audit_log where request_id = 'req-upd'");
    expect(audits.rowCount).toBe(1);
    expect(audits.rows[0].after).toEqual({ name: "Acme Inc" });
  });

  it("returns null and writes no audit row when the user owns no startup", async () => {
    const repo = createDrizzleStartupRepository(app.db);
    const result = await repo.updateStartup(
      OTHER,
      { name: "Nope", websiteUrl: "https://nope.example.com", pitch: "x", country: "US" },
      audit(startupId, "startup.update", "req-none"),
    );
    expect(result).toBeNull();
    const audits = await owner.client.query("select count(*)::int as n from audit_log where request_id = 'req-none'");
    expect(audits.rows[0].n).toBe(0);
  });
});
