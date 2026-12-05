import type { Adapter } from "next-auth/adapters";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_BASE_PATH,
  SESSION_COOKIE_NAME_HOST,
  buildAuthConfig,
  isAccountAllowedToSignIn,
} from "@/auth/config";
import { MAGIC_LINK_TTL_MINUTES, SESSION_MAX_AGE_DAYS } from "@/config/constants";
import { signReturnTo } from "@/server/auth/return-to";

const adapter = { name: "fake-adapter" } as unknown as Adapter;

const env = (appOrigin: string) => ({
  enabled: true as const,
  secret: "s".repeat(40),
  resendKey: "re_test_key",
  emailFrom: "Login <login@mail.example.com>",
  databaseUrl: "postgres://user:pw@db.example.com/app",
  appOrigin,
});

type ProviderShape = {
  id: string;
  type: string;
  options?: { apiKey?: string; from?: string; maxAge?: number };
};

const provider = (config: ReturnType<typeof buildAuthConfig>) => {
  const [first, ...rest] = config.providers;
  expect(rest).toHaveLength(0);
  return first as unknown as ProviderShape;
};

describe("buildAuthConfig", () => {
  const config = buildAuthConfig(env("https://app.example.com"), adapter);

  it("uses the adapter it is given, a signing secret and the /api/v1 base path", () => {
    expect(config.adapter).toBe(adapter);
    expect(config.secret).toBe("s".repeat(40));
    expect(config.basePath).toBe("/api/v1/auth");
    expect(AUTH_BASE_PATH).toBe("/api/v1/auth");
  });

  it("stores sessions in the database for 30 days, rolling (PRD 10.10, F-01)", () => {
    expect(config.session?.strategy).toBe("database");
    expect(SESSION_MAX_AGE_DAYS).toBe(30);
    expect(config.session?.maxAge).toBe(30 * 24 * 60 * 60);
    expect(config.session?.updateAge).toBeGreaterThan(0);
    expect(config.session?.updateAge).toBeLessThan(config.session?.maxAge ?? 0);
  });

  it("offers exactly one sign-in method: an email magic link sent by Resend", () => {
    const resend = provider(config);
    expect(resend.id).toBe("resend");
    expect(resend.type).toBe("email");
    expect(resend.options?.apiKey).toBe("re_test_key");
    expect(resend.options?.from).toBe("Login <login@mail.example.com>");
  });

  it("makes a magic link valid for 15 minutes, not the 24 hours Auth.js defaults to (C-24)", () => {
    expect(MAGIC_LINK_TTL_MINUTES).toBe(15);
    expect(provider(config).options?.maxAge).toBe(15 * 60);
  });

  it("uses a __Host- session cookie over https, HttpOnly, Lax, Secure, Path=/ with no Domain", () => {
    expect(config.useSecureCookies).toBe(true);
    const cookie = config.cookies?.sessionToken;
    expect(cookie?.name).toBe(SESSION_COOKIE_NAME_HOST);
    expect(cookie?.name?.startsWith("__Host-")).toBe(true);
    expect(cookie?.options).toEqual({ httpOnly: true, sameSite: "lax", path: "/", secure: true });
    expect(cookie?.options).not.toHaveProperty("domain");
  });

  it("keeps the Auth.js default cookie names over plain http, for local development", () => {
    const local = buildAuthConfig(env("http://localhost:3000"), adapter);
    expect(local.useSecureCookies).toBe(false);
    expect(local.cookies).toBeUndefined();
  });

  it("copies the user id onto the session", async () => {
    const session = { user: { name: "A" }, expires: "2099-01-01T00:00:00.000Z" };
    const callback = config.callbacks?.session as unknown as (args: {
      session: typeof session & { user: { id?: string } };
      user: { id: string };
    }) => Promise<{ user: { id?: string } }> | { user: { id?: string } };
    const result = await callback({ session, user: { id: "11111111-1111-1111-1111-111111111111" } });
    expect(result.user.id).toBe("11111111-1111-1111-1111-111111111111");
  });

  it("refuses sign-in for a suspended or deleted account, and allows an active or new one", () => {
    expect(isAccountAllowedToSignIn({ status: "active", deletedAt: null })).toBe(true);
    expect(isAccountAllowedToSignIn({})).toBe(true);
    expect(isAccountAllowedToSignIn({ status: "suspended", deletedAt: null })).toBe(false);
    expect(isAccountAllowedToSignIn({ status: "active", deletedAt: new Date() })).toBe(false);
    expect(isAccountAllowedToSignIn({ status: "suspended", deletedAt: new Date() })).toBe(false);
    const signIn = config.callbacks?.signIn as unknown as (args: { user: object }) => boolean;
    expect(signIn({ user: { status: "suspended" } })).toBe(false);
    expect(signIn({ user: { status: "active", deletedAt: null } })).toBe(true);
  });

  it("does not add Google or any other provider (the task is the magic link only)", () => {
    expect(config.providers).toHaveLength(1);
  });
});

describe("redirect callback (R24, ADR-025)", () => {
  const BASE = "https://app.example.com";
  const SECRET = "r".repeat(40);
  const config = buildAuthConfig(env(BASE), adapter);
  const redirect = config.callbacks?.redirect as unknown as (args: { url: string; baseUrl: string }) => string;
  const saved = process.env.RETURN_TO_SECRET;

  beforeEach(() => {
    process.env.RETURN_TO_SECRET = SECRET;
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.RETURN_TO_SECRET;
    else process.env.RETURN_TO_SECRET = saved;
  });

  it("keeps Auth.js's own behaviour for a relative path", () => {
    expect(redirect({ url: "/offers", baseUrl: BASE })).toBe(`${BASE}/offers`);
  });

  it("keeps Auth.js's own behaviour for a same-origin absolute URL", () => {
    expect(redirect({ url: `${BASE}/founder/offers/new`, baseUrl: BASE })).toBe(`${BASE}/founder/offers/new`);
  });

  it("refuses another origin", () => {
    expect(redirect({ url: "https://evil.example/offers", baseUrl: BASE })).toBe(BASE);
  });

  it("uses the path from a valid signed token", () => {
    const token = signReturnTo("/offers/northwind-notes-launch-video/apply", {
      secret: SECRET,
      now: () => new Date(),
    });
    expect(redirect({ url: token, baseUrl: BASE })).toBe(`${BASE}/offers/northwind-notes-launch-video/apply`);
  });

  it("uses the path from a signed token that Auth.js has already resolved", () => {
    const token = signReturnTo("/creator/deals?tab=active", { secret: SECRET, now: () => new Date() });
    expect(redirect({ url: `${BASE}/${token}`, baseUrl: BASE })).toBe(`${BASE}/creator/deals?tab=active`);
  });

  it("falls back to the landing page for an expired token", () => {
    const token = signReturnTo("/offers", {
      secret: SECRET,
      now: () => new Date(Date.now() - 2 * 60 * 60 * 1000),
    });
    expect(redirect({ url: token, baseUrl: BASE })).toBe(BASE);
  });

  it("falls back to the landing page for a tampered token", () => {
    const token = signReturnTo("/offers", { secret: SECRET, now: () => new Date() });
    expect(redirect({ url: `${token}x`, baseUrl: BASE })).toBe(BASE);
  });

  it("falls back to the landing page and logs the variable name when the secret is missing", () => {
    delete process.env.RETURN_TO_SECRET;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const token = signReturnTo("/offers", { secret: SECRET, now: () => new Date() });
    expect(redirect({ url: token, baseUrl: BASE })).toBe(BASE);
    expect(String(log.mock.calls[0]?.[0])).toContain("auth.return_to_misconfigured");
    expect(String(log.mock.calls[0]?.[0])).toContain("RETURN_TO_SECRET");
    log.mockRestore();
  });
});
