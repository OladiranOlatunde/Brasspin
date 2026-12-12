import { describe, expect, it, vi } from "vitest";
import { createHandshakeClient } from "./handshake-client";

const read = {
  deal_id: "d1", startup_name: "Northwind Notes", creator_name: "Mei", status: "statement_issued",
  versions: [{ version: 1, issued_at: "2026-12-02T09:00:00.000Z", total_cents: 75000, lines: [{ code: "BASE", label: "Base", cents: 75000 }], reason: null }],
  acknowledged_version: null, payment: null, respond_by: null, dispute: null, receipt_id: null,
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const call = (send: ReturnType<typeof vi.fn>, n: number) => send.mock.calls[n] as unknown as [string, RequestInit];
const key = (send: ReturnType<typeof vi.fn>, n: number) => (call(send, n)[1].headers as Record<string, string>)["Idempotency-Key"];

describe("loading the statement (GET /api/v1/deals/{id}/statement)", () => {
  it("reads and checks the statement", async () => {
    const send = vi.fn(async () => reply(200, read));
    const result = await createHandshakeClient("d1", send).load();
    expect(result).toMatchObject({ ok: true, data: { status: "statement_issued" } });
    expect(call(send, 0)[0]).toBe("/api/v1/deals/d1/statement");
  });

  it("maps 401 to expired, 403 and a not_found 404 to permission, and anything else to error", async () => {
    const load = (status: number, body: unknown) => createHandshakeClient("d", vi.fn(async () => reply(status, body))).load();
    expect(await load(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "expired" });
    expect(await load(403, { error: { code: "forbidden" } })).toEqual({ ok: false, reason: "permission" });
    expect(await load(404, { error: { code: "not_found" } })).toEqual({ ok: false, reason: "permission" });
    expect(await load(404, null)).toEqual({ ok: false, reason: "error" });
    expect(await load(500, null)).toEqual({ ok: false, reason: "error" });
    expect(await createHandshakeClient("d", vi.fn().mockRejectedValue(new TypeError("x"))).load()).toEqual({ ok: false, reason: "network" });
  });

  it("a reply that does not fit the contract is an error, never numbers on screen", async () => {
    for (const body of [{}, { ...read, status: "paid" }, { ...read, versions: [{ version: 1, total_cents: "1" }] }]) {
      expect(await createHandshakeClient("d", vi.fn(async () => reply(200, body))).load()).toEqual({ ok: false, reason: "error" });
    }
  });
});

describe("the four actions", () => {
  it("post to their routes with an Idempotency-Key and the contract's field names", async () => {
    const send = vi.fn(async () => reply(200, read));
    const client = createHandshakeClient("d 1", send);
    await client.markPaid({ amount_cents: 75000, method: "bank", reference: "TRF-1" });
    await client.acknowledge(2);
    await client.dispute({ reason: "wrong_amount", note: null });
    await client.resolve("Agreed");
    await client.revise({ reason: "Late", adjustment_cents: -5000 });
    expect(call(send, 0)[0]).toBe("/api/v1/deals/d%201/payment");
    expect(call(send, 0)[1].body).toBe('{"amount_cents":75000,"method":"bank","reference":"TRF-1"}');
    expect(call(send, 1)[0]).toBe("/api/v1/deals/d%201/acknowledge");
    expect(call(send, 1)[1].body).toBe('{"statement_version":2}');
    expect(call(send, 2)[0]).toBe("/api/v1/deals/d%201/dispute");
    expect(call(send, 2)[1].body).toBe('{"reason":"wrong_amount","note":null}');
    expect(call(send, 3)[0]).toBe("/api/v1/deals/d%201/dispute/resolve");
    expect(call(send, 4)[0]).toBe("/api/v1/deals/d%201/statement/revisions");
    for (let n = 0; n < 5; n += 1) {
      expect(call(send, n)[1].method).toBe("POST");
      expect(key(send, n)).toBeTruthy();
    }
  });

  it("keeps one key across a lost reply, so a retry never marks a second payment, and a new key after an answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(500, null)).mockResolvedValue(reply(200, read));
    const client = createHandshakeClient("d", send);
    const input = { amount_cents: 1, method: "bank" as const, reference: "r" };
    expect(await client.markPaid(input)).toEqual({ ok: false, reason: "network" });
    expect(await client.markPaid(input)).toEqual({ ok: false, reason: "error" });
    await client.markPaid(input);
    expect(key(send, 0)).toBe(key(send, 1));
    expect(key(send, 2)).not.toBe(key(send, 1));
  });

  it("maps each refusal to a reason", async () => {
    const act = (status: number, body: unknown) => createHandshakeClient("d", vi.fn(async () => reply(status, body))).acknowledge(1);
    expect(await act(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "expired" });
    expect(await act(403, { error: { code: "forbidden" } })).toEqual({ ok: false, reason: "permission" });
    expect(await act(409, { error: { code: "state_conflict" } })).toEqual({ ok: false, reason: "changed" });
    expect(await act(422, { error: { code: "validation_failed", details: [{ field: "reference", rule: "x", message: "m" }] } })).toEqual({ ok: false, reason: "invalid", fields: ["reference"] });
    expect(await act(429, { error: { code: "rate_limited" } })).toEqual({ ok: false, reason: "error" });
    expect(await act(200, { nope: true })).toEqual({ ok: false, reason: "error" });
  });
});
