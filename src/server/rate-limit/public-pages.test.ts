import { describe, expect, it } from "vitest";
import { PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE } from "@/config/constants";
import nextConfig from "../../../next.config";
import { isPublicPagePath, limitPublicPage, type PublicPageDeps } from "@/server/rate-limit/public-pages";
import type { RateLimitStore } from "@/server/rate-limit/store";

const SECRET = "s".repeat(32);
const NOW = new Date("2026-12-05T10:00:10.000Z");

function build(overrides: Partial<PublicPageDeps> = {}) {
  const counts = new Map<string, number>();
  const errors: unknown[] = [];
  const store: RateLimitStore = {
    async increment(key, windowStart) {
      const id = `${key}|${windowStart.toISOString()}`;
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      return { count, created: count === 1 };
    },
    async purgeBefore() {},
  };
  const deps: PublicPageDeps = { store, secret: SECRET, now: () => NOW, onError: (error) => errors.push(error), ...overrides };
  return { deps, counts, errors };
}

const visit = (ip: string | null, pathname = "/offers", method = "GET", extra: Record<string, string> = {}) => ({
  method,
  pathname,
  headers: new Headers({ ...(ip === null ? {} : { "x-vercel-forwarded-for": ip }), ...extra }),
});

describe("which paths are public pages", () => {
  it("matches the home page, the offer list and one offer", () => {
    for (const path of ["/", "/offers", "/offers/", "/offers/acme-invoices-x7k2"]) expect(isPublicPagePath(path)).toBe(true);
  });

  it("leaves out the API, the click path, sign-in, signed-in pages, apply, previews and static files", () => {
    for (const path of [
      "/api/v1/offers",
      "/try/abc12345",
      "/try/abc12345/link",
      "/sign-in",
      "/founder/offers",
      "/creator/deals",
      "/offers/acme/apply",
      "/preview/wrapper/ready",
      "/_next/static/chunk.js",
      "/favicon.ico",
    ]) {
      expect(isPublicPagePath(path)).toBe(false);
    }
  });
});

describe("limitPublicPage", () => {
  it("lets the first 120 requests in a minute through and answers the 121st with 429 and Retry-After", async () => {
    const { deps } = build();
    for (let i = 0; i < PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE; i += 1) {
      expect(await limitPublicPage(deps, visit("203.0.113.7"))).toBeNull();
    }
    const blocked = await limitPublicPage(deps, visit("203.0.113.7"));
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("retry-after")).toBe("50");
    expect(blocked?.headers.get("cache-control")).toBe("no-store");
    expect(await blocked?.text()).toBe("Too many requests. Please wait a moment and try again.");
  });

  it("counts each address on its own", async () => {
    const { deps } = build();
    for (let i = 0; i < PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE + 1; i += 1) await limitPublicPage(deps, visit("203.0.113.7"));
    expect(await limitPublicPage(deps, visit("203.0.113.8"))).toBeNull();
  });

  it("starts again in the next minute", async () => {
    const { deps } = build();
    for (let i = 0; i < PUBLIC_PAGE_LIMIT_PER_IP_PER_MINUTE + 1; i += 1) await limitPublicPage(deps, visit("203.0.113.7"));
    const later = build({ store: deps.store, now: () => new Date(NOW.getTime() + 60_000) });
    expect(await limitPublicPage(later.deps, visit("203.0.113.7"))).toBeNull();
  });

  it("never stores the raw address", async () => {
    const { deps, counts } = build();
    await limitPublicPage(deps, visit("203.0.113.7"));
    for (const id of counts.keys()) expect(id).not.toContain("203.0.113.7");
  });

  it("counts only GET and HEAD of the listed pages", async () => {
    const { deps, counts } = build();
    expect(await limitPublicPage(deps, visit("203.0.113.7", "/offers", "POST"))).toBeNull();
    expect(await limitPublicPage(deps, visit("203.0.113.7", "/api/v1/offers"))).toBeNull();
    expect(await limitPublicPage(deps, visit("203.0.113.7", "/try/abc12345"))).toBeNull();
    expect(counts.size).toBe(0);
    await limitPublicPage(deps, visit("203.0.113.7", "/offers", "HEAD"));
    expect(counts.size).toBe(1);
  });

  it("does not count a request with no address into a shared bucket", async () => {
    const { deps, counts } = build();
    expect(await limitPublicPage(deps, visit(null))).toBeNull();
    expect(counts.size).toBe(0);
  });

  it("falls back to x-forwarded-for when the platform header is absent", async () => {
    const { deps, counts } = build();
    await limitPublicPage(deps, visit(null, "/offers", "GET", { "x-forwarded-for": "198.51.100.4, 10.0.0.1" }));
    expect(counts.size).toBe(1);
  });

  it("fails open and reports when the counter is down", async () => {
    const { deps, errors } = build({
      store: {
        async increment() {
          throw Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" });
        },
        async purgeBefore() {},
      },
    });
    expect(await limitPublicPage(deps, visit("203.0.113.7"))).toBeNull();
    expect(errors).toHaveLength(1);
  });

  it("adds no response of its own when allowed, so a page's caching is untouched", async () => {
    const { deps } = build();
    expect(await limitPublicPage(deps, visit("203.0.113.7"))).toBeNull();
  });
});

describe("security headers (next.config.ts)", () => {
  it("keeps every existing header and adds Permissions-Policy", async () => {
    const rules = await nextConfig.headers?.();
    const headers = Object.fromEntries((rules?.[0]?.headers ?? []).map((header) => [header.key, header.value]));
    expect(Object.keys(headers)).toEqual(
      expect.arrayContaining([
        "Strict-Transport-Security",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Content-Security-Policy",
        "Content-Security-Policy-Report-Only",
        "Permissions-Policy",
      ]),
    );
    expect(headers["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain("geolocation=()");
  });
});

describe("middleware matcher", () => {
  it("is the literal list of the public pages", async () => {
    const { config } = await import("@/middleware");
    expect(config.matcher).toEqual(["/", "/offers", "/offers/:slug"]);
  });
});
