import { beforeEach, describe, expect, it } from "vitest";
import type { LimitDecision } from "@/server/rate-limit/limiter";
import { MARK_PAID_PER_FOUNDER_PER_HOUR } from "@/config/constants";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { FakePaymentRepository } from "@/server/payments/fake-repository.test-utils";
import { createPaymentHandlers } from "@/server/payments/handlers";
import { createPaymentService } from "@/server/payments/service";

const ORIGIN = "https://app.example.com";
const FOUNDER = "11111111-1111-4111-8111-111111111111";
const CREATOR = "44444444-4444-4444-8444-444444444444";
const OTHER_FOUNDER = "99999999-9999-4999-8999-999999999991";
const OTHER_CREATOR = "99999999-9999-4999-8999-999999999992";
const DEAL = "77777777-7777-4777-8777-777777777777";
const NOW = new Date("2026-12-10T12:00:00.000Z");
const BODY = { method: "Wise", reference: "TXN-7788", amount_cents: 75000 };

let repo: FakePaymentRepository;
let signedIn: string | null;
let limited: { retryAfterSeconds: number } | null;
let limitCalls: { scope: string; value: string; limit: number }[];
let store: FakeIdempotencyStore;

function build() {
  return createPaymentHandlers({
    service: createPaymentService({ repo, now: () => NOW }),
    getUserId: async () => signedIn,
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store, now: () => NOW, onHousekeepingError: () => {} }),
    limit: async (request: { scope: string; value: string; limit: number }) => {
      limitCalls.push(request);
      return limited ? ({ allowed: false, retryAfterSeconds: limited.retryAfterSeconds } as LimitDecision) : ({ allowed: true, remaining: 1 } as LimitDecision);
    },
  });
}

const post = (body: unknown = BODY, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/v1/deals/${DEAL}/statement/mark-paid`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", "idempotency-key": "key-1", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const unchanged = () => {
  expect(repo.deals.get(DEAL)?.status).toBe("statement_issued");
  expect(repo.confirmations).toHaveLength(0);
  expect(repo.audit).toHaveLength(0);
  expect(repo.outbox).toHaveLength(0);
};

beforeEach(() => {
  repo = new FakePaymentRepository();
  repo.addDeal({
    dealId: DEAL,
    status: "statement_issued",
    creatorUserId: CREATOR,
    founderUserId: FOUNDER,
    settlementId: "88888888-8888-4888-8888-888888888888",
    settlementVersion: 1,
    totalCents: 75000,
  });
  signedIn = FOUNDER;
  limited = null;
  limitCalls = [];
  store = new FakeIdempotencyStore();
});

describe("POST /deals/{id}/statement/mark-paid", () => {
  it("the founder marks paid: 201, deal paid_marked, one confirmation, one audit row, one notice", async () => {
    const response = await build().markPaid(post(), DEAL);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      deal_id: DEAL,
      status: "paid_marked",
      method: "Wise",
      amount_cents: 75000,
      statement_total_cents: 75000,
      settlement_version: 1,
      marked_at: NOW.toISOString(),
    });
    expect(repo.deals.get(DEAL)?.status).toBe("paid_marked");
    expect(repo.confirmations).toHaveLength(1);
    expect(repo.confirmations[0]).toMatchObject({ kind: "founder_marked_paid", actorUserId: FOUNDER, reference: "TXN-7788", amountCents: 75000 });
    expect(repo.audit).toEqual([{ action: "deal.mark_paid", entityId: DEAL, actorUserId: FOUNDER }]);
    expect(repo.outbox).toHaveLength(1);
  });

  it("an amount that differs from the statement total is recorded as given (ruling 2)", async () => {
    const response = await build().markPaid(post({ ...BODY, amount_cents: 50000 }), DEAL);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ amount_cents: 50000, statement_total_cents: 75000 });
    expect(repo.confirmations.map((row) => row.amountCents)).toEqual([50000]);
  });

  it("stores the sanitized reference", async () => {
    await build().markPaid(post({ ...BODY, reference: "  AB\u0000C  " }), DEAL);
    expect(repo.confirmations[0]?.reference).toBe("ABC");
  });

  describe("cross-tenant", () => {
    it.each([
      ["another founder", OTHER_FOUNDER, 404],
      ["an unrelated creator", OTHER_CREATOR, 404],
      ["the creator on the deal", CREATOR, 403],
    ])("%s gets %i and nothing is written", async (_name, user, status) => {
      signedIn = user;
      expect((await build().markPaid(post(), DEAL)).status).toBe(status);
      unchanged();
    });

    it("an unknown deal answers 404, the same as a deal that is not yours", async () => {
      expect((await build().markPaid(post(), "55555555-5555-4555-8555-555555555550")).status).toBe(404);
    });
  });

  describe("request checks", () => {
    it("401 when not signed in", async () => {
      signedIn = null;
      expect((await build().markPaid(post(), DEAL)).status).toBe(401);
      unchanged();
    });
    it("403 for another origin, and for no Origin at all, checked before the session", async () => {
      signedIn = null;
      expect((await build().markPaid(post(BODY, { origin: "https://evil.example.com" }), DEAL)).status).toBe(403);
      const noOrigin = new Request(`${ORIGIN}/x`, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": "k" }, body: "{}" });
      expect((await build().markPaid(noOrigin, DEAL)).status).toBe(403);
    });
    it("404 for a malformed deal id", async () => {
      expect((await build().markPaid(post(), "not-a-uuid")).status).toBe(404);
    });
    it("422 without an Idempotency-Key, field Idempotency-Key, rule required", async () => {
      const request = new Request(`${ORIGIN}/x`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(BODY) });
      const response = await build().markPaid(request, DEAL);
      expect(response.status).toBe(422);
      expect(JSON.stringify(await response.json())).toContain("Idempotency-Key");
      unchanged();
    });
    it("422 when the body is not JSON, or the content type is not JSON", async () => {
      expect((await build().markPaid(post("{nope"), DEAL)).status).toBe(422);
      expect((await build().markPaid(post(BODY, { "content-type": "text/plain" }), DEAL)).status).toBe(422);
    });
  });

  describe("validation: nothing is written", () => {
    it.each([
      ["no reference", { method: "bank", amount_cents: 5 }],
      ["a reference of 0 characters", { ...BODY, reference: "" }],
      ["a reference of 101 characters", { ...BODY, reference: "x".repeat(101) }],
      ["a reference of only control characters", { ...BODY, reference: "\u0000\u0001" }],
      ["a method that is not offered", { ...BODY, method: "crypto" }],
      ["no method", { reference: "r", amount_cents: 5 }],
      ["a fractional amount", { ...BODY, amount_cents: Number("10.5") }],
      ["a negative amount", { ...BODY, amount_cents: -1 }],
      ["a zero amount", { ...BODY, amount_cents: 0 }],
      ["an amount as a string", { ...BODY, amount_cents: "500" }],
      ["no amount", { method: "bank", reference: "r" }],
      ["an unknown field", { ...BODY, kind: "correction" }],
      ["an array", []],
    ])("%s: 422", async (_name, body) => {
      const response = await build().markPaid(post(body), DEAL);
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("validation_error");
      unchanged();
    });
  });

  describe("state", () => {
    it.each(["measuring", "awaiting_founder_review", "paid_marked", "completed", "disputed", "active"])("a deal that is %s answers 409", async (status) => {
      repo.deals.get(DEAL)!.status = status;
      const response = await build().markPaid(post(), DEAL);
      expect(response.status).toBe(409);
      expect(repo.confirmations).toHaveLength(0);
      expect(repo.audit).toHaveLength(0);
    });

    it("a statement_issued deal with no statement row answers 409", async () => {
      repo.deals.get(DEAL)!.settlementId = null;
      expect((await build().markPaid(post(), DEAL)).status).toBe(409);
      expect(repo.confirmations).toHaveLength(0);
    });

    it("a second submit with another key finds the deal already paid_marked: 409, one confirmation", async () => {
      const handlers = build();
      expect((await handlers.markPaid(post(BODY, { "idempotency-key": "a" }), DEAL)).status).toBe(201);
      expect((await handlers.markPaid(post(BODY, { "idempotency-key": "b" }), DEAL)).status).toBe(409);
      expect(repo.confirmations).toHaveLength(1);
      expect(repo.audit).toHaveLength(1);
    });

    it("the same key and body replays the first answer and writes once", async () => {
      const handlers = build();
      const first = await handlers.markPaid(post(), DEAL);
      const again = await handlers.markPaid(post(), DEAL);
      expect(again.status).toBe(201);
      expect(await again.json()).toEqual(await first.json());
      expect(repo.markCalls).toBe(1);
      expect(repo.confirmations).toHaveLength(1);
    });

    it("the same key with a different body is refused", async () => {
      const handlers = build();
      await handlers.markPaid(post(), DEAL);
      expect((await handlers.markPaid(post({ ...BODY, amount_cents: 1 }), DEAL)).status).toBe(422);
      expect(repo.confirmations).toHaveLength(1);
    });

    it("a race: the deal moves between the read and the write, so the write is refused with 409", async () => {
      repo.beforeMark = () => {
        repo.deals.get(DEAL)!.status = "paid_marked";
      };
      expect((await build().markPaid(post(), DEAL)).status).toBe(409);
      expect(repo.confirmations).toHaveLength(0);
      expect(repo.audit).toHaveLength(0);
    });
  });

  describe("rate limit", () => {
    it("is counted per founder, and a refusal carries Retry-After and writes nothing", async () => {
      limited = { retryAfterSeconds: 42 };
      const response = await build().markPaid(post(), DEAL);
      expect(response.status).toBe(429);
      expect(response.headers.get("retry-after")).toBe("42");
      expect(limitCalls).toEqual([expect.objectContaining({ scope: "mark_paid_founder", value: FOUNDER, limit: MARK_PAID_PER_FOUNDER_PER_HOUR })]);
      unchanged();
    });
  });
});
