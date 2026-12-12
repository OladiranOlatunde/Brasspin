import { describe, expect, it, vi } from "vitest";
import { createHandshakeClient } from "./handshake-client";

const version = {
  version: 1,
  issued_at: "2026-12-02T09:00:00.000Z",
  terms_hash: "terms-hash",
  inputs_hash: "inputs-hash",
  lines: [{ code: "BASE", label: "Base", cents: 75000 }],
  base_cents: 75000,
  bonus_cents: 0,
  total_cents: 75000,
  excluded_would_add_cents: 0,
  revision_reason: null,
};
const read = { deal_id: "d1", status: "statement_issued", currency: "USD", versions: [version] };
const reply = (status: number, body: unknown, headers?: HeadersInit) => new Response(JSON.stringify(body), { status, headers });
const call = (send: ReturnType<typeof vi.fn>, n: number) => send.mock.calls[n] as unknown as [string, RequestInit];
const key = (send: ReturnType<typeof vi.fn>, n: number) => (call(send, n)[1].headers as Record<string, string>)["Idempotency-Key"];

describe("GET statement contract", () => {
  it("accepts the real response, including versions: [] before issue", async () => {
    const send = vi.fn(async () => reply(200, { deal_id: "d1", status: "measuring", currency: "USD", versions: [] }));
    const result = await createHandshakeClient("d1", send).load();
    expect(result).toMatchObject({ ok: true, data: { status: "measuring", versions: [] } });
    expect(call(send, 0)[0]).toBe("/api/v1/deals/d1/statement");
  });

  it("maps the identical 404 response to the same generic permission state", async () => {
    const load = (status: number, body: unknown, headers?: HeadersInit) => createHandshakeClient("d", vi.fn(async () => reply(status, body, headers))).load();
    expect(await load(404, { error: { code: "not_found", message: "Deal not found." } })).toEqual({ ok: false, reason: "permission" });
    expect(await load(404, { error: { code: "not_found", message: "Deal not found." } })).toEqual({ ok: false, reason: "permission" });
    expect(await load(429, { error: { code: "rate_limited" } }, { "Retry-After": "30" })).toEqual({ ok: false, reason: "rate_limited", retryAfter: "30" });
    expect(await load(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "expired" });
    expect(await load(500, null)).toEqual({ ok: false, reason: "error" });
  });

  it("rejects malformed responses instead of drawing amounts", async () => {
    for (const body of [{}, { ...read, currency: "EUR" }, { ...read, versions: [{ ...version, total_cents: "1" }] }]) {
      expect(await createHandshakeClient("d", vi.fn(async () => reply(200, body))).load()).toEqual({ ok: false, reason: "error" });
    }
    expect(await createHandshakeClient("d", vi.fn().mockRejectedValue(new TypeError("offline"))).load()).toEqual({ ok: false, reason: "network" });
  });
});

describe("documented mutation routes", () => {
  it("uses the mark-paid endpoint and bodyless acknowledgement endpoint", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce(reply(200, read))
      .mockResolvedValueOnce(reply(201, { deal_id: "d1", status: "paid_marked", confirmation_id: "c1", settlement_version: 1, method: "Wise", amount_cents: 60000, statement_total_cents: 75000, marked_at: "2026-12-05T10:00:00.000Z" }))
      .mockResolvedValueOnce(reply(200, { deal_id: "d1", status: "completed" }));
    const client = createHandshakeClient("d1", send);
    await client.load();
    const marked = await client.markPaid({ amount_cents: 60000, method: "Wise", reference: "TRF-1" });
    expect(marked).toMatchObject({ ok: true, data: { status: "paid_marked", payment: { amount_cents: 60000, statement_total_cents: 75000, method: "Wise", marked_at: "2026-12-05T10:00:00.000Z" } } });
    const acknowledged = await client.acknowledge();
    expect(acknowledged).toMatchObject({ ok: true, data: { status: "completed" } });
    expect(call(send, 1)[0]).toBe("/api/v1/deals/d1/statement/mark-paid");
    expect(call(send, 1)[1].body).toBe('{"amount_cents":60000,"method":"Wise","reference":"TRF-1"}');
    expect(call(send, 2)[0]).toBe("/api/v1/deals/d1/acknowledge");
    expect(call(send, 2)[1].body).toBeUndefined();
    expect(key(send, 1)).toBeTruthy();
    expect(key(send, 2)).toBeTruthy();
  });

  it("sends only the documented dispute fields", async () => {
    const send = vi.fn().mockResolvedValueOnce(reply(200, read)).mockResolvedValueOnce(reply(200, { deal_id: "d1", status: "disputed" }));
    const client = createHandshakeClient("d1", send);
    await client.load();
    const result = await client.dispute({ reason: "wrong_amount", note: "It differs." });
    expect(result).toMatchObject({ ok: true, data: { status: "disputed" } });
    expect(call(send, 1)[0]).toBe("/api/v1/deals/d1/dispute");
    expect(call(send, 1)[1].body).toBe('{"reason":"wrong_amount","note":"It differs."}');
  });

  it("retains the action key after a lost response and renews it after a server answer", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce(reply(200, read))
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(reply(429, { error: { code: "rate_limited" } }, { "Retry-After": "45" }))
      .mockResolvedValueOnce(reply(200, { deal_id: "d1", status: "disputed" }));
    const client = createHandshakeClient("d1", send);
    await client.load();
    const input = { reason: "other" as const, note: null };
    expect(await client.dispute(input)).toEqual({ ok: false, reason: "network" });
    expect(await client.dispute(input)).toEqual({ ok: false, reason: "rate_limited", retryAfter: "45" });
    expect(key(send, 1)).toBe(key(send, 2));
    expect(await client.dispute(input)).toMatchObject({ ok: true, data: { status: "disputed" } });
    expect(key(send, 3)).not.toBe(key(send, 2));
  });

  it("keeps 409 allowed[], 422 field errors, 429 Retry-After, and identical 404 as distinct outcomes", async () => {
    const loadThen = (replyStatus: number, body: unknown, headers?: HeadersInit) => {
      const send = vi.fn().mockResolvedValueOnce(reply(200, read)).mockResolvedValueOnce(reply(replyStatus, body, headers));
      const client = createHandshakeClient("d1", send);
      return client.load().then(() => client.acknowledge());
    };
    expect(await loadThen(409, { error: { code: "state_conflict" }, allowed: [] })).toEqual({ ok: false, reason: "changed", allowed: [] });
    expect(await loadThen(422, { error: { code: "validation_error", details: [{ field: "reference", rule: "min", message: "Enter a reference." }] } })).toMatchObject({ ok: false, reason: "invalid", fields: ["reference"], errors: [{ field: "reference", message: "Enter a reference." }] });
    expect(await loadThen(429, { error: { code: "rate_limited" } }, { "Retry-After": "30" })).toEqual({ ok: false, reason: "rate_limited", retryAfter: "30" });
    expect(await loadThen(404, { error: { code: "not_found" } })).toEqual({ ok: false, reason: "permission" });
  });
});

describe("receipt availability gate", () => {
  it("accepts only an issued receipt with an allowed resolution and treats 404 as unavailable", async () => {
    const issued = { id: "5b2a1969-17d8-4c36-b2a2-f7a4df944bc8", status: "issued", payload: { resolution: "acknowledged" } };
    expect(await createHandshakeClient("d", vi.fn(async () => reply(200, issued))).hasReceipt()).toBe("available");
    const creatorResolved = { ...issued, payload: { resolution: "dispute_resolved_by_creator" } };
    expect(await createHandshakeClient("d", vi.fn(async () => reply(200, creatorResolved))).hasReceipt()).toBe("available");
    expect(await createHandshakeClient("d", vi.fn(async () => reply(404, { error: { code: "not_found" } }))).hasReceipt()).toBe("none");
    expect(await createHandshakeClient("d", vi.fn(async () => reply(200, { ...issued, status: "withdrawn" }))).hasReceipt()).toBe("error");
  });
});
