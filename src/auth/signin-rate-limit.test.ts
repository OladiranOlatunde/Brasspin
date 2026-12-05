import { describe, expect, it } from "vitest";
import { enforceSignInLimit, isSignInPost } from "@/auth/signin-rate-limit";
import type { RateLimitStore } from "@/server/rate-limit/store";

const SECRET = "s".repeat(32);
const NOW = new Date("2026-12-04T10:30:00.000Z");
const URL_SIGNIN = "https://app.example.com/api/v1/auth/signin/resend";

function fakeStore() {
  const counts = new Map<string, number>();
  const keys: string[] = [];
  const store: RateLimitStore = {
    async increment(key, windowStart) {
      keys.push(key);
      const id = `${key}|${windowStart.toISOString()}`;
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      return { count, created: count === 1 };
    },
    async purgeBefore() {
      return undefined;
    },
  };
  return { store, keys };
}

function signInRequest(email: string, ip = "203.0.113.7"): Request {
  return new Request(URL_SIGNIN, {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: new URLSearchParams({ email, csrfToken: "token" }),
  });
}

const deps = (store: RateLimitStore) => ({ store, secret: SECRET, now: () => NOW });

describe("isSignInPost", () => {
  it("matches only the POST that sends a magic link", () => {
    expect(isSignInPost(signInRequest("a@b.co"))).toBe(true);
    expect(isSignInPost(new Request(URL_SIGNIN, { method: "GET" }))).toBe(false);
    expect(isSignInPost(new Request("https://app.example.com/api/v1/auth/signout", { method: "POST" }))).toBe(false);
  });
});

describe("enforceSignInLimit", () => {
  it("lets a request through when under both limits", async () => {
    const { store } = fakeStore();
    await expect(enforceSignInLimit(signInRequest("a@b.co"), deps(store))).resolves.toBeNull();
  });

  it("blocks the sixth request for one email in the hour with 429 and Retry-After", async () => {
    const { store } = fakeStore();
    // A different address each time isolates the email limit from the IP limit.
    for (let i = 0; i < 5; i += 1) {
      await expect(
        enforceSignInLimit(signInRequest("victim@example.com", `198.51.100.${i + 1}`), deps(store)),
      ).resolves.toBeNull();
    }
    const response = await enforceSignInLimit(signInRequest("victim@example.com", "198.51.100.99"), deps(store));
    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toBe("1800");
    const body = await response?.json();
    expect(body.error.code).toBe("rate_limited");
    expect(body.error.message).toMatch(/try again later/i);
    expect(body.error.request_id).toMatch(/^req_[0-9a-f]{8}$/);
  });

  it("blocks the twenty-first request from one address in the hour", async () => {
    const { store } = fakeStore();
    for (let i = 0; i < 20; i += 1) {
      await expect(
        enforceSignInLimit(signInRequest(`person${i}@example.com`, "203.0.113.7"), deps(store)),
      ).resolves.toBeNull();
    }
    const response = await enforceSignInLimit(signInRequest("person99@example.com", "203.0.113.7"), deps(store));
    expect(response?.status).toBe(429);
  });

  it("treats addresses that differ only in case or padding as one email", async () => {
    const { store } = fakeStore();
    const forms = ["Victim@Example.com", " victim@example.com", "VICTIM@EXAMPLE.COM", "victim@example.com", "Victim@example.com "];
    for (const [index, email] of forms.entries()) {
      await expect(enforceSignInLimit(signInRequest(email, `198.51.100.${index + 1}`), deps(store))).resolves.toBeNull();
    }
    const response = await enforceSignInLimit(signInRequest("victim@example.com", "198.51.100.99"), deps(store));
    expect(response?.status).toBe(429);
  });

  it("does not spend the email allowance on a request refused by address", async () => {
    const { store } = fakeStore();
    for (let i = 0; i < 20; i += 1) {
      await enforceSignInLimit(signInRequest(`person${i}@example.com`, "203.0.113.7"), deps(store));
    }
    expect((await enforceSignInLimit(signInRequest("person20@example.com", "203.0.113.7"), deps(store)))?.status).toBe(429);
    // The same email from another address is unaffected: its counter was never incremented.
    await expect(enforceSignInLimit(signInRequest("person20@example.com", "203.0.113.8"), deps(store))).resolves.toBeNull();
  });

  it("still limits by address when the body has no email", async () => {
    const { store, keys } = fakeStore();
    const request = () =>
      new Request(URL_SIGNIN, {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.7" },
        body: new URLSearchParams({ csrfToken: "token" }),
      });
    for (let i = 0; i < 20; i += 1) await enforceSignInLimit(request(), deps(store));
    expect((await enforceSignInLimit(request(), deps(store)))?.status).toBe(429);
    // Twenty allowed attempts and the blocked one: the blocked request is counted too, so a
    // retry inside the window stays blocked.
    expect(keys).toHaveLength(21);
  });

  it("ignores a forwarded address that is not an IP", async () => {
    const { store, keys } = fakeStore();
    for (let i = 0; i < 5; i += 1) {
      await expect(
        enforceSignInLimit(signInRequest("victim@example.com", "not-an-ip"), deps(store)),
      ).resolves.toBeNull();
    }
    // Five email hits and no IP key at all.
    expect(keys).toHaveLength(5);
    expect((await enforceSignInLimit(signInRequest("victim@example.com", "not-an-ip"), deps(store)))?.status).toBe(429);
  });

  it("leaves the request body readable for Auth.js", async () => {
    const { store } = fakeStore();
    const request = signInRequest("a@b.co");
    await enforceSignInLimit(request, deps(store));
    const form = await request.formData();
    expect(form.get("email")).toBe("a@b.co");
  });

  it("does nothing for a request that is not a sign-in POST", async () => {
    const { store, keys } = fakeStore();
    const signOut = new Request("https://app.example.com/api/v1/auth/signout", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    await expect(enforceSignInLimit(signOut, deps(store))).resolves.toBeNull();
    expect(keys).toHaveLength(0);
  });

  it("propagates a store failure instead of letting the request through", async () => {
    const store: RateLimitStore = {
      increment: async () => {
        throw new Error("database down");
      },
      purgeBefore: async () => undefined,
    };
    await expect(enforceSignInLimit(signInRequest("a@b.co"), deps(store))).rejects.toThrow("database down");
  });
});
