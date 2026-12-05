import { describe, expect, it } from "vitest";
import { errorResponse } from "@/server/http/error-response";
import { checkSameOrigin, hasJsonContentType, isMutation } from "@/server/http/same-origin";

const ORIGIN = "https://app.example.com";
const post = (headers: Record<string, string>) =>
  new Request(`${ORIGIN}/api/v1/offers`, { method: "POST", headers });

describe("checkSameOrigin", () => {
  it("accepts a request from the app's own origin", () => {
    expect(checkSameOrigin(post({ origin: ORIGIN }), ORIGIN)).toEqual({ ok: true });
  });

  it("accepts a same-origin request that also reports Sec-Fetch-Site: same-origin (R25)", () => {
    expect(checkSameOrigin(post({ origin: ORIGIN, "sec-fetch-site": "same-origin" }), ORIGIN)).toEqual({ ok: true });
  });

  it("refuses a request with no Origin header, even when Sec-Fetch-Site is same-origin", () => {
    expect(checkSameOrigin(post({ "sec-fetch-site": "same-origin" }), ORIGIN)).toEqual({
      ok: false,
      reason: "missing_origin",
    });
  });

  it.each(["cross-site", "same-site", "none", ""])("refuses Sec-Fetch-Site %j", (site) => {
    expect(checkSameOrigin(post({ origin: ORIGIN, "sec-fetch-site": site }), ORIGIN)).toEqual({
      ok: false,
      reason: "cross_site",
    });
  });

  it.each([
    "https://evil.example.com",
    "http://app.example.com",
    "https://app.example.com:8443",
    "https://app.example.com.evil.com",
    "https://sub.app.example.com",
    "null",
  ])("refuses a different origin: %s", (origin) => {
    expect(checkSameOrigin(post({ origin }), ORIGIN)).toEqual({ ok: false, reason: "cross_origin" });
  });
});

describe("isMutation", () => {
  it("is true for the four state-changing methods, in any case", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "post", "delete"]) {
      expect(isMutation(method)).toBe(true);
    }
  });

  it("is false for the read-only methods and an unknown one", () => {
    for (const method of ["GET", "HEAD", "OPTIONS", "TRACE"]) {
      expect(isMutation(method)).toBe(false);
    }
  });
});

describe("hasJsonContentType", () => {
  it("accepts application/json, with or without a charset", () => {
    expect(hasJsonContentType(post({ "content-type": "application/json" }))).toBe(true);
    expect(hasJsonContentType(post({ "content-type": "application/json; charset=utf-8" }))).toBe(true);
    expect(hasJsonContentType(post({ "content-type": "Application/JSON" }))).toBe(true);
  });

  it("refuses the types an HTML form can send, and a missing type", () => {
    expect(hasJsonContentType(post({ "content-type": "text/plain" }))).toBe(false);
    expect(hasJsonContentType(post({ "content-type": "application/x-www-form-urlencoded" }))).toBe(false);
    expect(hasJsonContentType(post({ "content-type": "multipart/form-data; boundary=x" }))).toBe(false);
    expect(hasJsonContentType(post({}))).toBe(false);
    expect(hasJsonContentType(post({ "content-type": "application/jsonp" }))).toBe(false);
  });
});

describe("errorResponse", () => {
  it("uses the PRD envelope and the PRD status for each code", async () => {
    const cases = [
      ["unauthorized", 401],
      ["payment_required", 402],
      ["forbidden", 403],
      ["not_found", 404],
      ["state_conflict", 409],
      ["validation_error", 422],
      ["rate_limited", 429],
      ["internal_error", 500],
    ] as const;
    for (const [code, status] of cases) {
      const response = errorResponse({ code, message: "m", requestId: "req_1" });
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error: { code, message: "m", request_id: "req_1" } });
    }
  });

  it("carries details and fields that sit beside the error", async () => {
    const response = errorResponse({
      code: "payment_required",
      message: "m",
      requestId: "req_2",
      details: [{ field: "x", rule: "y" }],
      extra: { amount_cents: 3900 },
    });
    expect(await response.json()).toEqual({
      error: { code: "payment_required", message: "m", details: [{ field: "x", rule: "y" }], request_id: "req_2" },
      amount_cents: 3900,
    });
  });
});
