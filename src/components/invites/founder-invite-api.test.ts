import { describe, expect, it, vi } from "vitest";
import { createFounderActions } from "./founder-invite-api";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const OFFER = "11111111-1111-4111-8111-111111111111";
const INVITE = "22222222-2222-4222-8222-222222222222";
const ORIGIN = "https://app.example.com";
const view = (over: Record<string, unknown> = {}) => ({
  invite_id: INVITE,
  status: "pending",
  invitee_email: "dana@example.com",
  expires_at: "2026-12-14T09:00:00.000Z",
  send_count: 1,
  max_sends: 3,
  created_at: "2026-12-07T09:00:00.000Z",
  delivery_state: "pending",
  accepted_deal_id: null,
  ...over,
});
const call = (send: ReturnType<typeof vi.fn>, n: number) => send.mock.calls[n] as unknown as [string, RequestInit];
const key = (send: ReturnType<typeof vi.fn>, n: number) => (call(send, n)[1].headers as Record<string, string>)["Idempotency-Key"];

describe("creating (POST /api/v1/offers/{id}/invites)", () => {
  it("posts the email and note with an idempotency key, and returns the invite with its private link", async () => {
    const send = vi.fn(async () => reply(201, view({ private_link_path: "/invite/tok123" })));
    const result = await createFounderActions(OFFER, ORIGIN, send).create({ email: "Dana@Example.com", note: null });
    expect(result).toMatchObject({ ok: true, invite: { inviteId: INVITE, delivery: "pending", link: "https://app.example.com/invite/tok123" } });
    expect(call(send, 0)[0]).toBe(`/api/v1/offers/${OFFER}/invites`);
    expect(call(send, 0)[1].body).toBe('{"email":"Dana@Example.com","note":null}');
    expect(key(send, 0)).toBeTruthy();
  });

  it("sends the promo code only when given", async () => {
    const send = vi.fn(async () => reply(201, view()));
    await createFounderActions(OFFER, ORIGIN, send).create({ email: "a@example.com", note: "hi", promoCode: "DANA10" });
    expect(call(send, 0)[1].body).toBe('{"email":"a@example.com","note":"hi","promo_code":"DANA10"}');
  });

  it("keeps one key across a lost reply and uses a new one after an answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(500, null)).mockResolvedValue(reply(201, view()));
    const actions = createFounderActions(OFFER, ORIGIN, send);
    const input = { email: "a@example.com", note: null };
    expect(await actions.create(input)).toEqual({ ok: false, reason: "network" });
    expect(await actions.create(input)).toEqual({ ok: false, reason: "error" });
    await actions.create(input);
    expect(key(send, 0)).toBe(key(send, 1));
    expect(key(send, 2)).not.toBe(key(send, 1));
  });

  it("maps each refusal to a reason", async () => {
    const answer = (status: number, body: unknown) => createFounderActions(OFFER, ORIGIN, vi.fn(async () => reply(status, body))).create({ email: "a@example.com", note: null });
    expect(await answer(402, { error: { code: "payment_required" } })).toEqual({ ok: false, reason: "no_capacity" });
    expect(await answer(409, { error: { code: "state_conflict" }, allowed: ["resend", "revoke"] })).toEqual({ ok: false, reason: "duplicate" });
    expect(await answer(409, { error: { code: "state_conflict" }, allowed: [] })).toEqual({ ok: false, reason: "not_live" });
    expect(await answer(409, { error: { code: "state_conflict" }, allowed: ["revoke"] })).toEqual({ ok: false, reason: "error" });
    expect(await answer(429, { error: { code: "rate_limited" } })).toEqual({ ok: false, reason: "error" });
    expect(await answer(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "error" });
    const invalid = (field: string, rule: string, message = "x") => ({ error: { code: "validation_error", details: [{ field, rule, message }] } });
    expect(await answer(422, invalid("email", "cannot_receive"))).toEqual({ ok: false, reason: "invalid_email" });
    expect(await answer(422, invalid("promo_code", "required"))).toEqual({ ok: false, reason: "needs_promo" });
    expect(await answer(422, invalid("promo_code", "taken", "That promo code is already used on another of your deals."))).toEqual({
      ok: false,
      reason: "invalid_promo",
      message: "That promo code is already used on another of your deals.",
    });
    expect(await answer(422, invalid("body", "x"))).toEqual({ ok: false, reason: "error" });
  });

  it("a success with a malformed invite is an error, never a claim of an invite", async () => {
    expect(await createFounderActions(OFFER, ORIGIN, vi.fn(async () => reply(201, {}))).create({ email: "a@example.com", note: null })).toEqual({ ok: false, reason: "error" });
  });
});

describe("resending and revoking", () => {
  it("resend posts an empty body to the invite's path and returns the new link once", async () => {
    const send = vi.fn(async () => reply(200, view({ send_count: 2, private_link_path: "/invite/tok456" })));
    const result = await createFounderActions(OFFER, ORIGIN, send).resend(INVITE);
    expect(result).toMatchObject({ ok: true, invite: { sendCount: 2, link: "https://app.example.com/invite/tok456" } });
    expect(call(send, 0)[0]).toBe(`/api/v1/offers/${OFFER}/invites/${INVITE}/resend`);
    expect(call(send, 0)[1].body).toBe("{}");
    expect(key(send, 0)).toBeTruthy();
  });

  it("revoke returns the cancelled invite with no link", async () => {
    const send = vi.fn(async () => reply(200, view({ status: "revoked" })));
    const result = await createFounderActions(OFFER, ORIGIN, send).revoke(INVITE);
    expect(result).toMatchObject({ ok: true, invite: { status: "revoked", link: null } });
    expect(call(send, 0)[0]).toBe(`/api/v1/offers/${OFFER}/invites/${INVITE}/revoke`);
  });

  it("any refusal, lost reply or malformed answer is not-ok, and a lost reply keeps its key for the retry", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("x")).mockResolvedValueOnce(reply(409, { error: { code: "state_conflict" } })).mockResolvedValueOnce(reply(200, {}));
    const actions = createFounderActions(OFFER, ORIGIN, send);
    expect(await actions.resend(INVITE)).toEqual({ ok: false });
    expect(await actions.resend(INVITE)).toEqual({ ok: false });
    expect(await actions.resend(INVITE)).toEqual({ ok: false });
    expect(key(send, 0)).toBe(key(send, 1));
    expect(key(send, 2)).not.toBe(key(send, 1));
  });

  it("never puts the link anywhere but the returned invite: no storage, no request URL", async () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { setItem });
    vi.stubGlobal("sessionStorage", { setItem });
    const send = vi.fn(async () => reply(200, view({ private_link_path: "/invite/secret" })));
    await createFounderActions(OFFER, ORIGIN, send).resend(INVITE);
    expect(setItem).not.toHaveBeenCalled();
    expect(call(send, 0)[0]).not.toContain("secret");
    vi.unstubAllGlobals();
  });
});
