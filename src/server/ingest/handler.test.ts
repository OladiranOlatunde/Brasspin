import { describe, expect, it, vi } from "vitest";
import { INGEST_MAX_BODY_BYTES } from "@/config/constants";
import { createIngestHandler, handlePreflight } from "@/server/ingest/handler";
import type { IngestService } from "@/server/ingest/service";

// The handler's ordering guarantees, without a database: the service (which does the HMAC work and every
// database call) must not run for a body that is too large, malformed or the wrong type.

const make = () => {
  const ingest = vi.fn(async () => ({ kind: "accepted" as const, status: "counted" as const, allowOrigin: null }));
  const handler = createIngestHandler({ service: { ingest, droppedSummary: vi.fn() } as unknown as IngestService, log: () => {} });
  return { ingest, handler };
};
const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("https://app.test/api/track/event", { method: "POST", body, headers: { "content-type": "application/json", ...headers } });

describe("ingest handler order of work", () => {
  it("answers 413 for a body over 64 KB without calling the service (no HMAC work)", async () => {
    const { handler, ingest } = make();
    const response = await handler(post(JSON.stringify({ site: "bp_site_abcd1234", pad: "x".repeat(INGEST_MAX_BODY_BYTES) }), { "x-bd-signature": `t=1,v1=${"a".repeat(64)}` }));
    expect(response.status).toBe(413);
    expect(ingest).not.toHaveBeenCalled();
  });

  it("answers 415, 422 for bad JSON and 422 for no site, without calling the service", async () => {
    const { handler, ingest } = make();
    expect((await handler(post("{}", { "content-type": "text/html" }))).status).toBe(415);
    expect((await handler(post("{nope"))).status).toBe(422);
    expect((await handler(post("{}"))).status).toBe(422);
    expect((await handler(post(new Uint8Array([0xff, 0xfe, 0x7b])))).status).toBe(422);
    expect(ingest).not.toHaveBeenCalled();
  });

  it("passes the raw bytes, the parsed body, the signature header and the Origin to the service", async () => {
    const { handler, ingest } = make();
    const raw = '{"site":"bp_site_abcd1234"}';
    const response = await handler(post(raw, { "x-bd-signature": "sig", origin: "https://a.example.com" }));
    expect(response.status).toBe(202);
    expect(ingest).toHaveBeenCalledTimes(1);
    const call = (ingest.mock.calls[0] as unknown as [{ rawBody: Uint8Array; site: string; signatureHeader: string; origin: string }])[0];
    expect(new TextDecoder().decode(call.rawBody)).toBe(raw);
    expect(call).toMatchObject({ site: "bp_site_abcd1234", signatureHeader: "sig", origin: "https://a.example.com" });
  });

  it("answers 500 without detail when the service throws, and logs the error name only", async () => {
    const log = vi.fn();
    const failing = { ingest: async () => { throw Object.assign(new Error("secret detail xyz"), { code: "57014" }); } } as unknown as IngestService;
    const response = await createIngestHandler({ service: failing, log })(post('{"site":"bp_site_abcd1234"}'));
    expect(response.status).toBe(500);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret detail xyz");
    expect(await response.text()).not.toContain("secret detail xyz");
  });

  it("answers the CORS preflight with the echoed Origin and no cookie, never a wildcard", () => {
    const response = handlePreflight(new Request("https://app.test/api/track/event", { method: "OPTIONS", headers: { origin: "https://a.example.com" } }));
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://a.example.com");
    expect(response.headers.get("access-control-allow-methods")).toContain("POST");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
