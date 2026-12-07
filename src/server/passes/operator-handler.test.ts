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
});
