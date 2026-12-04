import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";
import { CLICK_DEDUPE_MINUTES } from "@/config/constants";
import { FakeTrackingRepository, makeLink } from "@/server/tracking/fake-repository.test-utils";
import { createTryHandlers } from "@/server/tracking/handlers";
import { createTryService } from "@/server/tracking/service";
import { createVisitorHasher } from "@/server/tracking/visitor-hash";

const ORIGIN = "https://app.example.com";
const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SECRET = "s".repeat(32);
const T0 = new Date("2026-12-03T12:00:00.000Z");

function setup() {
  const repo = new FakeTrackingRepository();
  const logs: Record<string, unknown>[] = [];
  const clock = { now: T0 };
  let counter = 0;
  const handlers = createTryHandlers({
    service: createTryService({
      repo,
      now: () => clock.now,
      // A different, fixed token per call so a test can read it back from the Location.
      randomBytes: (length) => new Uint8Array(length).fill(++counter),
      hashVisitor: createVisitorHasher(SECRET),
    }),
    log: (entry) => logs.push(entry),
  });
  return { repo, handlers, logs, clock };
}

const visit = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  new Request(`${ORIGIN}${path}`, {
    method,
    headers: { "user-agent": CHROME, "x-forwarded-for": "203.0.113.9", ...headers },
  });

const locationOf = (response: Response) => new URL(response.headers.get("location") ?? "");

describe("GET /try/{code}: direct mode", () => {
  it("answers 302 with the founder's URL, bp_ref and the UTM parameters (PRD 7.4.4)", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(302);
    const location = locationOf(response);
    expect(location.origin + location.pathname).toBe("https://acme.example.com/start");
    expect(location.searchParams.get("bp_ref")).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(location.searchParams.get("utm_source")).toBe(BRAND.name.toLowerCase());
    expect(location.searchParams.get("utm_medium")).toBe("creator");
    expect(location.searchParams.get("utm_campaign")).toBe("make-videos-x7k2");
    expect(location.searchParams.get("utm_content")).toBe("alex-acme");
  });

  it("sets no cookie, has no body and is never cached", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(await response.text()).toBe("");
  });

  it("sets no cookie on any outcome", async () => {
    const { repo, handlers } = setup();
    repo.addLink("live-one");
    repo.addLink("revoked-one", makeLink({ revokedAt: T0 }));
    repo.addLink("wrapper-one", makeLink({ linkMode: "wrapper" }));
    repo.addLink("bad-dest", makeLink({ destinationUrl: "http://acme.example.com" }));
    for (const code of ["live-one", "revoked-one", "wrapper-one", "bad-dest", "missing-one", "x"]) {
      const { response } = await handlers.entry(visit(`/try/${code}`), code);
      expect(response.headers.get("set-cookie"), code).toBeNull();
      expect(response.headers.get("cache-control"), code).toBe("no-store");
    }
  });

  it("records one direct click after the response, with the same token it put in the URL", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(repo.clicks).toHaveLength(0);
    expect(afterResponse).not.toBeNull();
    await afterResponse?.();
    expect(repo.clicks).toHaveLength(1);
    const click = repo.clicks[0];
    expect(click).toMatchObject({
      linkId: "66666666-6666-4666-8666-666666666666",
      kind: "direct_click",
      uaClass: "browser",
      isUnique: true,
      dedupeMinutes: CLICK_DEDUPE_MINUTES,
      occurredAt: T0,
    });
    expect(click?.clickToken).toBe(locationOf(response).searchParams.get("bp_ref"));
  });

  it("stores a salted hash, never the address", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    await afterResponse?.();
    const stored = JSON.stringify(repo.clicks);
    expect(stored).not.toContain("203.0.113.9");
    expect(repo.clicks[0]?.ipHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("answers before the click is written: a slow write cannot slow the redirect", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    let release: () => void = () => {};
    repo.holdRecord = new Promise<void>((resolve) => {
      release = resolve;
    });
    const result = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(result.response.status).toBe(302);
    expect(repo.clicks).toHaveLength(0);
    const pending = result.afterResponse?.();
    release();
    await pending;
    expect(repo.clicks).toHaveLength(1);
  });

  it("still redirects when the click cannot be written, and logs only the error class and code", async () => {
    const { repo, handlers, logs } = setup();
    repo.addLink("alex-acme");
    repo.failRecord = Object.assign(new Error("duplicate key value violates ... Key (ip_hash)=(abc)"), { code: "23505" });
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(302);
    await expect(afterResponse?.()).resolves.toBeUndefined();
    expect(logs).toEqual([{ event: "try.click_not_recorded", request_id: expect.stringMatching(/^req_/), name: "Error", code: "23505" }]);
    expect(JSON.stringify(logs)).not.toContain("ip_hash");
  });

  it("looks the code up case-insensitively", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response } = await handlers.entry(visit("/try/ALEX-Acme"), "ALEX-Acme");
    expect(response.status).toBe(302);
    expect(repo.lookups).toEqual(["alex-acme"]);
  });

  it("gives every click its own token", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const a = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    const b = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(locationOf(a.response).searchParams.get("bp_ref")).not.toBe(locationOf(b.response).searchParams.get("bp_ref"));
  });
});

describe("GET /try/{code}: unique clicks (C-20)", () => {
  it("counts a second open by the same visitor within 30 minutes as one unique click", async () => {
    const { repo, handlers, clock } = setup();
    repo.addLink("alex-acme");
    for (const minutes of [0, 10, 29]) {
      clock.now = new Date(T0.getTime() + minutes * 60_000);
      const { afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
      await afterResponse?.();
    }
    expect(repo.clicks.map((click) => click.isUnique)).toEqual([true, false, false]);
  });

  it("counts the same visitor again after the window", async () => {
    const { repo, handlers, clock } = setup();
    repo.addLink("alex-acme");
    for (const minutes of [0, 31]) {
      clock.now = new Date(T0.getTime() + minutes * 60_000);
      const { afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
      await afterResponse?.();
    }
    expect(repo.clicks.map((click) => click.isUnique)).toEqual([true, true]);
  });

  it("counts a different visitor as a separate unique click", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    for (const ip of ["203.0.113.9", "203.0.113.10"]) {
      const { afterResponse } = await handlers.entry(visit("/try/alex-acme", { "x-forwarded-for": ip }), "alex-acme");
      await afterResponse?.();
    }
    expect(repo.clicks.map((click) => click.isUnique)).toEqual([true, true]);
  });
});

describe("GET /try/{code}: visits that are not counted (US-07 'Bots are excluded')", () => {
  it.each([
    ["a crawler", { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }],
    ["a link preview", { "user-agent": "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)" }],
    ["a prefetch", { purpose: "prefetch" }],
    ["curl", { "user-agent": "curl/8.4.0" }],
  ])("redirects %s without a token and records nothing", async (_label, headers) => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme", headers), "alex-acme");
    expect(response.status).toBe(302);
    expect(locationOf(response).searchParams.has("bp_ref")).toBe(false);
    expect(locationOf(response).searchParams.get("utm_source")).toBe(BRAND.name.toLowerCase());
    expect(afterResponse).toBeNull();
    expect(repo.clicks).toHaveLength(0);
  });

  it("does not count a HEAD request", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme", {}, "HEAD"), "alex-acme");
    expect(response.status).toBe(302);
    expect(afterResponse).toBeNull();
  });

  it("counts a visit with no user agent as an 'unknown' click", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const request = new Request(`${ORIGIN}/try/alex-acme`);
    const { afterResponse } = await handlers.entry(request, "alex-acme");
    await afterResponse?.();
    expect(repo.clicks[0]?.uaClass).toBe("unknown");
  });
});

describe("GET /try/{code}/go: the link page's button", () => {
  it("records an outbound click and redirects", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ linkMode: "wrapper" }));
    const { response, afterResponse } = await handlers.go(visit("/try/alex-acme/go"), "alex-acme");
    expect(response.status).toBe(302);
    await afterResponse?.();
    expect(repo.clicks.map((click) => click.kind)).toEqual(["outbound_click"]);
    expect(repo.clicks[0]?.clickToken).toBe(locationOf(response).searchParams.get("bp_ref"));
  });

  it("is not a way into a direct link, which has no second hop", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ linkMode: "direct" }));
    const { response, afterResponse } = await handlers.go(visit("/try/alex-acme/go"), "alex-acme");
    expect(response.status).toBe(404);
    expect(afterResponse).toBeNull();
    expect(repo.clicks).toHaveLength(0);
  });
});

describe("GET /try/{code}: wrapper mode (the link page is not built yet)", () => {
  it("fails closed with 501 and never counts a wrapper deal as a direct click", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ linkMode: "wrapper" }));
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(501);
    expect(response.headers.get("location")).toBeNull();
    expect(afterResponse).toBeNull();
    expect(repo.clicks).toHaveLength(0);
  });
});

describe("GET /try/{code}: links that do nothing", () => {
  it("answers 404 for an unknown code and records no click", async () => {
    const { repo, handlers } = setup();
    const { response, afterResponse } = await handlers.entry(visit("/try/nobody"), "nobody");
    expect(response.status).toBe(404);
    expect(afterResponse).toBeNull();
    expect(repo.clicks).toHaveLength(0);
  });

  it.each(["", "ab", "-abc", "a".repeat(41), "ab c", "..", "%2e%2e", "ab\ncd"])(
    "answers 404 for %j without querying the database",
    async (code) => {
      const { repo, handlers } = setup();
      const { response } = await handlers.entry(visit("/try/x"), code);
      expect(response.status).toBe(404);
      expect(repo.lookups).toEqual([]);
    },
  );

  it("answers 410 for a revoked link and records no click", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ revokedAt: new Date("2026-12-01T00:00:00Z") }));
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(410);
    expect(await response.text()).toBe("This offer is no longer active.");
    expect(response.headers.get("location")).toBeNull();
    expect(afterResponse).toBeNull();
  });

  it.each(["cancelled", "lapsed", "expired_unconfirmed"])("answers 410 when the deal is %s", async (dealStatus) => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ dealStatus }));
    expect((await handlers.entry(visit("/try/alex-acme"), "alex-acme")).response.status).toBe(410);
  });

  it.each(["active", "measuring", "completed", "disputed"])("still redirects when the deal is %s", async (dealStatus) => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme", makeLink({ dealStatus }));
    expect((await handlers.entry(visit("/try/alex-acme"), "alex-acme")).response.status).toBe(302);
  });
});

describe("GET /try/{code}: the redirect can only go to the stored destination", () => {
  it.each([
    ["http", "http://acme.example.com"],
    ["javascript:", "javascript:alert(1)"],
    ["a credentialed URL", "https://user:pass@acme.example.com"],
  ])("refuses a stored destination that is %s, with 503 and no Location", async (_label, destinationUrl) => {
    const { repo, handlers, logs } = setup();
    repo.addLink("alex-acme", makeLink({ destinationUrl }));
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
    expect(afterResponse).toBeNull();
    expect(logs).toEqual([{ event: "try.invalid_destination", request_id: expect.stringMatching(/^req_/) }]);
  });

  it("ignores anything in the request that looks like a destination", async () => {
    const { repo, handlers } = setup();
    repo.addLink("alex-acme");
    const request = visit("/try/alex-acme?url=https://evil.example.com&next=//evil.example.com&redirect=https://evil.example.com", {
      host: "evil.example.com",
      "x-forwarded-host": "evil.example.com",
      referer: "https://evil.example.com/",
    });
    const { response } = await handlers.entry(request, "alex-acme");
    expect(locationOf(response).origin).toBe("https://acme.example.com");
    expect(locationOf(response).searchParams.has("url")).toBe(false);
  });

  it("only ever puts the code in utm_content, encoded", async () => {
    const { repo, handlers } = setup();
    for (const code of ["abc", "a-b-c", "7k3m9qxa", "alex-acme-2"]) repo.addLink(code);
    for (const code of ["abc", "a-b-c", "7k3m9qxa", "alex-acme-2"]) {
      const { response } = await handlers.entry(visit(`/try/${code}`), code);
      expect(locationOf(response).origin).toBe("https://acme.example.com");
      expect(locationOf(response).searchParams.get("utm_content")).toBe(code);
    }
  });
});

describe("GET /try/{code}: when the database is down", () => {
  it("answers 503 with Retry-After, logs the class only, and leaks nothing", async () => {
    const { repo, handlers, logs } = setup();
    repo.addLink("alex-acme");
    repo.failLookup = Object.assign(new Error("connection to 10.0.0.5:5432 refused, password=hunter2"), { code: "ECONNREFUSED" });
    const { response, afterResponse } = await handlers.entry(visit("/try/alex-acme"), "alex-acme");
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("5");
    expect(response.headers.get("location")).toBeNull();
    expect(afterResponse).toBeNull();
    expect(await response.text()).not.toContain("hunter2");
    expect(logs).toEqual([{ event: "try.lookup_failed", request_id: expect.stringMatching(/^req_/), name: "Error", code: "ECONNREFUSED" }]);
    expect(JSON.stringify(logs)).not.toContain("hunter2");
  });
});
