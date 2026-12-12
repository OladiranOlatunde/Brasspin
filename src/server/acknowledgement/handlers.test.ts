import { beforeEach, describe, expect, it } from "vitest";
import { ACKNOWLEDGEMENT_WINDOW_DAYS, DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR, DISPUTE_NOTE_MAX_CHARS, SUPPORT_EMAIL } from "@/config/constants";
import { createAcknowledgementHandlers } from "@/server/acknowledgement/handlers";
import type { AcknowledgementRepository, DealForAcknowledgement, ResolveChange } from "@/server/acknowledgement/repository";
import type { ReceiptBasis } from "@/server/domain/receipt";
import { createAcknowledgementService, windowCutoff } from "@/server/acknowledgement/service";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import type { LimitDecision } from "@/server/rate-limit/limiter";

const ORIGIN = "https://app.example.com";
const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const OTHER_CREATOR = "44444444-4444-4444-8444-444444444445";
const FOUNDER_USER = "11111111-1111-4111-8111-111111111111";
const OTHER_FOUNDER = "11111111-1111-4111-8111-111111111112";
const DEAL = "77777777-7777-4777-8777-777777777777";
const PAID_AT = new Date("2026-12-01T12:00:00.000Z");
const DAY = 86_400_000;
const WINDOW_MS = ACKNOWLEDGEMENT_WINDOW_DAYS * DAY;

class FakeRepo implements AcknowledgementRepository {
  deal: DealForAcknowledgement = {
    dealId: DEAL,
    status: "paid_marked",
    creatorUserId: CREATOR_USER,
    founderUserId: FOUNDER_USER,
    paidMarkedAt: PAID_AT,
    settlementId: "88888888-8888-4888-8888-888888888888",
  };
  resolved: ResolveChange[] = [];
  async findReceiptBasis(dealId: string): Promise<ReceiptBasis | null> {
    return dealId === this.deal.dealId
      ? {
          dealId,
          termsHash: "h",
          settlementId: this.deal.settlementId as string,
          settlementVersion: 1,
          totalCents: 5000,
          settlementIssuedAt: new Date(PAID_AT.getTime() - DAY),
          paidMarkedAt: PAID_AT,
          method: "wise",
        }
      : null;
  }
  async findDealForAcknowledgement(dealId: string) {
    return dealId === this.deal.dealId ? { ...this.deal } : null;
  }
  // Behaves like the SQL: applies only while the status is `from` and the deal was marked paid after the cutoff.
  async resolve(change: ResolveChange) {
    if (this.deal.status !== change.from || !this.deal.paidMarkedAt || this.deal.paidMarkedAt.getTime() <= change.cutoff.getTime()) return false;
    this.deal.status = change.to;
    this.resolved.push(change);
    return true;
  }
  async elapse() {
    return [];
  }
}

let repo: FakeRepo;
let now: Date;
let signedIn: string | null;
let limit: (r: { scope: string; value: string; limit: number; windowMs: number }) => Promise<LimitDecision>;
let limitCalls: { scope: string; value: string; limit: number }[];

function build() {
  return createAcknowledgementHandlers({
    service: createAcknowledgementService({ repo, now: () => now }),
    getUserId: async () => signedIn,
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => now, onHousekeepingError: () => {} }),
    limit: async (r) => {
      limitCalls.push(r);
      return limit(r);
    },
  });
}

let keyCounter = 0;
const post = (path: "acknowledge" | "dispute", body?: unknown, headers: Record<string, string> = {}, key: string | null = `key-${++keyCounter}`) =>
  new Request(`${ORIGIN}/api/v1/deals/${DEAL}/${path}`, {
    method: "POST",
    headers: {
      origin: ORIGIN,
      ...(key === null ? {} : { "idempotency-key": key }),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  repo = new FakeRepo();
  now = new Date(PAID_AT.getTime() + 2 * DAY);
  signedIn = CREATOR_USER;
  limit = async () => ({ allowed: true, remaining: 10 });
  limitCalls = [];
});

describe("POST /deals/{id}/acknowledge", () => {
  it("the creator acknowledges: paid_marked becomes completed, with one acknowledge change and no reason or note", async () => {
    const response = await build().acknowledge(post("acknowledge"), DEAL);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deal_id: DEAL, status: "completed" });
    expect(repo.resolved).toHaveLength(1);
    expect(repo.resolved[0]).toMatchObject({
      from: "paid_marked",
      to: "completed",
      kind: "creator_acknowledged",
      reason: null,
      note: null,
      actorUserId: CREATOR_USER,
      notifySupportEmail: null,
    });
    expect(repo.resolved[0]?.receipt).toMatchObject({ settlementId: "88888888-8888-4888-8888-888888888888", payload: { total_cents: 5000, resolution: "acknowledged" } });
  });

  it("6 days 23 hours after it was marked paid is still inside the window; exactly 7 days is not", async () => {
    now = new Date(PAID_AT.getTime() + WINDOW_MS - 3_600_000);
    expect((await build().acknowledge(post("acknowledge"), DEAL)).status).toBe(200);

    repo = new FakeRepo();
    now = new Date(PAID_AT.getTime() + WINDOW_MS);
    const late = await build().acknowledge(post("acknowledge"), DEAL);
    expect(late.status).toBe(409);
    expect(repo.deal.status).toBe("paid_marked");
    expect(repo.resolved).toEqual([]);
  });

  it("a deal that is not paid_marked answers 409 and writes nothing", async () => {
    for (const status of ["statement_issued", "completed", "disputed", "completed_unacknowledged", "active"]) {
      repo = new FakeRepo();
      repo.deal.status = status;
      const response = await build().acknowledge(post("acknowledge"), DEAL);
      expect(response.status, status).toBe(409);
      expect(repo.resolved).toEqual([]);
    }
  });

  it("a deal with no marked-paid moment cannot be acknowledged", async () => {
    repo.deal.paidMarkedAt = null;
    expect((await build().acknowledge(post("acknowledge"), DEAL)).status).toBe(409);
    expect(repo.resolved).toEqual([]);
  });

  it("a body is refused", async () => {
    const response = await build().acknowledge(post("acknowledge", { note: "hi" }), DEAL);
    expect(response.status).toBe(422);
    expect(repo.resolved).toEqual([]);
  });

  it("a repeat with the same Idempotency-Key answers the first result and writes once", async () => {
    const handlers = build();
    const first = await handlers.acknowledge(post("acknowledge", undefined, {}, "same"), DEAL);
    const second = await handlers.acknowledge(post("acknowledge", undefined, {}, "same"), DEAL);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ deal_id: DEAL, status: "completed" });
    expect(repo.resolved).toHaveLength(1);
  });

  it("a second acknowledge with a new key answers 409 and writes nothing more", async () => {
    const handlers = build();
    await handlers.acknowledge(post("acknowledge"), DEAL);
    expect((await handlers.acknowledge(post("acknowledge"), DEAL)).status).toBe(409);
    expect(repo.resolved).toHaveLength(1);
  });
});

describe("POST /deals/{id}/dispute", () => {
  it("the creator disputes: disputed, reason and note stored, and the dispute notice goes to the support address", async () => {
    const response = await build().dispute(post("dispute", { reason: "wrong_amount", note: "  Received 400, statement says 500.  " }), DEAL);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deal_id: DEAL, status: "disputed" });
    expect(repo.resolved[0]).toMatchObject({
      from: "paid_marked",
      to: "disputed",
      kind: "creator_disputed",
      reason: "wrong_amount",
      note: "Received 400, statement says 500.",
      notifySupportEmail: SUPPORT_EMAIL,
    });
  });

  it.each(["not_received", "wrong_amount", "other"])("accepts the reason %s with no note", async (reason) => {
    const response = await build().dispute(post("dispute", { reason }), DEAL);
    expect(response.status).toBe(200);
    expect(repo.resolved[0]).toMatchObject({ reason, note: null });
  });

  it("a note of exactly 300 characters is accepted; 301 is refused with field note and nothing is written", async () => {
    expect((await build().dispute(post("dispute", { reason: "other", note: "x".repeat(DISPUTE_NOTE_MAX_CHARS) }), DEAL)).status).toBe(200);

    repo = new FakeRepo();
    const response = await build().dispute(post("dispute", { reason: "other", note: "x".repeat(DISPUTE_NOTE_MAX_CHARS + 1) }), DEAL);
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0]).toMatchObject({ field: "note", rule: "invalid" });
    expect(repo.resolved).toEqual([]);
  });

  it("trims the note and strips control characters before counting", async () => {
    const note = `\u0000\t ${"y".repeat(DISPUTE_NOTE_MAX_CHARS)}\n\u0007 `;
    expect((await build().dispute(post("dispute", { reason: "other", note }), DEAL)).status).toBe(200);
    expect(repo.resolved[0]?.note).toBe("y".repeat(DISPUTE_NOTE_MAX_CHARS));
  });

  it("a note of only whitespace and control characters is stored as no note", async () => {
    await build().dispute(post("dispute", { reason: "other", note: " \n\t\u0001 " }), DEAL);
    expect(repo.resolved[0]?.note).toBeNull();
  });

  it.each([
    ["a reason outside the list", { reason: "refund_me" }],
    ["no reason", { note: "hello" }],
    ["a numeric reason", { reason: 3 }],
    ["an unknown field", { reason: "other", amount_cents: 5 }],
    ["a non-string note", { reason: "other", note: 5 }],
  ])("refuses %s with 422 and writes nothing", async (_name, body) => {
    const response = await build().dispute(post("dispute", body), DEAL);
    expect(response.status).toBe(422);
    expect(repo.resolved).toEqual([]);
  });

  it("refuses a body that is not JSON, and one sent without a JSON content type", async () => {
    expect((await build().dispute(post("dispute", "{nope"), DEAL)).status).toBe(422);
    const noType = new Request(`${ORIGIN}/api/v1/deals/${DEAL}/dispute`, {
      method: "POST",
      headers: { origin: ORIGIN, "idempotency-key": "k-type" },
      body: JSON.stringify({ reason: "other" }),
    });
    expect((await build().dispute(noType, DEAL)).status).toBe(422);
    expect(repo.resolved).toEqual([]);
  });

  it("6 days 23 hours is inside the window; exactly 7 days is not", async () => {
    now = new Date(PAID_AT.getTime() + WINDOW_MS - 3_600_000);
    expect((await build().dispute(post("dispute", { reason: "other" }), DEAL)).status).toBe(200);

    repo = new FakeRepo();
    now = new Date(PAID_AT.getTime() + WINDOW_MS);
    expect((await build().dispute(post("dispute", { reason: "other" }), DEAL)).status).toBe(409);
    expect(repo.resolved).toEqual([]);
  });

  it("acknowledge then dispute: the second answers 409", async () => {
    const handlers = build();
    await handlers.acknowledge(post("acknowledge"), DEAL);
    expect((await handlers.dispute(post("dispute", { reason: "other" }), DEAL)).status).toBe(409);
    expect(repo.deal.status).toBe("completed");
    expect(repo.resolved).toHaveLength(1);
  });
});

describe.each(["acknowledge", "dispute"] as const)("route requirements: %s", (name) => {
  const call = (request: Request) => (name === "acknowledge" ? build().acknowledge(request, DEAL) : build().dispute(request, DEAL));
  const body = name === "dispute" ? { reason: "other" } : undefined;

  it("refuses a request from another origin with 403 before anything else", async () => {
    const response = await call(post(name, body, { origin: "https://evil.example.com" }));
    expect(response.status).toBe(403);
    expect(repo.resolved).toEqual([]);
  });

  it("refuses a request without an Origin header", async () => {
    const request = new Request(`${ORIGIN}/api/v1/deals/${DEAL}/${name}`, {
      method: "POST",
      headers: { "idempotency-key": "k", ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    expect((await call(request)).status).toBe(403);
    expect(repo.resolved).toEqual([]);
  });

  it("answers 401 when nobody is signed in", async () => {
    signedIn = null;
    expect((await call(post(name, body))).status).toBe(401);
    expect(repo.resolved).toEqual([]);
  });

  it("requires an Idempotency-Key: 422 with field Idempotency-Key and rule required", async () => {
    const response = await call(post(name, body, {}, null));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0]).toMatchObject({ field: "Idempotency-Key", rule: "required" });
    expect(repo.resolved).toEqual([]);
  });

  it("another creator gets 404, the same answer as no such deal, and nothing is written", async () => {
    signedIn = OTHER_CREATOR;
    const response = await call(post(name, body));
    expect(response.status).toBe(404);
    expect(repo.resolved).toEqual([]);
    expect(repo.deal.status).toBe("paid_marked");
  });

  it("another founder gets 404 and nothing is written", async () => {
    signedIn = OTHER_FOUNDER;
    expect((await call(post(name, body))).status).toBe(404);
    expect(repo.resolved).toEqual([]);
  });

  it("the founder of the deal gets 403 and nothing is written", async () => {
    signedIn = FOUNDER_USER;
    expect((await call(post(name, body))).status).toBe(403);
    expect(repo.resolved).toEqual([]);
    expect(repo.deal.status).toBe("paid_marked");
  });

  it("a deal id that is not a uuid, and one that does not exist, answer 404", async () => {
    const handlers = build();
    const bad = name === "acknowledge" ? handlers.acknowledge(post(name, body), "not-a-uuid") : handlers.dispute(post(name, body), "not-a-uuid");
    expect((await bad).status).toBe(404);
    const missing = "00000000-0000-4000-8000-000000000000";
    const gone = name === "acknowledge" ? handlers.acknowledge(post(name, body), missing) : handlers.dispute(post(name, body), missing);
    expect((await gone).status).toBe(404);
  });

  it("is rate limited per signed-in user: 429 with Retry-After, and nothing is written", async () => {
    limit = async () => ({ allowed: false, retryAfterSeconds: 42 });
    const response = await call(post(name, body));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("42");
    expect(repo.resolved).toEqual([]);
    expect(limitCalls[0]).toMatchObject({ scope: `deal_${name}`, value: CREATOR_USER, limit: DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR });
  });

  it("the answer is never cached", async () => {
    const response = await call(post(name, body));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("windowCutoff", () => {
  it("is exactly the window before now", () => {
    expect(windowCutoff(now).getTime()).toBe(now.getTime() - WINDOW_MS);
  });
});
