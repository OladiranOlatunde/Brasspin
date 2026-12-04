import { describe, expect, it } from "vitest";
import { AUTH_PATHS, requestSignInLink } from "./request-link";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("requestSignInLink", () => {
  it("fetches a CSRF token, then posts the email with the return-redirect header", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const result = await requestSignInLink("a@b.co", "/offers", async (url, init) => {
      calls.push({ url, init });
      return url === AUTH_PATHS.csrf
        ? json({ csrfToken: "tok" })
        : json({ url: "http://x.test/api/v1/auth/verify-request?provider=resend" });
    });
    expect(result).toBe("sent");
    expect(calls.map((c) => c.url)).toEqual([AUTH_PATHS.csrf, AUTH_PATHS.signIn]);
    const init = calls[1]?.init as RequestInit;
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-Auth-Return-Redirect"]).toBe("1");
    const body = init.body as URLSearchParams;
    expect(body.get("email")).toBe("a@b.co");
    expect(body.get("csrfToken")).toBe("tok");
    expect(body.get("callbackUrl")).toBe("/offers");
  });

  it("reports a network failure", async () => {
    expect(
      await requestSignInLink("a@b.co", "/offers", async () => {
        throw new TypeError("offline");
      }),
    ).toBe("network");
  });

  it("reports rate limiting and failed sends", async () => {
    const answer = (status: number, body: unknown) => async (url: string) =>
      url === AUTH_PATHS.csrf ? json({ csrfToken: "t" }) : json(body, status);
    expect(await requestSignInLink("a@b.co", "/offers", answer(429, {}))).toBe("rate");
    expect(await requestSignInLink("a@b.co", "/offers", answer(500, {}))).toBe("error");
    expect(
      await requestSignInLink("a@b.co", "/offers", answer(200, { url: "http://x.test/api/v1/auth/error?error=AccessDenied" })),
    ).toBe("error");
  });

  it("stops when sign-in is off (404) or the CSRF body is unusable", async () => {
    expect(await requestSignInLink("a@b.co", "/offers", async () => json({ error: { code: "not_found" } }, 404))).toBe("error");
    expect(await requestSignInLink("a@b.co", "/offers", async () => new Response("<html>", { status: 200 }))).toBe("error");
  });
});
