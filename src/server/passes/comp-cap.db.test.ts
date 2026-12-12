import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { COMP_PASS_MAX } from "@/config/constants";
import { makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// Real Postgres as bp_app, one connection per racer: an operator may give at most COMP_PASS_MAX passes for nothing,
// even when the grants arrive at the same moment (the count and the insert share one transaction and one lock).

const CONCURRENT = 15;
const NOW = new Date("2026-12-05T12:00:00.000Z");
let database: TestDatabase;
let owner: Connection;
let racers: Connection[] = [];
let ids = 0;
const newId = () => `77777777-7777-4777-8777-${String(++ids).padStart(12, "0")}`;
const uuidN = (n: number, prefix: string) => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const checkout: CheckoutClient = { create: async () => ({ checkoutId: `co_${++ids}`, url: "https://pay.example.com/c" }) };
const service = (c: Connection) =>
  createPassService({
    repo: createDrizzlePassRepository(c.db),
    checkout,
    products: { campaign: "prod_c", founding: "prod_f" },
    appOrigin: "https://app.example.com",
    now: () => NOW,
    newId,
  });

async function addStartup(n: number): Promise<string> {
  const userId = uuidN(n, "b");
  const startupId = uuidN(n, "c");
  await owner.db.insert(users).values({ id: userId, email: `f${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `s${n}`, name: `S${n}` }));
  return startupId;
}
const compCount = async () => (await owner.client.query("select count(*)::int n from passes where amount_cents = 0")).rows[0].n as number;

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  racers = await Promise.all(Array.from({ length: CONCURRENT }, () => database.app()));
});
afterAll(async () => {
  await Promise.all(racers.map((c) => c.close()));
  await owner?.close();
  await database?.drop();
});

describe("comp pass cap", () => {
  it("is 10", () => {
    expect(COMP_PASS_MAX).toBe(10);
  });

  it("15 simultaneous grants: exactly 10 succeed, the rest are refused with comp_cap_reached, and 10 audit rows exist", async () => {
    const startupIds = await Promise.all(Array.from({ length: CONCURRENT }, (_, i) => addStartup(i + 1)));
    const results = await Promise.all(
      startupIds.map((startupId, i) => service(racers[i]!).grantComp({ startupId, kind: "campaign", reason: "Launch partner", requestId: `comp-${i}` })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(COMP_PASS_MAX);
    const refused = results.filter((r) => !r.ok);
    expect(refused).toHaveLength(CONCURRENT - COMP_PASS_MAX);
    for (const r of refused) expect(!r.ok && (r.details as { reason: string }).reason).toBe("comp_cap_reached");
    expect(await compCount()).toBe(COMP_PASS_MAX);
    const audit = (await owner.client.query("select count(*)::int n from audit_log where action = 'pass.comp_grant' and actor_kind = 'operator'")).rows[0].n;
    expect(audit).toBe(COMP_PASS_MAX);
  });

  it("after the cap, a later grant (either kind) is refused and writes nothing", async () => {
    const startupId = await addStartup(100);
    for (const kind of ["campaign", "founding_annual"] as const) {
      const result = await service(racers[0]!).grantComp({ startupId, kind, reason: "One too many", requestId: "late" });
      expect(!result.ok && result.code).toBe("state_conflict");
    }
    expect(await compCount()).toBe(COMP_PASS_MAX);
    expect((await owner.client.query("select count(*)::int n from passes where startup_id = $1", [startupId])).rows[0].n).toBe(0);
  });

  it("counts every comp pass ever granted, whatever its status: ended and refunded ones still use a place", async () => {
    // The cap is a lifetime count (amount 0, any status). Ending or refunding a comp pass does not free a place.
    await owner.client.query("update passes set status = 'ended' where amount_cents = 0 and id in (select id from passes where amount_cents = 0 order by id limit 4)");
    await owner.client.query("update passes set status = 'refunded' where amount_cents = 0 and status = 'active' and id in (select id from passes where amount_cents = 0 and status = 'active' order by id limit 3)");
    const states = (await owner.client.query("select status, count(*)::int n from passes where amount_cents = 0 group by status")).rows;
    expect(states.some((r) => r.status === "ended")).toBe(true);
    expect(states.some((r) => r.status === "refunded")).toBe(true);
    expect(await compCount()).toBe(COMP_PASS_MAX);
    const startupId = await addStartup(200);
    const result = await service(racers[1]!).grantComp({ startupId, kind: "campaign", reason: "Replacement", requestId: "after-end" });
    expect(!result.ok && (result.details as { reason: string }).reason).toBe("comp_cap_reached");
    expect(await compCount()).toBe(COMP_PASS_MAX);
  });
});
