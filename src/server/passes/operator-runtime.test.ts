import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const grantComp = vi.fn(async () => ({ ok: true, value: { pass_id: "p1" } }));
vi.mock("@/db/client", () => ({ getDatabase: () => ({}) }));
vi.mock("@/server/passes/runtime", () => ({ buildEntitlementService: () => ({ grantComp }) }));

import { POST } from "@/app/api/v1/operator/passes/route";

const SECRET = ["op", "secret", "0123456789", "0123456789", "abcdef"].join("-");
const body = JSON.stringify({ startup_id: "11111111-1111-4111-8111-111111111111", kind: "campaign", reason: "Launch partner" });
const call = (authorization?: string) =>
  POST(
    new Request("https://app.example.com/api/v1/operator/passes", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "authjs.session-token=abc", ...(authorization === undefined ? {} : { authorization }) },
      body,
    }),
  );

const saved = { secret: process.env.OPERATOR_SECRET, db: process.env.DATABASE_URL, origin: process.env.APP_ORIGIN };
beforeEach(() => {
  grantComp.mockClear();
  process.env.DATABASE_URL = "postgres://u:p@localhost:5432/x";
  process.env.APP_ORIGIN = "https://app.example.com";
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const [name, value] of [["OPERATOR_SECRET", saved.secret], ["DATABASE_URL", saved.db], ["APP_ORIGIN", saved.origin]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("POST /api/v1/operator/passes with OPERATOR_SECRET unset, empty or whitespace", () => {
  it("fails closed: every request is 401 and nothing is granted, including an empty or 'undefined' bearer", async () => {
    for (const configured of [undefined, "", " ", " ".repeat(40), "undefined"]) {
      if (configured === undefined) delete process.env.OPERATOR_SECRET;
      else process.env.OPERATOR_SECRET = configured;
      for (const header of [undefined, "Bearer", "Bearer ", "Bearer undefined", "Bearer  ", configured === undefined ? "Bearer x" : `Bearer ${configured}`]) {
        const response = await call(header);
        expect(response.status, `${JSON.stringify(configured)} / ${String(header)}`).toBe(401);
        expect((await response.json()).error.code).toBe("unauthorized");
      }
    }
    expect(grantComp).not.toHaveBeenCalled();
  });

  it("with a configured secret: a signed-in cookie without the bearer is 401, the right bearer is 201", async () => {
    process.env.OPERATOR_SECRET = SECRET;
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(201);
    expect(grantComp).toHaveBeenCalledTimes(1);
  });
});
