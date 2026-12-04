import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// What is replaced, and why:
// - `server-only` throws outside a server bundle.
// - `next-auth` (beta) imports `next/server` without an extension, which Node's ESM loader
//   rejects while Next's bundler resolves it. These tests are about our wiring, not Auth.js.
// - The database client and adapter, so the tests can prove they are never reached.
const mocks = vi.hoisted(() => ({
  nextAuth: vi.fn(),
  innerGet: vi.fn(),
  innerPost: vi.fn(),
  auth: vi.fn(),
  signOut: vi.fn(),
  getDatabase: vi.fn(),
  drizzleAdapter: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next-auth", () => ({ default: mocks.nextAuth }));
vi.mock("@/db/client", () => ({ getDatabase: mocks.getDatabase }));
vi.mock("@auth/drizzle-adapter", () => ({ DrizzleAdapter: mocks.drizzleAdapter }));

const AUTH_VARIABLES = [
  "AUTH_ENABLED",
  "AUTH_SECRET",
  "AUTH_RESEND_KEY",
  "AUTH_EMAIL_FROM",
  "DATABASE_URL",
  "APP_ORIGIN",
];
const saved: Record<string, string | undefined> = {};

const route = (path: string, init?: RequestInit) => new Request(`https://app.example.com${path}`, init) as never;
// R25: a mutating request must come from the app. These tests exercise the wiring beyond that.
const fromApp = { origin: "https://app.example.com", "sec-fetch-site": "same-origin" };

beforeEach(() => {
  for (const name of AUTH_VARIABLES) {
    saved[name] = process.env[name];
    delete process.env[name];
  }
  vi.resetModules();
  vi.clearAllMocks();
  mocks.innerGet.mockResolvedValue(new Response("inner get"));
  mocks.innerPost.mockResolvedValue(new Response("inner post"));
  mocks.drizzleAdapter.mockReturnValue({ name: "adapter" });
  mocks.nextAuth.mockImplementation(() => ({
    handlers: { GET: mocks.innerGet, POST: mocks.innerPost },
    auth: mocks.auth,
    signOut: mocks.signOut,
  }));
});

afterEach(() => {
  for (const name of AUTH_VARIABLES) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});

describe("@/auth with no environment, as during `next build`", () => {
  it("imports without reading settings, building a config or opening a database connection", async () => {
    await import("@/auth");
    expect(mocks.nextAuth).toHaveBeenCalledOnce();
    expect(typeof mocks.nextAuth.mock.calls[0]?.[0]).toBe("function");
    expect(mocks.getDatabase).not.toHaveBeenCalled();
    expect(mocks.drizzleAdapter).not.toHaveBeenCalled();
  });

  it("answers 404 to every Auth.js request, never reaching Auth.js, Resend or the database", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { handlers } = await import("@/auth");
    const get = await handlers.GET(route("/api/v1/auth/session"));
    const post = await handlers.POST(route("/api/v1/auth/signin/resend", { method: "POST", headers: fromApp }));
    expect(get.status).toBe(404);
    expect(post.status).toBe(404);
    expect((await get.json()).error.code).toBe("not_found");
    expect(mocks.innerGet).not.toHaveBeenCalled();
    expect(mocks.innerPost).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.getDatabase).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("reports no session without asking Auth.js", async () => {
    const { getSession } = await import("@/auth");
    await expect(getSession()).resolves.toBeNull();
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("stays off when AUTH_ENABLED is false even if other values are present", async () => {
    process.env.AUTH_ENABLED = "false";
    process.env.AUTH_SECRET = "x";
    const { handlers, getSession } = await import("@/auth");
    expect((await handlers.GET(route("/api/v1/auth/session"))).status).toBe(404);
    await expect(getSession()).resolves.toBeNull();
    expect(mocks.innerGet).not.toHaveBeenCalled();
  });
});

describe("@/auth when enabled", () => {
  const enable = () => {
    process.env.AUTH_ENABLED = "true";
    process.env.AUTH_SECRET = "s".repeat(40);
    process.env.AUTH_RESEND_KEY = "re_test_key";
    process.env.AUTH_EMAIL_FROM = "Login <login@mail.example.com>";
    process.env.DATABASE_URL = "postgres://user:pw@db.example.com/app";
    process.env.APP_ORIGIN = "https://app.example.com";
  };

  it("hands requests to Auth.js", async () => {
    enable();
    const { handlers } = await import("@/auth");
    const get = await handlers.GET(route("/api/v1/auth/session"));
    const post = await handlers.POST(route("/api/v1/auth/signin/resend", { method: "POST", headers: fromApp }));
    expect(await get.text()).toBe("inner get");
    expect(await post.text()).toBe("inner post");
  });

  it("builds the Auth.js config from the environment, with the four auth tables and the database", async () => {
    enable();
    await import("@/auth");
    const configFactory = mocks.nextAuth.mock.calls[0]?.[0] as () => Record<string, unknown>;
    const config = configFactory();
    expect(mocks.getDatabase).toHaveBeenCalledWith("postgres://user:pw@db.example.com/app");
    const tables = mocks.drizzleAdapter.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(Object.keys(tables).sort()).toEqual(
      ["accountsTable", "sessionsTable", "usersTable", "verificationTokensTable"].sort(),
    );
    expect(config.adapter).toEqual({ name: "adapter" });
    expect(config.basePath).toBe("/api/v1/auth");
  });

  it("returns 500 naming no values when enabled but incomplete", async () => {
    process.env.AUTH_ENABLED = "true";
    process.env.AUTH_SECRET = "short-secret-value";
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { handlers } = await import("@/auth");
    const response = await handlers.GET(route("/api/v1/auth/session"));
    expect(response.status).toBe(500);
    expect(mocks.innerGet).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("short-secret-value");
    log.mockRestore();
  });

  it("asks Auth.js for the session", async () => {
    enable();
    mocks.auth.mockResolvedValue({ user: { id: "u1" } });
    const { getSession } = await import("@/auth");
    await expect(getSession()).resolves.toEqual({ user: { id: "u1" } });
  });
});
