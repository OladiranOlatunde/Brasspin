import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { makeStartup } from "@/server/offers/fake-repository.test-utils";
import type { CheckoutClient } from "@/server/passes/checkout-client";
import { createDrizzlePassRepository } from "@/server/passes/repository.drizzle";
import { createPassService } from "@/server/passes/service";

// QA regressions for review findings on the passes (found by an automated reviewer, checked here on real Postgres):
//  1. refunding a REJECTED second order must not take away the pass the first order paid for;
//  2. refunding a Founding Annual Pass frees its seat AND the startup's founding number, so the next founder can
//     take the same seat without a unique-constraint failure.
// Real service and repository as bp_app; only the checkout call is a fake.

const NOW = new Date("2026-12-07T12:00:00.000Z");
let database: TestDatabase;
let owner: Connection;
let app: Connection;
let ids = 0;
let checkoutNo = 0;
let founders = 0;
const newId = () => `77777777-7777-4777-8777-${String(++ids).padStart(12, "0")}`;
const checkout: CheckoutClient = { create: async () => ({ checkoutId: `rc_${++checkoutNo}`, url: `https://pay.example.com/rc_${checkoutNo}` }) };
const uuidN = (n: number, prefix: string) => `${prefix.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const service = () =>
  createPassService({ repo: createDrizzlePassRepository(app.db), checkout, products: { campaign: "prod_c", founding: "prod_f" }, appOrigin: "https://app.example.com", now: () => NOW, newId });

async function newPass(kind: "campaign" | "founding_annual") {
  const n = ++founders;
  const userId = uuidN(n, "b");
  const startupId = uuidN(n, "c");
  await owner.db.insert(users).values({ id: userId, email: `r${n}@example.com` });
  await owner.db.insert(startups).values(makeStartup({ id: startupId, ownerUserId: userId, slug: `r${n}`, name: `R${n}` }));
  const made = await service().startCheckout(userId, kind, `req-${n}`);
  if (!made.ok) throw new Error(made.message);
  return { passId: made.value.pass.pass_id, startupId };
}
const paid = (passId: string, orderId: string, amount: number) => ({ type: "order.paid", data: { id: orderId, subtotal_amount: amount, metadata: { pass_id: passId } } });
const refunded = (passId: string, orderId: string) => ({ type: "order.refunded", data: { id: orderId, metadata: { pass_id: passId } } });
const pass = async (id: string) => (await owner.client.query("select status, polar_order_id, founding_seat_number from passes where id = $1", [id])).rows[0];
const badge = async (startupId: string) => (await owner.client.query("select founding_partner_number n from startups where id = $1", [startupId])).rows[0].n as number | null;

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

describe("refund of a rejected duplicate order", () => {
  it("leaves the pass the first order paid for active, with its order id, and does not pause its offer", async () => {
    const { passId } = await newPass("campaign");
    expect(await service().handleWebhook("evt-a1", paid(passId, "ord-first", 4900), "r")).toBe("processed");
    expect(await service().handleWebhook("evt-a2", paid(passId, "ord-second", 4900), "r")).toBe("rejected");
    // The provider refunds the duplicate. That must not touch the pass.
    await service().handleWebhook("evt-a3", refunded(passId, "ord-second"), "r");
    expect(await pass(passId)).toMatchObject({ status: "active", polar_order_id: "ord-first" });
    expect((await owner.client.query("select count(*)::int n from audit_log where entity_id = $1 and action = 'pass.refunded'", [passId])).rows[0].n).toBe(0);
  });

  it("the refund of the order that did pay still takes the pass back", async () => {
    const { passId } = await newPass("campaign");
    await service().handleWebhook("evt-b1", paid(passId, "ord-real", 4900), "r");
    await service().handleWebhook("evt-b2", refunded(passId, "ord-real"), "r");
    expect((await pass(passId)).status).toBe("refunded");
  });
});

describe("a refunded Founding Annual Pass hands its seat and its founding number on", () => {
  it("the next founder activates into the same seat, takes the same number, and is not refused", async () => {
    const first = await newPass("founding_annual");
    expect(await service().handleWebhook("evt-c1", paid(first.passId, "ord-f1", 19_900), "r")).toBe("processed");
    const seat = (await pass(first.passId)).founding_seat_number as number;
    expect(await badge(first.startupId)).toBe(seat);

    await service().handleWebhook("evt-c2", refunded(first.passId, "ord-f1"), "r");
    expect(await pass(first.passId)).toMatchObject({ status: "refunded", founding_seat_number: null });
    expect(await badge(first.startupId), "the refunded startup keeps no founding number").toBeNull();

    const next = await newPass("founding_annual");
    expect(await service().handleWebhook("evt-c3", paid(next.passId, "ord-f2", 19_900), "r")).toBe("processed");
    expect(await pass(next.passId)).toMatchObject({ status: "active", founding_seat_number: seat });
    expect(await badge(next.startupId)).toBe(seat);
  });
});
