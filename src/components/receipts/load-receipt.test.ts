import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
let cookie: string | null = "session=abc";
vi.mock("next/headers", () => ({ headers: async () => new Headers(cookie ? { cookie } : {}) }));

import { findMockReceipt } from "./mock-receipts";
import { loadPrivateReceipt, loadPublicReceipt } from "./load-receipt";

const issued = findMockReceipt("creator");
const publicScreen = findMockReceipt("public");
if (issued?.state !== "issued" || publicScreen?.state !== "public") throw new Error("sample missing");
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  cookie = "session=abc";
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost:5432/db");
  vi.stubEnv("APP_ORIGIN", "https://app.example.com");
});

describe("loadPrivateReceipt", () => {
  it("asks the deal's receipt route on the app's origin with the visitor's own cookie, uncached", async () => {
    const send = vi.fn(async () => ok(issued.data));
    expect(await loadPrivateReceipt("d 1", send)).toMatchObject({ state: "issued" });
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://app.example.com/api/v1/deals/d%201/receipt");
    expect((init.headers as Record<string, string>).cookie).toBe("session=abc");
    expect(init.cache).toBe("no-store");
  });

  it("sends no cookie header when there is none, and maps 401 to signed out", async () => {
    cookie = null;
    const send = vi.fn(async () => ok({ error: { code: "unauthorized" } }, 401));
    expect(await loadPrivateReceipt("d1", send)).toEqual({ state: "permission", reason: "signed_out" });
    expect("cookie" in ((send.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>)).toBe(false);
  });

  it("a route that is not there yet, a network failure or a missing origin is an error, never a made-up receipt", async () => {
    expect(await loadPrivateReceipt("d1", vi.fn(async () => new Response("<html>", { status: 404 })))).toEqual({ state: "permission", reason: "not_yours" });
    expect(await loadPrivateReceipt("d1", vi.fn(async () => new Response("", { status: 500 })))).toEqual({ state: "error" });
    expect(await loadPrivateReceipt("d1", vi.fn().mockRejectedValue(new TypeError("x")))).toEqual({ state: "error" });
    vi.stubEnv("APP_ORIGIN", "");
    expect(await loadPrivateReceipt("d1", vi.fn(async () => ok(issued.data)))).toEqual({ state: "error" });
  });
});

describe("loadPublicReceipt", () => {
  it("never sends the visitor's cookie, so the answer cannot depend on who is looking", async () => {
    const send = vi.fn(async () => ok(publicScreen.data));
    expect(await loadPublicReceipt("abc", send)).toMatchObject({ state: "public" });
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://app.example.com/api/v1/receipts/public/abc");
    expect(JSON.stringify(init.headers)).not.toContain("cookie");
  });

  it("404 is not found, whatever the body, and a failure is an error", async () => {
    expect(await loadPublicReceipt("abc", vi.fn(async () => ok({ error: { code: "not_found" } }, 404)))).toEqual({ state: "not_found" });
    expect(await loadPublicReceipt("abc", vi.fn(async () => new Response("", { status: 404 })))).toEqual({ state: "not_found" });
    expect(await loadPublicReceipt("abc", vi.fn().mockRejectedValue(new Error("x")))).toEqual({ state: "error" });
  });
});
