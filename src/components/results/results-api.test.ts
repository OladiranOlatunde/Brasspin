import { describe, expect, it, vi } from "vitest";
import { createIngestClient, createResultsClient } from "./results-api";
import { ingestStatusSchema, resultsSchema } from "./results-contract";
import { SAMPLE_RESULTS } from "./mock-results";
import { findMockIngest } from "@/components/measurement/mock-ingest";

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const header = (send: ReturnType<typeof vi.fn>, call: number, name: string) => ((send.mock.calls[call] as [string, RequestInit])[1].headers as Record<string, string>)[name];

describe("the proposed contract accepts its own samples", () => {
  it("results", () => expect(resultsSchema.safeParse(SAMPLE_RESULTS).success).toBe(true));
  it("ingest status in every sample state", () => {
    for (const state of ["not-installed", "waiting", "connected", "connected-dropped", "no-snippet"]) {
      const view = findMockIngest(state)!;
      expect(view.state === "ready" && ingestStatusSchema.safeParse(view.status).success).toBe(true);
    }
  });
  it("money in results is integer cents only", () => {
    const parse = (cost: unknown) => resultsSchema.safeParse({ ...SAMPLE_RESULTS, cost_per_signup_cents: cost }).success;
    expect(parse(Number("468.5"))).toBe(false);
    expect(parse("468")).toBe(false);
    expect(parse(Number.NaN)).toBe(false);
    expect(parse(468)).toBe(true);
  });
});

describe("results client", () => {
  it("reads GET /api/v1/offers/{id}/results and checks the reply", async () => {
    const send = vi.fn(async () => reply(200, SAMPLE_RESULTS));
    const loaded = await createResultsClient("o 1", send).load();
    expect(loaded.ok && loaded.value.startup_name).toBe("Northwind Notes");
    expect((send.mock.calls[0] as unknown as [string])[0]).toBe("/api/v1/offers/o%201/results");
  });

  it("maps statuses: 401/403 denied, 410 expired, 500 and a bad body error, no connection network", async () => {
    const load = (status: number, body: unknown) => createResultsClient("o", vi.fn(async () => reply(status, body))).load();
    expect(await load(401, {})).toEqual({ ok: false, reason: "denied" });
    expect(await load(403, {})).toEqual({ ok: false, reason: "denied" });
    expect(await load(410, {})).toEqual({ ok: false, reason: "expired" });
    expect(await load(500, {})).toEqual({ ok: false, reason: "error" });
    expect(await load(200, { nope: true })).toEqual({ ok: false, reason: "error" });
    expect(await createResultsClient("o", vi.fn().mockRejectedValue(new TypeError("x"))).load()).toEqual({ ok: false, reason: "network" });
  });

  it("marks a winner with an idempotency key kept across a lost reply and renewed after an answer", async () => {
    const send = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValueOnce(reply(200, SAMPLE_RESULTS)).mockResolvedValue(reply(200, SAMPLE_RESULTS));
    const client = createResultsClient("o", send);
    expect(await client.markWinner("c1", "n")).toEqual({ ok: false, reason: "network" });
    expect((await client.markWinner("c1", "n")).ok).toBe(true);
    await client.markWinner("c2", null);
    expect(header(send, 0, "Idempotency-Key")).toBe(header(send, 1, "Idempotency-Key"));
    expect(header(send, 2, "Idempotency-Key")).not.toBe(header(send, 1, "Idempotency-Key"));
    expect((send.mock.calls[0] as unknown as [string, RequestInit])[1].body).toBe('{"creator_id":"c1","notes":"n"}');
  });
});

describe("ingest client", () => {
  const status = (findMockIngest("connected") as { status: unknown }).status;

  it("reads GET /api/v1/measurement", async () => {
    const loaded = await createIngestClient(vi.fn(async () => reply(200, status))).load();
    expect(loaded.ok && loaded.value.state).toBe("connected");
  });

  it("a status that carries anything else is still read, but a malformed one is an error", async () => {
    expect(await createIngestClient(vi.fn(async () => reply(200, { state: "connected" }))).load()).toEqual({ ok: false, reason: "error" });
  });

  it("checks with an idempotency key and maps the answer", async () => {
    const send = vi.fn(async () => reply(200, { seen: false, seen_at: null }));
    expect(await createIngestClient(send).check()).toEqual({ ok: true, check: { seen: false, seen_at: null } });
    expect(header(send, 0, "Idempotency-Key")).toBeTruthy();
    expect((send.mock.calls[0] as unknown as [string])[0]).toBe("/api/v1/measurement/check");
  });

  it("denied, error and network on a check", async () => {
    expect(await createIngestClient(vi.fn(async () => reply(403, {}))).check()).toEqual({ ok: false, reason: "denied" });
    expect(await createIngestClient(vi.fn(async () => reply(500, {}))).check()).toEqual({ ok: false, reason: "error" });
    expect(await createIngestClient(vi.fn().mockRejectedValue(new TypeError("x"))).check()).toEqual({ ok: false, reason: "network" });
  });
});
