import { describe, expect, it } from "vitest";
import { requestEmailSignIn, SignInLinkError } from "@/auth/email-signin";

const ORIGIN = "https://app.example.com";
const CSRF = "c".repeat(24);

function fakeAuth(options: { csrfStatus?: number; postStatus?: number; postUrl?: string } = {}) {
  const calls: Request[] = [];
  return {
    calls,
    handlers: {
      GET: async (request: Request) => {
        calls.push(request);
        return new Response(JSON.stringify({ csrfToken: CSRF }), {
          status: options.csrfStatus ?? 200,
          headers: { "set-cookie": `authjs.csrf-token=${CSRF}%7Chash; Path=/; HttpOnly; SameSite=Lax` },
        });
      },
      POST: async (request: Request) => {
        calls.push(request);
        return new Response(JSON.stringify({ url: options.postUrl ?? `${ORIGIN}/api/v1/auth/verify-request?provider=resend&type=email` }), {
          status: options.postStatus ?? 200,
        });
      },
    },
  };
}

const input = { appOrigin: ORIGIN, email: "bea@example.com", callbackUrl: "bp_ret_x.y" };

describe("requestEmailSignIn", () => {
  it("reads a CSRF token, then posts the address and callback to the email provider on the app origin, with the CSRF cookie", async () => {
    const { calls, handlers } = fakeAuth();
    await requestEmailSignIn(handlers, input);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe(`${ORIGIN}/api/v1/auth/csrf`);
    const post = calls[1] as Request;
    expect(post.url).toBe(`${ORIGIN}/api/v1/auth/signin/resend`);
    expect(post.method).toBe("POST");
    expect(post.headers.get("origin")).toBe(ORIGIN);
    expect(post.headers.get("cookie")).toBe(`authjs.csrf-token=${CSRF}%7Chash`);
    const form = new URLSearchParams(await post.text());
    expect(Object.fromEntries(form)).toEqual({ email: "bea@example.com", csrfToken: CSRF, callbackUrl: "bp_ret_x.y" });
  });

  it("takes no host from anything but the configured origin", async () => {
    const { calls, handlers } = fakeAuth();
    await requestEmailSignIn(handlers, input);
    for (const request of calls) {
      expect(new URL(request.url).origin).toBe(ORIGIN);
      expect(request.headers.get("x-forwarded-host")).toBeNull();
    }
  });

  it.each([
    ["the CSRF token cannot be read", { csrfStatus: 500 }, "csrf_unavailable"],
    ["Auth.js refuses the request (for example the address limit)", { postStatus: 429 }, "status_429"],
    ["Auth.js redirects to its error page", { postUrl: `${ORIGIN}/api/v1/auth/error?error=EmailSignin` }, "provider_refused"],
  ])("throws a coded error when %s, without the address in the message", async (_name, options, code) => {
    const { handlers } = fakeAuth(options);
    const error = await requestEmailSignIn(handlers, input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SignInLinkError);
    expect((error as SignInLinkError).code).toBe(code);
    expect((error as SignInLinkError).message).not.toContain("bea@example.com");
  });
});
