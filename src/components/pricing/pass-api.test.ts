import { describe, expect, it, vi } from "vitest";
import { createCheckoutStarter } from "./pass-api";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const keyOf = (send: ReturnType<typeof vi.fn>, call: number) => ((send.mock.calls[call] as [string, RequestInit])[1].headers as Record<string, string>)["Idempotency-Key"];

describe("createCheckoutStarter (POST /api/v1/passes)", () => {
  it("posts only the kind and returns the checkout address", async () => {
    const send = vi.fn(async () => reply(201, { pass: {}, checkout_url: "https://checkout.example.com/s/1" }));
    expect(await createCheckoutStarter(send)("founding_annual")).toEqual({ ok: true, url: "https://checkout.example.com/s/1" });
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/passes");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"kind":"founding_annual"}');
  });

  it("keeps one idempotency key across a lost reply, so a retry asks for the same checkout", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(201, { checkout_url: "https://c.example.com/1" }));
    const start = createCheckoutStarter(send);
    expect(await start("campaign")).toEqual({ ok: false, reason: "error" });
    expect((await start("campaign")).ok).toBe(true);
    expect(keyOf(send, 0)).toBe(keyOf(send, 1));
  });

  it("uses a new key for a new press after an answer, and a different key for the other pass", async () => {
    const send = vi.fn(async () => reply(409, { error: { code: "state_conflict", details: { reason: "seats_taken" } } }));
    const start = createCheckoutStarter(send);
    await start("campaign");
    await start("campaign");
    await start("founding_annual");
    expect(keyOf(send, 0)).not.toBe(keyOf(send, 1));
    expect(keyOf(send, 1)).not.toBe(keyOf(send, 2));
  });

  it("maps each refusal to a reason in words", async () => {
    const answer = (status: number, body: unknown) => createCheckoutStarter(vi.fn(async () => reply(status, body)))("campaign");
    expect(await answer(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "sign_in" });
    expect(await answer(409, { error: { code: "state_conflict", details: { reason: "seats_taken" } } })).toEqual({ ok: false, reason: "sold_out" });
    expect(await answer(409, { error: { code: "state_conflict", details: { reason: "pass_already_open" } } })).toEqual({ ok: false, reason: "already_open" });
    for (const [status, body] of [[500, { error: { code: "internal_error" } }], [429, { error: { code: "rate_limited" } }], [403, { error: { code: "forbidden" } }], [502, null]] as const) {
      expect(await answer(status, body)).toEqual({ ok: false, reason: "error" });
    }
  });

  it("a success with no usable address is an error, never a navigation", async () => {
    for (const body of [{}, { checkout_url: "" }, { checkout_url: 5 }, null]) {
      expect(await createCheckoutStarter(vi.fn(async () => reply(201, body)))("campaign")).toEqual({ ok: false, reason: "error" });
    }
  });
});
