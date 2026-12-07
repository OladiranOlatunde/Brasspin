import { beforeEach, describe, expect, it } from "vitest";
import { DELIVERABLE_SPACING_DAYS, TERMS_CONFIRM_HOURS } from "@/config/constants";
import { freezeTerms } from "@/server/domain/terms-hash";
import { FakeDealRepository, type FakeDealRow } from "@/server/deals/fake-repository.test-utils";
import { createDealHandlers } from "@/server/deals/handlers";
import { createDealService } from "@/server/deals/service";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import { UniqueViolation } from "@/server/offers/repository";
import { makeOfferRow } from "@/server/offers/fake-repository.test-utils";

const ORIGIN = "https://app.example.com";
const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const FOUNDER_USER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "99999999-9999-4999-8999-999999999990";
const DEAL = "77777777-7777-4777-8777-777777777777";
const OFFER = "33333333-3333-4333-8333-333333333333";
const ACCEPTED_AT = new Date("2026-12-01T12:00:00.000Z");
const HOUR = 3_600_000;

const terms = makeOfferRow().terms as never;
const frozen = freezeTerms(terms);

let repo: FakeDealRepository;
let now: Date;
let signedIn: string | null;
let counter: number;

function build() {
  const service = createDealService({
    repo,
    now: () => now,
    newId: () => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`,
    randomSuffix: () => `s${counter}x${Math.floor(counter / 2)}`,
  });
  return createDealHandlers({
    service,
    getUserId: async () => signedIn,
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: new FakeIdempotencyStore(), now: () => now, onHousekeepingError: () => {} }),
  });
}

const dealRow = (overrides: Partial<FakeDealRow> = {}): FakeDealRow => ({
  dealId: DEAL,
  offerId: OFFER,
  status: "awaiting_confirmation",
  confirmBy: new Date(ACCEPTED_AT.getTime() + TERMS_CONFIRM_HOURS * HOUR),
  confirmedAt: null,
  creatorUserId: CREATOR_USER,
  founderUserId: FOUNDER_USER,
  termsSnapshot: frozen.snapshot,
  termsHash: frozen.hash,
  canonVersion: frozen.canonVersion,
  offerSlug: "acme-invoices",
  productUrl: "https://acme.example.com/",
  creatorHandle: "creator-handle",
  measurementDays: 14,
  ...overrides,
});

const confirm = (body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/v1/deals/${DEAL}/confirm`, {
    method: "POST",
    headers: { origin: ORIGIN, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeEach(() => {
  repo = new FakeDealRepository();
  repo.addDeal(dealRow());
  now = new Date(ACCEPTED_AT.getTime() + HOUR);
  signedIn = CREATOR_USER;
  counter = 0;
});

describe("POST /deals/{id}/confirm", () => {
  it("the creator confirms: the deal is active, one deliverable and one link per deliverable exist (R17)", async () => {
    const response = await build().confirm(confirm(), DEAL);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ deal_id: DEAL, status: "active", confirmed_at: now.toISOString() });
    expect(body.deliverables).toHaveLength(frozen.snapshot.deliverablesTotal);
    for (const row of body.deliverables) expect(row.tracking_url).toMatch(new RegExp(`^${ORIGIN}/try/[a-z0-9-]{3,40}$`));
    expect(repo.deals.get(DEAL)?.status).toBe("active");
    expect(repo.audit).toEqual([{ action: "deal.confirm", entityId: DEAL, actorUserId: CREATOR_USER }]);
  });

  it("links are readable slugs from the creator handle, and never a reserved code", async () => {
    const body = await (await build().confirm(confirm(), DEAL)).json();
    for (const row of body.deliverables) {
      const code = String(row.tracking_url).split("/try/")[1] ?? "";
      expect(code.startsWith("creator-handle-")).toBe(true);
      expect(["preview", "healthcheck"]).not.toContain(code);
    }
  });

  it("deliverables are numbered from 1 and due DELIVERABLE_SPACING_DAYS apart from confirmation (documented default)", async () => {
    const body = await (await build().confirm(confirm(), DEAL)).json();
    body.deliverables.forEach((row: { seq: number; due_at: string }, index: number) => {
      expect(row.seq).toBe(index + 1);
      expect(new Date(row.due_at).getTime() - now.getTime()).toBe((index + 1) * DELIVERABLE_SPACING_DAYS * 24 * HOUR);
    });
  });

  it("a second confirm answers 200 with the same deliverables and writes nothing new", async () => {
    const handlers = build();
    const first = await (await handlers.confirm(confirm(), DEAL)).json();
    const second = await handlers.confirm(confirm(), DEAL);
    expect(second.status).toBe(200);
    const again = await second.json();
    expect(again.deliverables.map((row: { tracking_url: string }) => row.tracking_url)).toEqual(
      first.deliverables.map((row: { tracking_url: string }) => row.tracking_url),
    );
    expect(repo.confirmCalls).toBe(1);
  });

  it("confirming exactly at the 72 hour mark is allowed; one millisecond later is not", async () => {
    now = new Date(ACCEPTED_AT.getTime() + TERMS_CONFIRM_HOURS * HOUR);
    expect((await build().confirm(confirm(), DEAL)).status).toBe(201);

    repo = new FakeDealRepository();
    repo.addDeal(dealRow());
    now = new Date(ACCEPTED_AT.getTime() + TERMS_CONFIRM_HOURS * HOUR + 1);
    const late = await build().confirm(confirm(), DEAL);
    expect(late.status).toBe(409);
    expect(repo.deals.get(DEAL)?.status).toBe("awaiting_confirmation");
    expect(repo.deliverables.size).toBe(0);
  });

  it("the founder cannot confirm (R22): 403, nothing written", async () => {
    signedIn = FOUNDER_USER;
    const response = await build().confirm(confirm(), DEAL);
    expect(response.status).toBe(403);
    expect(repo.deals.get(DEAL)?.status).toBe("awaiting_confirmation");
  });

  it("a user who is not a party gets 404, the same as a deal that does not exist", async () => {
    signedIn = STRANGER;
    expect((await build().confirm(confirm(), DEAL)).status).toBe(404);
    expect((await build().confirm(confirm(), "55555555-5555-4555-8555-555555555550")).status).toBe(404);
  });

  it("401 when not signed in, 403 for another origin (checked before the session), 404 for a bad id", async () => {
    signedIn = null;
    expect((await build().confirm(confirm(), DEAL)).status).toBe(401);
    signedIn = CREATOR_USER;
    expect((await build().confirm(confirm(undefined, { origin: "https://evil.example.com" }), DEAL)).status).toBe(403);
    expect((await build().confirm(confirm(), "not-a-uuid")).status).toBe(404);
  });

  it("takes no body", async () => {
    const response = await build().confirm(confirm({ extra: 1 }), DEAL);
    expect(response.status).toBe(422);
  });

  it("an expired or cancelled deal cannot be confirmed", async () => {
    for (const status of ["expired_unconfirmed", "cancelled", "invited"]) {
      repo.addDeal(dealRow({ status }));
      const response = await build().confirm(confirm(), DEAL);
      expect(response.status).toBe(409);
    }
    expect(repo.deliverables.size).toBe(0);
  });

  it("refuses to confirm terms whose hash no longer matches (INV-13)", async () => {
    repo.addDeal(dealRow({ termsSnapshot: { ...(frozen.snapshot as object), baseCents: 1 } }));
    const response = await build().confirm(confirm(), DEAL);
    expect(response.status).toBe(500);
    expect(repo.deals.get(DEAL)?.status).toBe("awaiting_confirmation");
  });

  it("verifies under the stored canon_version: an unknown version fails closed", async () => {
    repo.addDeal(dealRow({ canonVersion: 99 }));
    expect((await build().confirm(confirm(), DEAL)).status).toBe(500);
    expect(repo.deals.get(DEAL)?.status).toBe("awaiting_confirmation");
  });

  it("a taken link code is retried with new codes, and the deal is confirmed once", async () => {
    let first = true;
    repo.beforeConfirm = () => {
      if (!first) return;
      first = false;
      throw new UniqueViolation("tracking_links_code_key");
    };
    const response = await build().confirm(confirm(), DEAL);
    expect(response.status).toBe(201);
    expect(repo.confirmCalls).toBe(2);
    expect(repo.audit.filter((row) => row.action === "deal.confirm")).toHaveLength(1);
  });

  it("gives up with an error after repeated code collisions, and writes nothing", async () => {
    repo.beforeConfirm = () => {
      throw new UniqueViolation("tracking_links_code_key");
    };
    await expect(build().confirm(confirm(), DEAL)).resolves.toMatchObject({ status: 500 });
    expect(repo.confirmCalls).toBe(5);
    expect(repo.deals.get(DEAL)?.status).toBe("awaiting_confirmation");
  });

  it("when it expires at the same moment, nothing is written and the answer is a conflict", async () => {
    repo.beforeConfirm = () => {
      repo.addDeal(dealRow({ status: "expired_unconfirmed" }));
    };
    const response = await build().confirm(confirm(), DEAL);
    expect(response.status).toBe(409);
    expect(repo.deliverables.size).toBe(0);
  });

  it("the same Idempotency-Key returns the first answer without a second write", async () => {
    const handlers = build();
    const first = await handlers.confirm(confirm(undefined, { "idempotency-key": "k-1" }), DEAL);
    const second = await handlers.confirm(confirm(undefined, { "idempotency-key": "k-1" }), DEAL);
    expect(second.status).toBe(first.status);
    expect(repo.confirmCalls).toBe(1);
  });
});

describe("expiry of unconfirmed deals (tick job)", () => {
  const service = () => createDealService({ repo, now: () => now, newId: () => "x", randomSuffix: () => "x" });

  it("expires only deals past confirm_by, frees one slot each, writes no reliability event", async () => {
    repo.slotsFilled.set(OFFER, 1);
    repo.addDeal(dealRow({ dealId: "dededede-0000-4000-8000-dededededed1", confirmBy: new Date(now.getTime() - 1) }));
    repo.addDeal(dealRow({ dealId: "dededede-0000-4000-8000-dededededed2", confirmBy: new Date(now.getTime() + HOUR) }));
    repo.addDeal(dealRow({ dealId: "dededede-0000-4000-8000-dededededed3", status: "active", confirmBy: new Date(now.getTime() - HOUR) }));
    const { expired } = await service().expireUnconfirmed("req-tick");
    expect(expired).toEqual(["dededede-0000-4000-8000-dededededed1"]);
    expect(repo.deals.get("dededede-0000-4000-8000-dededededed1")?.status).toBe("expired_unconfirmed");
    expect(repo.deals.get("dededede-0000-4000-8000-dededededed2")?.status).toBe("awaiting_confirmation");
    expect(repo.deals.get("dededede-0000-4000-8000-dededededed3")?.status).toBe("active");
    expect(repo.slotsFilled.get(OFFER)).toBe(0);
    expect(repo.audit.map((row) => row.action)).toEqual(["deal.expire_unconfirmed"]);
  });

  it("is idempotent: a second run finds nothing", async () => {
    repo.slotsFilled.set(OFFER, 1);
    repo.addDeal(dealRow({ confirmBy: new Date(now.getTime() - 1) }));
    expect((await service().expireUnconfirmed("a")).expired).toEqual([DEAL]);
    expect((await service().expireUnconfirmed("b")).expired).toEqual([]);
    expect(repo.slotsFilled.get(OFFER)).toBe(0);
  });
});
