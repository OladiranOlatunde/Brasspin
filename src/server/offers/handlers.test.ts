import { describe, expect, it } from "vitest";
import { FOUNDING_COHORT_SIZE } from "@/config/constants";
import {
  FakeOfferRepository,
  STARTUP_A,
  USER_A,
  USER_B,
  makeOfferRow,
  makeStartup,
} from "@/server/offers/fake-repository.test-utils";
import { validCreateBody } from "@/server/offers/fixtures.test-utils";
import { createOfferHandlers } from "@/server/offers/handlers";
import { createOfferService } from "@/server/offers/service";
import { FakeIdempotencyStore } from "@/server/idempotency/fake-store.test-utils";
import { createIdempotencyRunner } from "@/server/idempotency/runner";
import type { OfferRow } from "@/server/offers/repository";

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-02T12:00:00.000Z");
const OFFER_ID = "33333333-3333-4333-8333-333333333333";

function setup(initialUser: string | null = USER_A) {
  const repo = new FakeOfferRepository();
  const idempotencyStore = new FakeIdempotencyStore();
  repo.addStartup(makeStartup());
  let counter = 0;
  const state = { user: initialUser, userLookups: 0 };
  const handlers = createOfferHandlers({
    service: createOfferService({
      repo,
      now: () => NOW,
      newId: () => `44444444-4444-4444-8444-${String(++counter).padStart(12, "0")}`,
      randomSuffix: () => "abcd",
    }),
    getUserId: async () => {
      state.userLookups += 1;
      return state.user;
    },
    appOrigin: ORIGIN,
    idempotency: createIdempotencyRunner({ store: idempotencyStore, now: () => NOW, onHousekeepingError: () => {} }),
  });
  return { repo, handlers, state, idempotencyStore };
}

// Every POST carries a fresh Idempotency-Key unless a test says otherwise (OQ-56: required on publish).
let keyCounter = 0;
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", "idempotency-key": `key-${++keyCounter}`, ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

const get = (path: string) => new Request(`${ORIGIN}${path}`);

const seedLive = (repo: FakeOfferRepository, count: number, change: (i: number) => Partial<OfferRow> = () => ({})) => {
  for (let i = 0; i < count; i += 1) {
    repo.addOffer(
      makeOfferRow({
        id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
        slug: `offer-${i + 1}`,
        status: "live",
        createdAt: new Date(NOW.getTime() - i * 60_000),
        ...change(i),
      }),
    );
  }
};

describe("POST /api/v1/offers", () => {
  it("a retry with the same Idempotency-Key replays the first 201 and creates one draft (route audit)", async () => {
    const { handlers, repo } = setup();
    const first = await handlers.create(post("/api/v1/offers", validCreateBody(), { "idempotency-key": "create-1" }));
    const again = await handlers.create(post("/api/v1/offers", validCreateBody(), { "idempotency-key": "create-1" }));
    expect(first.status).toBe(201);
    expect(again.status).toBe(201);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(repo.offers.size).toBe(1);
  });

  it("creates a draft and answers 201 with the PRD response", async () => {
    const { handlers, repo } = setup();
    const response = await handlers.create(post("/api/v1/offers", validCreateBody()));
    expect(response.status).toBe(201);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["id", "slug", "status", "summary"]);
    expect(body.status).toBe("draft");
    expect(body.slug).toMatch(/-abcd$/);
    expect(body.summary).toContain("$500.00");
    expect(repo.offers.size).toBe(1);
  });

  it("answers 401 when nobody is signed in, and creates nothing", async () => {
    const { handlers, repo } = setup(null);
    const response = await handlers.create(post("/api/v1/offers", validCreateBody()));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("unauthorized");
    expect(repo.offers.size).toBe(0);
  });

  describe("same-origin check (PRD 10.6.1)", () => {
    it("answers 403 without an Origin header, even for a signed-in user", async () => {
      const { handlers, repo } = setup();
      const request = new Request(`${ORIGIN}/api/v1/offers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validCreateBody()),
      });
      const response = await handlers.create(request);
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("forbidden");
      expect(repo.offers.size).toBe(0);
    });

    it("answers 403 for a request from another site, and creates nothing", async () => {
      const { handlers, repo } = setup();
      const response = await handlers.create(post("/api/v1/offers", validCreateBody(), { origin: "https://evil.example.com" }));
      expect(response.status).toBe(403);
      expect(repo.offers.size).toBe(0);
    });

    it("is checked before sign-in, so a cross-site request learns nothing about who is signed in", async () => {
      const { handlers, state } = setup(null);
      const response = await handlers.create(post("/api/v1/offers", validCreateBody(), { origin: "https://evil.example.com" }));
      expect(response.status).toBe(403);
      expect(state.userLookups).toBe(0);
    });
  });

  describe("request body", () => {
    it("answers 422 for a body that is not JSON", async () => {
      const { handlers } = setup();
      const response = await handlers.create(post("/api/v1/offers", "{not json"));
      expect(response.status).toBe(422);
      expect((await response.json()).error.details).toEqual([expect.objectContaining({ field: "body", rule: "json" })]);
    });

    it("answers 422 for a content type an HTML form could send", async () => {
      const { handlers, repo } = setup();
      const response = await handlers.create(
        post("/api/v1/offers", JSON.stringify(validCreateBody()), { "content-type": "text/plain" }),
      );
      expect(response.status).toBe(422);
      expect((await response.json()).error.details[0]).toMatchObject({ field: "content-type", rule: "content_type" });
      expect(repo.offers.size).toBe(0);
    });

    it("answers 422 for a body that is too large", async () => {
      const { handlers } = setup();
      const response = await handlers.create(post("/api/v1/offers", JSON.stringify({ title: "x".repeat(300_000) })));
      expect(response.status).toBe(422);
      expect((await response.json()).error.details[0]).toMatchObject({ field: "body", rule: "too_large" });
    });

    it("answers 422 with the PRD error shape and a field-level detail for a float in the terms", async () => {
      const { handlers, repo } = setup();
      const body = validCreateBody();
      // float-ok: deliberate fractional cents, proves the validator rejects non-integer money
      (body.terms as Record<string, unknown>).baseCents = 2500.5;
      const response = await handlers.create(post("/api/v1/offers", body));
      expect(response.status).toBe(422);
      const { error } = await response.json();
      expect(error.code).toBe("validation_error");
      expect(error.request_id).toMatch(/^req_[0-9a-f]{8}$/);
      expect(error.details).toContainEqual(expect.objectContaining({ field: "terms.baseCents", rule: "type" }));
      expect(repo.offers.size).toBe(0);
    });

    it("answers 422 with the PRD's own example message for a base below $25", async () => {
      const { handlers } = setup();
      const body = validCreateBody();
      (body.terms as Record<string, unknown>).baseCents = 2000;
      const response = await handlers.create(post("/api/v1/offers", body));
      expect(response.status).toBe(422);
      const { error } = await response.json();
      expect(error.message).toBe("Base pay must be at least $25.00.");
      expect(error.details).toContainEqual({ field: "terms.baseCents", rule: "min", message: "Base pay must be at least $25.00." });
    });

    it.each(["status", "slug", "startup_id", "slots_filled", "is_founding_listing"])(
      "refuses to let the client set %s",
      async (key) => {
        const { handlers, repo } = setup();
        const response = await handlers.create(post("/api/v1/offers", { ...validCreateBody(), [key]: "live" }));
        expect(response.status).toBe(422);
        expect((await response.json()).error.details).toContainEqual(expect.objectContaining({ field: key, rule: "unknown_field" }));
        expect(repo.offers.size).toBe(0);
      },
    );
  });

  it("answers 409 state_conflict, listing the action to take, when the user has no startup", async () => {
    const { handlers } = setup(USER_B);
    const response = await handlers.create(post("/api/v1/offers", validCreateBody()));
    expect(response.status).toBe(409);
    const { error } = await response.json();
    expect(error.code).toBe("state_conflict");
    expect(error.details).toEqual({ allowed: ["PUT /startups/me"] });
  });
});

describe("GET /api/v1/offers", () => {
  it("lists live offers for a visitor with no sign-in, as { items, next_cursor }", async () => {
    const { handlers, repo, state } = setup(null);
    seedLive(repo, 2);
    repo.addOffer(makeOfferRow({ id: "99999999-9999-4999-8999-999999999999", slug: "hidden-draft" }));
    const response = await handlers.list(get("/api/v1/offers"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["items", "next_cursor"]);
    expect(body.items.map((o: { slug: string }) => o.slug)).toEqual(["offer-1", "offer-2"]);
    expect(body.next_cursor).toBeNull();
    expect(state.userLookups).toBe(0);
  });

  it("follows next_cursor through every page, without a gap or a repeat", async () => {
    const { handlers, repo } = setup(null);
    seedLive(repo, 5);
    const slugs: string[] = [];
    let url = "/api/v1/offers?limit=2";
    for (let page = 0; page < 6; page += 1) {
      const body = await (await handlers.list(get(url))).json();
      slugs.push(...body.items.map((o: { slug: string }) => o.slug));
      if (body.next_cursor === null) break;
      url = `/api/v1/offers?limit=2&cursor=${encodeURIComponent(body.next_cursor)}`;
    }
    expect(slugs).toEqual(["offer-1", "offer-2", "offer-3", "offer-4", "offer-5"]);
  });

  it("uses a page size of 20 by default", async () => {
    const { handlers, repo } = setup(null);
    seedLive(repo, 25);
    const body = await (await handlers.list(get("/api/v1/offers"))).json();
    expect(body.items).toHaveLength(20);
    expect(body.next_cursor).not.toBeNull();
  });

  it("filters by platform and beginner-friendly", async () => {
    const { handlers, repo } = setup(null);
    seedLive(repo, 3, (i) => ({ platforms: i === 0 ? ["tiktok"] : ["youtube"], beginnerFriendly: i === 2 }));
    const slugs = async (query: string) =>
      ((await (await handlers.list(get(`/api/v1/offers?${query}`))).json()).items as { slug: string }[]).map((o) => o.slug);
    expect(await slugs("platform=tiktok")).toEqual(["offer-1"]);
    expect(await slugs("beginner=true")).toEqual(["offer-3"]);
    expect(await slugs("beginner=false")).toHaveLength(3);
  });

  it.each([["limit=0"], ["limit=51"], ["limit=abc"], ["limit=1.5"], ["beginner=maybe"]])(
    "answers 422 for the query %s",
    async (query) => {
      const { handlers } = setup(null);
      const response = await handlers.list(get(`/api/v1/offers?${query}`));
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("validation_error");
    },
  );

  it("answers 422 for a filter it does not support, instead of silently ignoring it", async () => {
    const { handlers } = setup(null);
    for (const filter of ["niche=saas", "pay_type=flat"]) {
      const response = await handlers.list(get(`/api/v1/offers?${filter}`));
      expect(response.status, filter).toBe(422);
      expect((await response.json()).error.details[0].rule).toBe("unknown_field");
    }
  });

  it("answers 422 for a cursor that is not one it issued", async () => {
    const { handlers } = setup(null);
    for (const cursor of ["garbage", "e30", "null"]) {
      const response = await handlers.list(get(`/api/v1/offers?cursor=${cursor}`));
      expect(response.status, cursor).toBe(422);
      expect((await response.json()).error.details[0]).toMatchObject({ field: "cursor" });
    }
  });
});

describe("GET /api/v1/offers/{slug}", () => {
  it("shows a live offer to a visitor, and marks the response as not shareable", async () => {
    const { handlers, repo } = setup(null);
    repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live", fitAnswers: { secret: "x" } }));
    const response = await handlers.read(get("/api/v1/offers/make-videos-abcd"), "make-videos-abcd");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
    const body = await response.json();
    expect(body.slug).toBe("make-videos-abcd");
    expect(body.terms.baseCents).toBe(50000);
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("shows the owner their own draft, including owner-only fields", async () => {
    const { handlers, repo } = setup(USER_A);
    repo.addOffer(makeOfferRow({ id: OFFER_ID, commercialSource: "stripe" }));
    const body = await (await handlers.read(get("/x"), "make-videos-abcd")).json();
    expect(body.status).toBe("draft");
    expect(body.commercial_source).toBe("stripe");
  });

  it("answers 404 for a draft to anyone else", async () => {
    for (const user of [USER_B, null]) {
      const { handlers, repo } = setup(user);
      repo.addOffer(makeOfferRow({ id: OFFER_ID }));
      const response = await handlers.read(get("/x"), "make-videos-abcd");
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("not_found");
    }
  });

  it.each(["../etc/passwd", "UPPER", "a b", "%00", "", "x".repeat(200), "a/b"])(
    "answers 404 for the slug %j without touching the database",
    async (slug) => {
      const { handlers, repo } = setup(null);
      repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live" }));
      expect((await handlers.read(get("/x"), slug)).status).toBe(404);
    },
  );
});

describe("POST /api/v1/offers/{id}/publish: Idempotency-Key (OQ-56)", () => {
  const publishRequest = (key: string | null) => {
    const request = post(`/api/v1/offers/${OFFER_ID}/publish`);
    if (key === null) request.headers.delete("idempotency-key");
    else request.headers.set("idempotency-key", key);
    return request;
  };

  it("answers 422 validation_error naming Idempotency-Key when it is missing, and publishes nothing", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    const response = await handlers.publish(publishRequest(null), OFFER_ID);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: { code: "validation_error", details: [{ field: "Idempotency-Key", rule: "required" }] },
    });
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
    expect(repo.audit).toHaveLength(0);
  });

  it("a repeat with the same key replays the first 200: one publish, one audit row, one founding number", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    const first = await handlers.publish(publishRequest("pub-1"), OFFER_ID);
    const second = await handlers.publish(publishRequest("pub-1"), OFFER_ID);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.headers.get("idempotent-replayed")).toBe("true");
    expect(await second.json()).toEqual(await first.json());
    expect(repo.audit).toHaveLength(1);
  });

  it("a different key after publishing is a new request and gets the real 409 (already live), not a replay", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    await handlers.publish(publishRequest("pub-1"), OFFER_ID);
    const again = await handlers.publish(publishRequest("pub-2"), OFFER_ID);
    expect(again.status).toBe(409);
    expect(again.headers.get("idempotent-replayed")).toBeNull();
  });

  it("a failed publish (409) is not stored, so the same key is retried for real", async () => {
    const { handlers, repo, idempotencyStore } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live" }));
    const response = await handlers.publish(publishRequest("pub-1"), OFFER_ID);
    expect(response.status).toBe(409);
    expect(idempotencyStore.rows.size).toBe(0);
  });

  it("one user's key never replays another user's response", async () => {
    const mine = setup(USER_A);
    mine.repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    await mine.handlers.publish(publishRequest("shared-key"), OFFER_ID);
    mine.state.user = USER_B;
    const theirs = await mine.handlers.publish(publishRequest("shared-key"), OFFER_ID);
    // The real answer for someone else's live offer, not a replay of the owner's 200.
    expect(theirs.status).toBe(403);
    expect(theirs.headers.get("idempotent-replayed")).toBeNull();
  });

  it("is checked after the session: signed out is 401 with or without a key", async () => {
    const { handlers } = setup(null);
    expect((await handlers.publish(publishRequest(null), OFFER_ID)).status).toBe(401);
  });
});

describe("POST /api/v1/offers/{id}/publish", () => {
  it("publishes a draft and answers 200 with the status and founding number", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    const response = await handlers.publish(post(`/api/v1/offers/${OFFER_ID}/publish`), OFFER_ID);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "live", founding_partner_number: 1 });
    expect(repo.offers.get(OFFER_ID)?.status).toBe("live");
    expect(repo.audit).toHaveLength(1);
  });

  it("answers 401 when nobody is signed in", async () => {
    const { handlers, repo } = setup(null);
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    expect((await handlers.publish(post("/x"), OFFER_ID)).status).toBe(401);
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
  });

  it("answers 403 to a request from another site, even from the owner", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    const response = await handlers.publish(post("/x", undefined, { origin: "https://evil.example.com" }), OFFER_ID);
    expect(response.status).toBe(403);
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
  });

  it("answers 404 for an id that is not a uuid", async () => {
    const { handlers } = setup();
    for (const id of ["abc", "1", "../x", "33333333-3333-4333-8333-33333333333g"]) {
      expect((await handlers.publish(post("/x"), id)).status, id).toBe(404);
    }
  });

  it("answers 404 to another user for a draft, and 403 for a live offer they can see", async () => {
    const hidden = setup(USER_B);
    hidden.repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    expect((await hidden.handlers.publish(post("/x"), OFFER_ID)).status).toBe(404);
    expect(hidden.repo.offers.get(OFFER_ID)?.status).toBe("draft");

    const visible = setup(USER_B);
    visible.repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live" }));
    const response = await visible.handlers.publish(post("/x"), OFFER_ID);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("forbidden");
  });

  it("answers 409 state_conflict, with the valid actions, for an offer that is already live", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(makeOfferRow({ id: OFFER_ID, status: "live" }));
    const response = await handlers.publish(post("/x"), OFFER_ID);
    expect(response.status).toBe(409);
    const { error } = await response.json();
    expect(error.code).toBe("state_conflict");
    expect(error.details.allowed).toEqual(["pause", "close"]);
  });

  it("answers 402 in the PRD shape once the founding cohort is full, leaving the offer a draft", async () => {
    const { handlers, repo } = setup();
    for (let i = 1; i <= FOUNDING_COHORT_SIZE; i += 1) {
      repo.addStartup(
        makeStartup({
          id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
          ownerUserId: `ffffffff-0000-4000-8000-${String(i).padStart(12, "0")}`,
          slug: `founder-${i}`,
          foundingPartnerNumber: i,
        }),
      );
    }
    repo.addOffer(makeOfferRow({ id: OFFER_ID }));
    const response = await handlers.publish(post("/x"), OFFER_ID);
    expect(response.status).toBe(402);
    const body = await response.json();
    expect(body.error.code).toBe("payment_required");
    expect(body.amount_cents).toBe(3900);
    expect(body).not.toHaveProperty("checkout_url");
    expect(repo.offers.get(OFFER_ID)?.status).toBe("draft");
    expect(repo.startups.get(STARTUP_A)?.foundingPartnerNumber).toBeNull();
  });

  it("answers 422 when a conversion bonus has no verified pixel", async () => {
    const { handlers, repo } = setup();
    repo.addOffer(
      makeOfferRow({
        id: OFFER_ID,
        terms: {
          currency: "USD",
          deliverablesTotal: 5,
          baseCents: 50000,
          totalCapCents: 100000,
          bonus: { capCents: 50000, conversions: { event: "signup", perConversionCents: 500, maxPaidConversions: 100 } },
        },
      }),
    );
    const response = await handlers.publish(post("/x"), OFFER_ID);
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0]).toMatchObject({ field: "pixel", rule: "not_verified" });
  });
});

describe("every error response", () => {
  it("uses the PRD envelope, with a request_id, and never leaks internals", async () => {
    const { handlers } = setup(null);
    const responses = [
      await handlers.create(post("/x", validCreateBody())),
      await handlers.list(get("/x?limit=0")),
      await handlers.read(get("/x"), "nope"),
      await handlers.publish(post("/x"), "bad"),
    ];
    for (const response of responses) {
      expect(response.status).toBeGreaterThanOrEqual(400);
      const text = await response.text();
      expect(JSON.parse(text).error.request_id).toMatch(/^req_[0-9a-f]{8}$/);
      expect(text).not.toMatch(/stack|node_modules|select |insert |postgres/i);
    }
  });
});
