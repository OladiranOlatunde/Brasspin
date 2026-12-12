import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { createOperatorPassHandler } from "@/server/passes/operator-handler";

const SECRET = ["op", "secret", "0123456789", "0123456789", "abcdef"].join("-");
const STARTUP = "11111111-1111-4111-8111-111111111111";
const pass = { pass_id: "p1", kind: "campaign", status: "active", price_cents: 0 };

function build(result: unknown = { ok: true, value: pass }) {
  const grantComp = vi.fn(async () => result);
  const handler = createOperatorPassHandler({ operatorSecret: SECRET, service: { grantComp } as never });
  const call = (body: unknown, authorization?: string) =>
    handler.grant(new Request("https://app.example.com/api/v1/operator/passes", {
      method: "POST",
      headers: { "content-type": "application/json", ...(authorization ? { authorization } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
  return { call, grantComp };
}
const good = { startup_id: STARTUP, kind: "campaign", reason: "Launch partner" };

describe("operator comp pass endpoint", () => {
  it("answers the same 401 for no secret, a wrong secret and a non-bearer header, and grants nothing", async () => {
    const { call, grantComp } = build();
    for (const header of [undefined, "Bearer wrong", `Basic ${SECRET}`, "Bearer "]) {
      const response = await call(good, header);
      expect(response.status).toBe(401);
    }
    expect(grantComp).not.toHaveBeenCalled();
  });

  it("grants with the right secret and returns 201 with the pass", async () => {
    const { call, grantComp } = build();
    const response = await call(good, `Bearer ${SECRET}`);
    expect(response.status).toBe(201);
    expect((await response.json()).pass).toEqual(pass);
    expect(grantComp).toHaveBeenCalledWith(expect.objectContaining({ startupId: STARTUP, kind: "campaign", reason: "Launch partner" }));
  });

  it("refuses a body that is not JSON, a bad startup id and an unknown kind (422) without calling the service", async () => {
    const { call, grantComp } = build();
    for (const body of ["{not json", { ...good, startup_id: "nope" }, { ...good, kind: "listing" }, { startup_id: STARTUP }]) {
      expect((await call(body, `Bearer ${SECRET}`)).status).toBe(422);
    }
    expect(grantComp).not.toHaveBeenCalled();
  });

  it("passes a service refusal through with its code", async () => {
    const { call } = build({ ok: false, code: "state_conflict", message: "All seats are taken.", details: { reason: "seats_taken" } });
    const response = await call({ ...good, kind: "founding_annual" }, `Bearer ${SECRET}`);
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("state_conflict");
  });

  it("rejects a missing, wrong-scheme, wrong and empty secret with 401 and grants nothing", async () => {
    const { call, grantComp } = build();
    for (const header of [undefined, `Basic ${SECRET}`, `bearer ${SECRET}`, `Token ${SECRET}`, SECRET, "Bearer wrong", `Bearer ${SECRET}x`, `Bearer ${SECRET.slice(1)}`, "Bearer", "Bearer ", "Bearer  ", "Bearer undefined", "Bearer null"]) {
      expect((await call(good, header)).status, String(header)).toBe(401);
    }
    expect(grantComp).not.toHaveBeenCalled();
  });

  it("fails closed when the configured secret is empty or only whitespace: every request is 401, even one that echoes it", async () => {
    for (const configured of ["", " ", "   ", "\t\n"]) {
      const grantComp = vi.fn(async () => ({ ok: true, value: pass }));
      const handler = createOperatorPassHandler({ operatorSecret: configured, service: { grantComp } as never });
      for (const header of [undefined, "Bearer", "Bearer ", `Bearer ${configured}`, "Bearer undefined", "Bearer null", "Bearer  ", "Bearer x"]) {
        const headers: Record<string, string> = { "content-type": "application/json" };
        if (header !== undefined) headers.authorization = header;
        const response = await handler.grant(new Request("https://app.example.com/api/v1/operator/passes", { method: "POST", headers, body: JSON.stringify(good) }));
        expect(response.status, `${JSON.stringify(configured)} / ${String(header)}`).toBe(401);
      }
      expect(grantComp).not.toHaveBeenCalled();
    }
  });

  it("answers a signed-in session cookie without the secret with 401, not 403", async () => {
    const { grantComp } = build();
    const handler = createOperatorPassHandler({ operatorSecret: SECRET, service: { grantComp } as never });
    const response = await handler.grant(
      new Request("https://app.example.com/api/v1/operator/passes", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: "authjs.session-token=abc; __Secure-authjs.session-token=def", origin: "https://app.example.com" },
        body: JSON.stringify(good),
      }),
    );
    expect(response.status).toBe(401);
    expect(grantComp).not.toHaveBeenCalled();
  });

  it("gives an identical response (status, headers, body apart from the request id) for a missing and a wrong secret", async () => {
    const { call } = build();
    const shape = async (header?: string) => {
      const response = await call(good, header);
      const text = await response.text();
      const body = JSON.parse(text) as { error: Record<string, unknown> };
      for (const key of Object.keys(body.error)) if (/request/i.test(key)) delete body.error[key];
      return { status: response.status, type: response.headers.get("content-type"), body };
    };
    const missing = await shape(undefined);
    expect(await shape("Bearer wrong")).toEqual(missing);
    expect(await shape(`Basic ${SECRET}`)).toEqual(missing);
    expect(missing.body.error.code).toBe("unauthorized");
  });

  it("never puts the secret, or the secret a caller sent, in a response or a log line", async () => {
    const sent = ["caller", "sent", "this", "x".repeat(20)].join("-");
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    try {
      const { call } = build();
      const texts = [
        await (await call(good, `Bearer ${sent}`)).text(),
        await (await call(good)).text(),
        await (await call(good, `Bearer ${SECRET}`)).text(),
        await (await call("{not json", `Bearer ${SECRET}`)).text(),
      ];
      expect(texts[0]).not.toContain(sent);
      for (const text of texts) expect(text).not.toContain(SECRET);
      const logged = spies.flatMap((spy) => spy.mock.calls.map((c) => JSON.stringify(c))).join("\n");
      expect(logged).not.toContain(SECRET);
      expect(logged).not.toContain(sent);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe("operator comp pass endpoint: secret comparison", () => {
  it("compares with timingSafeEqual over equal-length digests, never with ===", () => {
    const source = readFileSync(fileURLToPath(new URL("./operator-handler.ts", import.meta.url)), "utf8");
    expect(source).toContain("timingSafeEqual(a, b)");
    expect(source).toMatch(/createHash\("sha256"\)/);
    expect(source).not.toMatch(/(===|!==|==)\s*deps\.operatorSecret|deps\.operatorSecret\s*(===|!==|==)/);
  });
});
