import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { offers, startups, users } from "@/db/schema";
import { createTestDatabase, type Connection, type TestDatabase } from "@/db/db-harness.test-utils";
import { freezeTerms } from "@/server/domain/terms-hash";
import { makeOfferRow, makeStartup, USER_A } from "@/server/offers/fake-repository.test-utils";
import { createDrizzlePaymentRepository } from "@/server/payments/repository.drizzle";
import { createPaymentService } from "@/server/payments/service";

// Real Postgres, as bp_app. The SQL of marking a statement paid: the deal change, the confirmation,
// the audit row and the creator's notice in one statement; and a double submit or a race writing
// exactly once.

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const CREATOR = "55555555-5555-4555-8555-555555555555";
const OTHER_USER = "66666666-6666-4666-8666-666666666666";
const NOW = new Date("2026-12-10T12:00:00.000Z");

let database: TestDatabase;
let owner: Connection;
let app: Connection;
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const frozen = freezeTerms(makeOfferRow().terms as never);
const input = { method: "Wise" as const, reference: "TXN-7788", amount_cents: 75000 };

beforeAll(async () => {
  database = await createTestDatabase();
  owner = await database.owner();
  app = await database.app();
  await owner.db.insert(users).values([
    { id: USER_A, email: "founder@example.com" },
    { id: CREATOR_USER, email: "creator@example.com" },
    { id: OTHER_USER, email: "other@example.com" },
  ]);
  await owner.db.insert(startups).values(makeStartup());
  await owner.client.query("insert into creators (id, user_id, handle, display_name) values ($1, $2, 'creator-handle', 'Creator')", [CREATOR, CREATOR_USER]);
});

afterAll(async () => {
  await app?.close();
  await owner?.close();
  await database?.drop();
});

// A deal in `status` with `versions` statement versions (the newest total is 75000).
async function seedDeal(options: { status?: string; versions?: number } = {}) {
  const offerId = id();
  const applicationId = id();
  const dealId = id();
  await owner.db.insert(offers).values(makeOfferRow({ id: offerId, slug: `offer-${n}`, status: "live", slotsTotal: 1, slotsFilled: 1 }));
  await owner.client.query(
    "insert into applications (id, offer_id, creator_id, pitch, uses_product, platform, work_links, status) values ($1, $2, $3, 'p', 'tried', 'youtube', '{}', 'accepted')",
    [applicationId, offerId, CREATOR],
  );
  await owner.client.query(
    `insert into deals (id, offer_id, application_id, startup_id, creator_id, status, terms_snapshot, terms_hash, canon_version, measurement_days, attribution_days, link_mode)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 14, 14, 'wrapper')`,
    [dealId, offerId, applicationId, makeStartup().id, CREATOR, options.status ?? "statement_issued", JSON.stringify(frozen.snapshot), frozen.hash, frozen.canonVersion],
  );
  const settlementIds: string[] = [];
  for (let version = 1; version <= (options.versions ?? 1); version += 1) {
    const settlementId = id();
    settlementIds.push(settlementId);
    await owner.client.query(
      `insert into settlements (id, deal_id, version, terms_hash, inputs, inputs_hash, lines, base_cents, bonus_cents, total_cents)
       values ($1, $2, $3, $4, '{}'::jsonb, 'h', '[]'::jsonb, $5, 0, $5)`,
      [settlementId, dealId, version, frozen.hash, version === (options.versions ?? 1) ? 75000 : 10000],
    );
  }
  return { dealId, settlementIds };
}

const serviceOn = async (connection: Connection) => createPaymentService({ repo: createDrizzlePaymentRepository(connection.db), now: () => NOW });
const count = async (sql: string, params: unknown[]) => Number((await owner.client.query(sql, params)).rows[0].count);

describe("markPaid SQL", () => {
  it("writes the deal change, one confirmation, one audit row and one notice together", async () => {
    const { dealId, settlementIds } = await seedDeal({ versions: 2 });
    const result = await (await serviceOn(app)).markPaid(USER_A, dealId, input, "req_1");
    expect(result).toMatchObject({ ok: true, value: { status: "paid_marked", settlement_version: 2, statement_total_cents: 75000, amount_cents: 75000 } });

    expect((await owner.client.query("select status from deals where id = $1", [dealId])).rows[0].status).toBe("paid_marked");
    const confirmations = (await owner.client.query("select * from payment_confirmations where settlement_id = any($1)", [settlementIds])).rows;
    expect(confirmations).toHaveLength(1);
    // Against the newest statement version.
    expect(confirmations[0]).toMatchObject({
      settlement_id: settlementIds[1],
      kind: "founder_marked_paid",
      actor_user_id: USER_A,
      method: "Wise",
      reference: "TXN-7788",
      amount_cents: 75000,
    });
    const audit = (await owner.client.query("select * from audit_log where entity_id = $1 and action = 'deal.mark_paid'", [dealId])).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_user_id: USER_A, actor_kind: "user", request_id: "req_1", before: { status: "statement_issued" } });
    expect(audit[0].after).toMatchObject({ status: "paid_marked", confirmation_id: confirmations[0].id });
    const notices = (await owner.client.query("select * from notifications_outbox where idempotency_key like $1", [`E-16:deal:${dealId}:%`])).rows;
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ to_email: "creator@example.com", template: "payment.marked_paid", status: "queued" });
    expect(notices[0].payload).toMatchObject({ amount_cents: 75000, statement_total_cents: 75000 });
    // The email carries no reference.
    expect(JSON.stringify(notices[0].payload)).not.toContain("TXN-7788");
  });

  it("an amount different from the total is stored as given: one row, no correction kind", async () => {
    const { dealId } = await seedDeal();
    const result = await (await serviceOn(app)).markPaid(USER_A, dealId, { ...input, amount_cents: 12345 }, "req_2");
    expect(result).toMatchObject({ ok: true, value: { amount_cents: 12345, statement_total_cents: 75000 } });
    const rows = (await owner.client.query("select kind, amount_cents from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = $1", [dealId])).rows;
    expect(rows).toEqual([{ kind: "founder_marked_paid", amount_cents: 12345 }]);
  });

  it("stores the sanitized reference", async () => {
    const { dealId } = await seedDeal();
    // The handler sanitizes; the service receives the parsed value.
    const { markPaidSchema } = await import("@/server/domain/mark-paid-input");
    const parsed = markPaidSchema.parse({ ...input, reference: "  A\u0000B‮C  " });
    await (await serviceOn(app)).markPaid(USER_A, dealId, parsed, "req_3");
    const row = (await owner.client.query("select reference from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = $1", [dealId])).rows[0];
    expect(row.reference).toBe("ABC");
  });

  it("double submit: two sequential calls write exactly one confirmation; the second is 409", async () => {
    const { dealId } = await seedDeal();
    const service = await serviceOn(app);
    expect((await service.markPaid(USER_A, dealId, input, "req_a")).ok).toBe(true);
    const second = await service.markPaid(USER_A, dealId, input, "req_b");
    expect(second).toMatchObject({ ok: false, code: "state_conflict" });
    expect(await count("select count(*) from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = $1", [dealId])).toBe(1);
    expect(await count("select count(*) from audit_log where entity_id = $1 and action = 'deal.mark_paid'", [dealId])).toBe(1);
  });

  it("race: 12 concurrent submits on separate connections write exactly one confirmation, audit row and notice", async () => {
    const { dealId } = await seedDeal();
    const connections = await Promise.all(Array.from({ length: 12 }, () => database.app()));
    try {
      const results = await Promise.all(
        connections.map(async (connection, index) => (await serviceOn(connection)).markPaid(USER_A, dealId, input, `req_race_${index}`)),
      );
      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results.filter((result) => !result.ok).every((result) => !result.ok && result.code === "state_conflict")).toBe(true);
    } finally {
      await Promise.all(connections.map((connection) => connection.close()));
    }
    expect(await count("select count(*) from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = $1", [dealId])).toBe(1);
    expect(await count("select count(*) from audit_log where entity_id = $1 and action = 'deal.mark_paid'", [dealId])).toBe(1);
    expect(await count("select count(*) from notifications_outbox where idempotency_key like $1", [`E-16:deal:${dealId}:%`])).toBe(1);
    expect((await owner.client.query("select status from deals where id = $1", [dealId])).rows[0].status).toBe("paid_marked");
  });

  it("cross-tenant: another founder and the creator write nothing", async () => {
    const { dealId } = await seedDeal();
    const service = await serviceOn(app);
    expect(await service.markPaid(OTHER_USER, dealId, input, "req_x")).toMatchObject({ ok: false, code: "not_found" });
    expect(await service.markPaid(CREATOR_USER, dealId, input, "req_y")).toMatchObject({ ok: false, code: "forbidden" });
    expect((await owner.client.query("select status from deals where id = $1", [dealId])).rows[0].status).toBe("statement_issued");
    expect(await count("select count(*) from payment_confirmations pc join settlements s on s.id = pc.settlement_id where s.deal_id = $1", [dealId])).toBe(0);
    expect(await count("select count(*) from audit_log where entity_id = $1", [dealId])).toBe(0);
  });

  it("a deal that is not statement_issued, or has no statement row, is refused and unchanged", async () => {
    const service = await serviceOn(app);
    const measuring = await seedDeal({ status: "measuring" });
    expect(await service.markPaid(USER_A, measuring.dealId, input, "req_m")).toMatchObject({ ok: false, code: "state_conflict" });
    const bare = await seedDeal({ versions: 0 });
    expect(await service.markPaid(USER_A, bare.dealId, input, "req_n")).toMatchObject({ ok: false, code: "state_conflict" });
    // The SQL gate holds even if the service is bypassed.
    const repo = createDrizzlePaymentRepository(app.db);
    expect(await repo.markPaid({ dealId: bare.dealId, from: "statement_issued", to: "paid_marked", actorUserId: USER_A, method: "bank", reference: "r", amountCents: 1, now: NOW, requestId: "req_o" })).toBeNull();
    expect((await owner.client.query("select status from deals where id = $1", [bare.dealId])).rows[0].status).toBe("statement_issued");
  });

  it("the append-only role cannot rewrite the confirmation afterwards", async () => {
    const { dealId } = await seedDeal();
    await (await serviceOn(app)).markPaid(USER_A, dealId, input, "req_z");
    await expect(app.client.query("update payment_confirmations set amount_cents = 1")).rejects.toThrow();
  });
});
