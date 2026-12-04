import { describe, expect, it } from "vitest";
import { makeStartup, USER_A, USER_B } from "@/server/offers/fake-repository.test-utils";
import { FakeStartupRepository } from "@/server/startups/fake-repository.test-utils";
import { createStartupHandlers } from "@/server/startups/handlers";
import { createStartupService } from "@/server/startups/service";

const ORIGIN = "https://app.example.com";
const NOW = new Date("2026-12-03T12:00:00.000Z");

function setup(initialUser: string | null = USER_A, suffix = () => "abcd") {
  const repo = new FakeStartupRepository();
  let counter = 0;
  const state = { user: initialUser, userLookups: 0 };
  const handlers = createStartupHandlers({
    service: createStartupService({
      repo,
      now: () => NOW,
      newId: () => `55555555-5555-4555-8555-${String(++counter).padStart(12, "0")}`,
      randomSuffix: suffix,
    }),
    getUserId: async () => {
      state.userLookups += 1;
      return state.user;
    },
    appOrigin: ORIGIN,
  });
  return { repo, handlers, state };
}

const put = (body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/v1/startups/me`, {
    method: "PUT",
    headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

const profile = (change: Record<string, unknown> = {}) => ({
  name: "Acme Invoices",
  website_url: "https://acme.example.com",
  pitch: "Invoices in a minute",
  country: "US",
  ...change,
});

describe("PUT /api/v1/startups/me: create", () => {
  it("creates the profile and answers 201 with the profile only", async () => {
    const { handlers, repo } = setup();
    const response = await handlers.put(put(profile()));
    expect(response.status).toBe(201);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await response.json();
    expect(body).toEqual({
      id: expect.any(String),
      slug: "acme-invoices",
      name: "Acme Invoices",
      website_url: "https://acme.example.com",
      pitch: "Invoices in a minute",
      country: "US",
      founding_partner_number: null,
    });
    expect(repo.startups.size).toBe(1);
  });

  it("owns the new startup by the signed-in user, never by anything in the body", async () => {
    const { handlers, repo } = setup(USER_A);
    await handlers.put(put(profile()));
    expect([...repo.startups.values()].map((row) => row.ownerUserId)).toEqual([USER_A]);
  });

  it("makes the user a founder and writes one audit row", async () => {
    const { handlers, repo } = setup();
    await handlers.put(put(profile()));
    expect(repo.founders.has(USER_A)).toBe(true);
    expect(repo.audit).toHaveLength(1);
    expect(repo.audit[0]).toMatchObject({
      actorUserId: USER_A,
      action: "startup.create",
      entityType: "startup",
      before: null,
      after: { name: "Acme Invoices", slug: "acme-invoices" },
    });
    expect(repo.audit[0]?.requestId).toMatch(/^req_/);
  });

  it("never starts a founding listing or claims a founding number", async () => {
    const { handlers, repo } = setup();
    await handlers.put(put(profile()));
    expect([...repo.startups.values()][0]?.foundingPartnerNumber).toBeNull();
  });

  it("stores a blank pitch and no country as null", async () => {
    const { handlers, repo } = setup();
    const response = await handlers.put(put({ name: "Acme", website_url: "https://acme.example.com" }));
    expect(response.status).toBe(201);
    const row = [...repo.startups.values()][0];
    expect(row?.pitch).toBeNull();
    expect(row?.country).toBeNull();
  });

  it("adds a suffix when the plain slug is taken by another startup", async () => {
    const { handlers, repo } = setup(USER_B);
    repo.addStartup(makeStartup({ slug: "acme-invoices" }));
    const response = await handlers.put(put(profile()));
    expect(response.status).toBe(201);
    expect((await response.json()).slug).toBe("acme-invoices-abcd");
  });

  it("gives up with a 500 after repeated slug clashes and writes nothing", async () => {
    const { handlers, repo } = setup(USER_B);
    repo.addStartup(makeStartup({ slug: "acme-invoices" }));
    repo.addStartup(makeStartup({ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", ownerUserId: "x", slug: "acme-invoices-abcd" }));
    const response = await handlers.put(put(profile()));
    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe("internal_error");
    expect(repo.startups.size).toBe(2);
    expect(repo.audit).toHaveLength(0);
    expect(repo.founders.size).toBe(0);
  });

  it("treats a parallel create by the same user as an update, so one startup exists", async () => {
    const { handlers, repo } = setup(USER_A);
    repo.beforeInsert = () => {
      repo.beforeInsert = null;
      repo.addStartup(makeStartup({ name: "Acme (other tab)" }));
    };
    const response = await handlers.put(put(profile()));
    expect(response.status).toBe(200);
    expect(repo.startups.size).toBe(1);
    expect([...repo.startups.values()][0]?.name).toBe("Acme Invoices");
    expect(repo.audit.map((entry) => entry.action)).toEqual(["startup.update"]);
  });
});

describe("PUT /api/v1/startups/me: update", () => {
  async function created() {
    const ctx = setup();
    const first = await (await ctx.handlers.put(put(profile()))).json();
    return { ...ctx, first };
  }

  it("answers 200, keeps the slug and the id, and records before and after", async () => {
    const { handlers, repo, first } = await created();
    const response = await handlers.put(put(profile({ name: "Acme Billing", pitch: null, country: "GB" })));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ id: first.id, slug: first.slug, name: "Acme Billing", pitch: null, country: "GB" });
    expect(repo.audit).toHaveLength(2);
    expect(repo.audit[1]).toMatchObject({
      action: "startup.update",
      entityId: first.id,
      before: { name: "Acme Invoices", pitch: "Invoices in a minute", country: "US" },
      after: { name: "Acme Billing", pitch: null, country: "GB" },
    });
  });

  it("is idempotent: the same profile twice writes nothing the second time", async () => {
    const { handlers, repo } = await created();
    const again = await handlers.put(put(profile()));
    expect(again.status).toBe(200);
    expect(repo.startups.size).toBe(1);
    expect(repo.audit).toHaveLength(1);
  });

  it("does not let a second call change the slug", async () => {
    const { handlers, repo, first } = await created();
    await handlers.put(put(profile({ name: "A Completely Different Name" })));
    expect([...repo.startups.values()][0]?.slug).toBe(first.slug);
  });
});

describe("PUT /api/v1/startups/me: authorization and tenant isolation", () => {
  it("answers 401 when nobody is signed in and writes nothing", async () => {
    const { handlers, repo } = setup(null);
    const response = await handlers.put(put(profile()));
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("unauthorized");
    expect(repo.startups.size).toBe(0);
    expect(repo.audit).toHaveLength(0);
  });

  it("never changes another user's startup (cross-tenant)", async () => {
    const { handlers, repo, state } = setup(USER_A);
    await handlers.put(put(profile()));
    const aBefore = { ...[...repo.startups.values()][0] };

    state.user = USER_B;
    const response = await handlers.put(put(profile({ name: "Hostile Takeover", website_url: "https://evil.example.com" })));
    expect(response.status).toBe(201);

    const rows = [...repo.startups.values()];
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.ownerUserId === USER_A)).toEqual(aBefore);
    expect(rows.find((row) => row.ownerUserId === USER_B)?.name).toBe("Hostile Takeover");
  });

  it.each(["owner_user_id", "id", "slug", "founding_partner_number", "logo_key", "is_founder"])(
    "rejects %s in the body, so a client cannot target another tenant or set server fields",
    async (field) => {
      const { handlers, repo } = setup();
      const response = await handlers.put(put(profile({ [field]: USER_B })));
      expect(response.status).toBe(422);
      const body = await response.json();
      expect(body.error.details).toContainEqual(expect.objectContaining({ field, rule: "unknown_field" }));
      expect(repo.startups.size).toBe(0);
    },
  );

  it("answers 403 for a request from another origin, before it looks at the session", async () => {
    const { handlers, repo, state } = setup();
    const response = await handlers.put(put(profile(), { origin: "https://evil.example.com" }));
    expect(response.status).toBe(403);
    expect(state.userLookups).toBe(0);
    expect(repo.startups.size).toBe(0);
  });

  it("answers 403 when there is no Origin header", async () => {
    const { handlers } = setup();
    const request = new Request(`${ORIGIN}/api/v1/startups/me`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(profile()),
    });
    expect((await handlers.put(request)).status).toBe(403);
  });
});

describe("PUT /api/v1/startups/me: validation", () => {
  it("answers 422 in the PRD error shape for a bad field", async () => {
    const { handlers, repo } = setup();
    const response = await handlers.put(put(profile({ website_url: "http://acme.example.com" })));
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("validation_error");
    expect(body.error.request_id).toMatch(/^req_/);
    expect(body.error.details).toContainEqual(expect.objectContaining({ field: "website_url" }));
    expect(repo.startups.size).toBe(0);
  });

  it.each([
    ["name too short", { name: "A" }, "name"],
    ["name too long", { name: "a".repeat(81) }, "name"],
    ["pitch too long", { pitch: "a".repeat(121) }, "pitch"],
    ["lower-case country", { country: "us" }, "country"],
    ["a javascript: website", { website_url: "javascript:alert(1)" }, "website_url"],
  ])("rejects %s", async (_label, change, field) => {
    const { handlers, repo } = setup();
    const response = await handlers.put(put(profile(change)));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details.map((d: { field: string }) => d.field)).toContain(field);
    expect(repo.startups.size).toBe(0);
  });

  it("rejects a body that is not JSON", async () => {
    const { handlers } = setup();
    const response = await handlers.put(put("{not json"));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0].rule).toBe("json");
  });

  it("rejects a body that is JSON but not an object", async () => {
    const { handlers } = setup();
    for (const body of ["null", "[]", '"text"', "42"]) {
      expect((await handlers.put(put(body))).status, body).toBe(422);
    }
  });

  it("rejects a content type that is not JSON", async () => {
    const { handlers } = setup();
    const response = await handlers.put(put(JSON.stringify(profile()), { "content-type": "text/plain" }));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0].rule).toBe("content_type");
  });

  it("rejects a body over the size limit without parsing it", async () => {
    const { handlers, repo } = setup();
    const response = await handlers.put(put(JSON.stringify(profile({ pitch: "a".repeat(300 * 1024) }))));
    expect(response.status).toBe(422);
    expect((await response.json()).error.details[0].rule).toBe("too_large");
    expect(repo.startups.size).toBe(0);
  });
});
