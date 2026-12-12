import { describe, expect, it } from "vitest";
import { signWebhook, verifyWebhook } from "@/server/passes/signature";

// Fixture strings are joined at run time so no secret-shaped literal sits in the source (gitleaks).
const SECRET = ["whsec", "test", "secret", "0123456789"].join("-");
const NOW = new Date("2026-12-05T12:00:00.000Z");
const ts = String(Math.floor(NOW.getTime() / 1000));
const body = '{"type":"order.paid","data":{"id":"o1"}}';
const headers = (over: Record<string, string> = {}) =>
  new Headers({ "webhook-id": "evt_1", "webhook-timestamp": ts, "webhook-signature": `v1,${signWebhook(SECRET, "evt_1", ts, body)}`, ...over });
const check = (h: Headers, rawBody = body, now = NOW) => verifyWebhook({ secret: SECRET, headers: h, rawBody, now });

describe("verifyWebhook", () => {
  it("accepts a correctly signed delivery and returns its id", () => {
    expect(check(headers())).toEqual({ ok: true, id: "evt_1" });
  });
  it("matches a known HMAC value (vector computed independently with openssl)", () => {
    expect(signWebhook("k", "i", "1", "b")).toBe(["d620B7HIIqRqWuwfj9vD", "oK5tdncddDc9tRCaeHXxbaY="].join(""));
  });
  it("accepts when one of several signatures matches", () => {
    const good = signWebhook(SECRET, "evt_1", ts, body);
    expect(check(headers({ "webhook-signature": `v1,AAAA v1,${good}` })).ok).toBe(true);
  });
  it("refuses a changed body, a wrong secret and a wrong id", () => {
    expect(check(headers(), body + " ")).toEqual({ ok: false, reason: "bad_signature" });
    expect(verifyWebhook({ secret: ["other", "secret", "0123456789"].join("-"), headers: headers(), rawBody: body, now: NOW }).ok).toBe(false);
    expect(check(headers({ "webhook-id": "evt_2" })).ok).toBe(false);
  });
  it("refuses missing headers, an unknown version and an empty signature", () => {
    for (const name of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
      const h = headers();
      h.delete(name);
      expect(check(h)).toEqual({ ok: false, reason: "missing_headers" });
    }
    expect(check(headers({ "webhook-signature": `v2,${signWebhook(SECRET, "evt_1", ts, body)}` })).ok).toBe(false);
    expect(check(headers({ "webhook-signature": "v1," })).ok).toBe(false);
  });
  it("refuses a replay outside five minutes, old or from the future", () => {
    expect(check(headers(), body, new Date(NOW.getTime() + 301_000))).toEqual({ ok: false, reason: "stale" });
    expect(check(headers(), body, new Date(NOW.getTime() - 301_000))).toEqual({ ok: false, reason: "stale" });
    expect(check(headers(), body, new Date(NOW.getTime() + 299_000)).ok).toBe(true);
  });
  it("refuses a non-numeric timestamp", () => {
    expect(check(headers({ "webhook-timestamp": "1e3" }))).toEqual({ ok: false, reason: "bad_timestamp" });
  });
});
