import { describe, expect, it, vi } from "vitest";
import { apiCall, errorAllowedOf, errorCodeOf, errorDetailsOf, errorFieldsOf, errorReasonOf } from "./api-call";

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("apiCall", () => {
  it("sends JSON with the idempotency key, same-origin cookies and no caching", async () => {
    const send = reply(201, { ok: true });
    const result = await apiCall("/api/v1/x", { method: "POST", body: { kind: "campaign" }, idempotencyKey: "k-1" }, send);
    expect(result).toEqual({ status: 201, body: { ok: true } });
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/x");
    expect(init.credentials).toBe("same-origin");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ "Content-Type": "application/json", "Idempotency-Key": "k-1" });
    expect(init.body).toBe('{"kind":"campaign"}');
  });

  it("sends no body header on a GET, and reads a non-JSON reply as an empty body", async () => {
    const send = vi.fn(async () => new Response("<html>", { status: 502 }));
    expect(await apiCall("/api/v1/x", { method: "GET" }, send)).toEqual({ status: 502, body: null });
    expect((send.mock.calls[0] as unknown as [string, RequestInit])[1].headers).not.toHaveProperty("Content-Type");
  });

  it("answers 'network' when the request itself fails", async () => {
    expect(await apiCall("/x", { method: "GET" }, vi.fn(async () => { throw new TypeError("offline"); }))).toBe("network");
  });

  it("retains Retry-After for rate limited responses", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ error: { code: "rate_limited" } }), { status: 429, headers: { "Retry-After": "30" } }));
    expect(await apiCall("/api/v1/x", { method: "POST", body: {}, idempotencyKey: "key" }, send)).toEqual({
      status: 429,
      body: { error: { code: "rate_limited" } },
      retryAfter: "30",
    });
  });
});

describe("error envelope readers", () => {
  const body = { error: { code: "state_conflict", details: { reason: "seats_taken" } } };
  const invalid = { error: { code: "validation_error", details: [{ field: "display_name" }, { field: "adult_attested" }, { nope: 1 }] } };
  const fieldErrors = { error: { code: "validation_error", details: [{ field: "reference", rule: "min", message: "Enter a reference." }, { field: "amount_cents", message: "Enter a positive amount." }] } };

  it("reads the code, the reason and the field names, and tolerates anything else", () => {
    expect(errorCodeOf(body)).toBe("state_conflict");
    expect(errorReasonOf(body)).toBe("seats_taken");
    expect(errorFieldsOf(invalid)).toEqual(["display_name", "adult_attested"]);
    for (const junk of [null, undefined, "x", 3, {}, { error: null }]) {
      expect(errorCodeOf(junk)).toBeNull();
      expect(errorReasonOf(junk)).toBeNull();
      expect(errorFieldsOf(junk)).toEqual([]);
      expect(errorDetailsOf(junk)).toEqual([]);
      expect(errorAllowedOf(junk)).toEqual([]);
    }
    expect(errorDetailsOf(invalid)).toEqual([]);
    expect(errorDetailsOf(fieldErrors)).toEqual([
      { field: "reference", rule: "min", message: "Enter a reference." },
      { field: "amount_cents", message: "Enter a positive amount." },
    ]);
    expect(errorAllowedOf({ allowed: ["acknowledge", 1, "dispute"] })).toEqual(["acknowledge", "dispute"]);
    expect(errorAllowedOf({ allowed: [] })).toEqual([]);
  });
});
