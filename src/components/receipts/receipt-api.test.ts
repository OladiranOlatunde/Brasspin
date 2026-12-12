import { describe, expect, it, vi } from "vitest";
import { findMockReceipt } from "./mock-receipts";
import { createReceiptActions } from "./receipt-api";

const sample = findMockReceipt("creator-public");
if (sample?.state !== "issued") throw new Error("sample missing");
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const header = (send: ReturnType<typeof vi.fn>, call: number, name: string) => ((send.mock.calls[call] as [string, RequestInit])[1].headers as Record<string, string>)[name];

describe("setSharing (POST /api/v1/receipts/{id}/sharing)", () => {
  it("posts only the changed field with an idempotency key, and returns the receipt the server sent back", async () => {
    const send = vi.fn(async () => reply(200, sample.data));
    const result = await createReceiptActions("r 1", send).setSharing({ is_public: true });
    expect(result).toMatchObject({ ok: true });
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/receipts/r%201/sharing");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"is_public":true}');
    expect(header(send, 0, "Idempotency-Key")).toBeTruthy();
  });

  it("keeps the key across a lost reply and uses a new one after an answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(500, null)).mockResolvedValue(reply(200, sample.data));
    const actions = createReceiptActions("r1", send);
    expect(await actions.setSharing({ is_public: true })).toEqual({ ok: false, reason: "network" });
    expect(await actions.setSharing({ is_public: true })).toEqual({ ok: false, reason: "error" });
    await actions.setSharing({ is_public: true });
    expect(header(send, 0, "Idempotency-Key")).toBe(header(send, 1, "Idempotency-Key"));
    expect(header(send, 2, "Idempotency-Key")).not.toBe(header(send, 1, "Idempotency-Key"));
  });

  it("maps refusals, and treats a success that does not fit the contract as an error", async () => {
    const answer = (status: number, body: unknown) => createReceiptActions("r1", vi.fn(async () => reply(status, body))).setSharing({ show_spend: true });
    expect(await answer(401, { error: { code: "unauthorized" } })).toEqual({ ok: false, reason: "signed_out" });
    expect(await answer(403, { error: { code: "forbidden" } })).toEqual({ ok: false, reason: "forbidden" });
    expect(await answer(429, null)).toEqual({ ok: false, reason: "error" });
    expect(await answer(200, { state: "issued" })).toEqual({ ok: false, reason: "error" });
  });
});

describe("answer (POST /api/v1/receipts/{id}/feedback)", () => {
  it("posts the question and the answer, nothing else", async () => {
    const send = vi.fn(async () => reply(200, { question: "paid", answer: "yes" }));
    expect(await createReceiptActions("r1", send).answer("paid", "yes")).toEqual({ ok: true });
    expect((send.mock.calls[0] as unknown as [string, RequestInit])[1].body).toBe('{"question":"paid","answer":"yes"}');
  });

  it("maps signed out, a refusal (feedback disabled after a dispute) and a lost connection", async () => {
    const answer = (status: number) => createReceiptActions("r1", vi.fn(async () => reply(status, null))).answer("paid", "no");
    expect(await answer(401)).toEqual({ ok: false, reason: "signed_out" });
    expect(await answer(409)).toEqual({ ok: false, reason: "error" });
    expect(await createReceiptActions("r1", vi.fn().mockRejectedValue(new TypeError("x"))).answer("paid", "no")).toEqual({ ok: false, reason: "network" });
  });
});
