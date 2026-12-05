import { afterEach, describe, expect, it, vi } from "vitest";
import { guardAuthRoute } from "@/auth/guard";
import { EnvError } from "@/config/env";

const request = new Request("https://app.example.com/api/v1/auth/signin", {
  method: "POST",
  headers: { origin: "https://app.example.com", "sec-fetch-site": "same-origin" },
});

const enabledEnv = {
  enabled: true as const,
  secret: "s".repeat(40),
  resendKey: "re_x",
  emailFrom: "a@b.co",
  databaseUrl: "postgres://x",
  appOrigin: "https://app.example.com",
};

afterEach(() => vi.restoreAllMocks());

describe("guardAuthRoute", () => {
  it("answers 404 in the PRD error shape and never calls Auth.js when auth is disabled", async () => {
    const handler = vi.fn(() => new Response("should not run"));
    const response = await guardAuthRoute(handler, () => ({ enabled: false }))(request);
    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await response.json();
    expect(body.error.code).toBe("not_found");
    expect(body.error.request_id).toMatch(/^req_[0-9a-f]{8}$/);
  });

  it("passes the request through untouched when auth is enabled", async () => {
    const handler = vi.fn(() => new Response("signed in", { status: 200 }));
    const response = await guardAuthRoute(handler, () => enabledEnv)(request);
    expect(handler).toHaveBeenCalledWith(request);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("signed in");
  });

  it("answers 500 and logs variable names only when auth is enabled but misconfigured", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const handler = vi.fn(() => new Response("should not run"));
    const response = await guardAuthRoute(handler, () => {
      throw new EnvError("Auth is enabled but these variables are missing or invalid: AUTH_SECRET.", ["AUTH_SECRET"]);
    })(request);
    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error.code).toBe("internal_error");
    expect(JSON.stringify(body)).not.toContain("AUTH_SECRET");
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0]?.[0])).toBe('{"event":"auth.misconfigured","variables":["AUTH_SECRET"]}');
  });

  it("does not swallow an unexpected error", async () => {
    const guarded = guardAuthRoute(() => new Response("x"), () => {
      throw new TypeError("boom");
    });
    await expect(guarded(request)).rejects.toThrow("boom");
  });

  it("refuses a mutating request that does not come from the app (R25)", async () => {
    const handler = vi.fn(() => new Response("should not run"));
    const crossSite = new Request("https://app.example.com/api/v1/auth/signin", {
      method: "POST",
      headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    });
    const response = await guardAuthRoute(handler, () => enabledEnv)(crossSite);
    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("forbidden");
  });

  it("refuses a mutating request with no Origin at all", async () => {
    const handler = vi.fn(() => new Response("should not run"));
    const noHeaders = new Request("https://app.example.com/api/v1/auth/signin", { method: "POST" });
    const response = await guardAuthRoute(handler, () => enabledEnv)(noHeaders);
    expect(handler).not.toHaveBeenCalled();
    expect(response.status).toBe(403);
  });

  it("does not require an Origin on a read-only request", async () => {
    const handler = vi.fn(() => new Response("ok"));
    const get = new Request("https://app.example.com/api/v1/auth/session");
    const response = await guardAuthRoute(handler, () => enabledEnv)(get);
    expect(handler).toHaveBeenCalledWith(get);
    expect(response.status).toBe(200);
  });
});
