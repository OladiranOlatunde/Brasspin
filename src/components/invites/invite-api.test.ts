import { describe, expect, it, vi } from "vitest";
import { createInviteActions } from "./invite-api";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const header = (send: ReturnType<typeof vi.fn>, call: number, name: string) => ((send.mock.calls[call] as [string, RequestInit])[1].headers as Record<string, string>)[name];

describe("accepting (POST /api/v1/invites/{token}/accept)", () => {
  it("posts to the token's path with an idempotency key and returns the deal's address", async () => {
    const send = vi.fn(async () => reply(201, { deal_id: "d1", created: true }));
    expect(await createInviteActions("tok_en-1", send).accept({})).toEqual({ ok: true, dealHref: "/creator/deals/d1" });
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/invites/tok_en-1/accept");
    expect(init.method).toBe("POST");
    expect(header(send, 0, "Idempotency-Key")).toBeTruthy();
  });

  it("sends the name and the 18+ answer only when given, in the server's field names", async () => {
    const send = vi.fn(async () => reply(200, { deal_id: "d1", created: false }));
    await createInviteActions("t", send).accept({ displayName: "Dana Lee", adultAttested: true });
    expect((send.mock.calls[0] as unknown as [string, RequestInit])[1].body).toBe('{"display_name":"Dana Lee","adult_attested":true}');
    await createInviteActions("t", send).accept({});
    expect((send.mock.calls[1] as unknown as [string, RequestInit])[1].body).toBe("{}");
  });

  it("keeps one key across a lost reply and uses a new one after an answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(500, { error: { code: "internal_error" } })).mockResolvedValue(reply(201, { deal_id: "d1" }));
    const actions = createInviteActions("t", send);
    expect(await actions.accept({})).toEqual({ ok: false, reason: "network" });
    expect(await actions.accept({})).toEqual({ ok: false, reason: "error" });
    await actions.accept({});
    expect(header(send, 0, "Idempotency-Key")).toBe(header(send, 1, "Idempotency-Key"));
    expect(header(send, 2, "Idempotency-Key")).not.toBe(header(send, 1, "Idempotency-Key"));
  });

  it("maps each refusal to a reason", async () => {
    const answer = (status: number, body: unknown) => createInviteActions("t", vi.fn(async () => reply(status, body))).accept({});
    expect(await answer(403, { error: { code: "forbidden" } })).toEqual({ ok: false, reason: "wrong_account" });
    expect(await answer(404, { error: { code: "not_found" } })).toEqual({ ok: false, reason: "closed" });
    expect(await answer(409, { error: { code: "state_conflict" } })).toEqual({ ok: false, reason: "unavailable" });
    expect(await answer(429, { error: { code: "rate_limited" } })).toEqual({ ok: false, reason: "error" });
    expect(await answer(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "error" });
  });

  it("a 422 that names the profile fields asks for exactly those; any other 422 is an error", async () => {
    const invalid = (fields: string[]) => ({ error: { code: "validation_failed", details: fields.map((field) => ({ field, rule: "required", message: "x" })) } });
    const answer = (body: unknown) => createInviteActions("t", vi.fn(async () => reply(422, body))).accept({});
    expect(await answer(invalid(["display_name", "adult_attested"]))).toEqual({ ok: false, reason: "needs_profile", fields: ["display_name", "adult_attested"] });
    expect(await answer(invalid(["adult_attested"]))).toEqual({ ok: false, reason: "needs_profile", fields: ["adult_attested"] });
    expect(await answer(invalid(["body"]))).toEqual({ ok: false, reason: "error" });
  });

  it("a success with no deal id is an error, never a claim of acceptance", async () => {
    expect(await createInviteActions("t", vi.fn(async () => reply(201, {}))).accept({})).toEqual({ ok: false, reason: "error" });
  });
});

describe("asking for a sign-in link (POST /api/v1/invites/{token}/signin-link)", () => {
  it("posts an empty body to the token's path, with no idempotency key", async () => {
    const send = vi.fn(async () => reply(202, { status: "accepted" }));
    expect(await createInviteActions("tok_en-1", send).requestSignInLink()).toEqual({ ok: true });
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/invites/tok_en-1/signin-link");
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(header(send, 0, "Idempotency-Key")).toBeUndefined();
  });

  it("only a 202 is a yes; a refusal or a failure is a retry, never a claim about the invitation", async () => {
    const answer = (status: number) => createInviteActions("t", vi.fn(async () => reply(status, { error: { code: "forbidden" } }))).requestSignInLink();
    expect(await answer(403)).toEqual({ ok: false, reason: "error" });
    expect(await answer(404)).toEqual({ ok: false, reason: "error" });
    expect(await answer(500)).toEqual({ ok: false, reason: "error" });
    expect(await createInviteActions("t", vi.fn().mockRejectedValue(new TypeError("x"))).requestSignInLink()).toEqual({ ok: false, reason: "network" });
  });
});

describe("declining (POST /api/v1/invites/{token}/decline)", () => {
  it("posts an empty body, with no session needed", async () => {
    const send = vi.fn(async () => reply(200, { status: "declined" }));
    expect(await createInviteActions("t", send).decline()).toEqual({ ok: true });
    expect((send.mock.calls[0] as unknown as [string, RequestInit])[0]).toBe("/api/v1/invites/t/decline");
  });

  it("maps closed and failures", async () => {
    expect(await createInviteActions("t", vi.fn(async () => reply(404, { error: { code: "not_found" } }))).decline()).toEqual({ ok: false, reason: "closed" });
    expect(await createInviteActions("t", vi.fn(async () => reply(500, null))).decline()).toEqual({ ok: false, reason: "error" });
    expect(await createInviteActions("t", vi.fn().mockRejectedValue(new TypeError("x"))).decline()).toEqual({ ok: false, reason: "network" });
  });
});

describe("signing in", () => {
  it("returns to this invitation after sign-in, with the token encoded", () => {
    expect(createInviteActions("a_b-c").signInHref).toBe("/sign-in?returnTo=%2Finvite%2Fa_b-c");
  });
});
