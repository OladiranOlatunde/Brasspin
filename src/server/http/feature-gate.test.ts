import { beforeEach, describe, expect, it, vi } from "vitest";
import { featureGate } from "@/server/http/feature-gate";

describe("featureGate", () => {
  it("answers 404 with the standard error body while the flag is off", async () => {
    const response = featureGate("board", {});
    expect(response?.status).toBe(404);
    const body = await response?.json();
    expect(body.error).toMatchObject({ code: "not_found", message: "Not found." });
    expect(typeof body.error.request_id).toBe("string");
  });

  it("lets the request through (null) while the flag is on", () => {
    expect(featureGate("board", { BOARD_ENABLED: "true" })).toBeNull();
    expect(featureGate("applications", { APPLICATIONS_ENABLED: "true" })).toBeNull();
  });

  it("each feature reads its own flag", () => {
    expect(featureGate("applications", { BOARD_ENABLED: "true" })?.status).toBe(404);
    expect(featureGate("board", { APPLICATIONS_ENABLED: "true" })?.status).toBe(404);
  });
});

// The routes themselves: with the flag off they answer 404 and never build the handlers (so no
// session, database or body is touched); with it on they call through.
const offerRuntime = vi.fn(async () => new Response("ok"));
const applicationRuntime = vi.fn(async () => new Response("ok"));
vi.mock("@/server/offers/runtime", () => ({ withOfferHandlers: (...args: unknown[]) => offerRuntime(...(args as [])) }));
vi.mock("@/server/applications/runtime", () => ({ withApplicationHandlers: (...args: unknown[]) => applicationRuntime(...(args as [])) }));

const ctx = (key: string) => ({ params: Promise.resolve({ [key]: "x" }) });
const req = (method: string) => new Request("https://app.example.com/api/v1/x", { method });

beforeEach(() => {
  offerRuntime.mockClear();
  applicationRuntime.mockClear();
  vi.unstubAllEnvs();
  vi.stubEnv("BOARD_ENABLED", "");
  vi.stubEnv("APPLICATIONS_ENABLED", "");
});

describe("flagged routes", () => {
  it("GET /api/v1/offers (the board list): 404 off, calls through on; POST (create an offer) is never gated", async () => {
    const route = await import("@/app/api/v1/offers/route");
    expect((await route.GET(req("GET"))).status).toBe(404);
    expect(offerRuntime).not.toHaveBeenCalled();
    vi.stubEnv("BOARD_ENABLED", "true");
    expect((await route.GET(req("GET"))).status).toBe(200);
    vi.stubEnv("BOARD_ENABLED", "");
    expect((await route.POST(req("POST"))).status).toBe(200);
  });

  it.each([
    ["apply", "@/app/api/v1/offers/[offerRef]/applications/route", "offerRef"],
    ["accept", "@/app/api/v1/applications/[applicationId]/accept/route", "applicationId"],
    ["decline", "@/app/api/v1/applications/[applicationId]/decline/route", "applicationId"],
  ])("POST %s: 404 while APPLICATIONS_ENABLED is off, even with the board on; calls through when on", async (_name, path, key) => {
    const route = (await import(/* @vite-ignore */ path)) as { POST: (request: Request, context: ReturnType<typeof ctx>) => Promise<Response> };
    vi.stubEnv("BOARD_ENABLED", "true");
    expect((await route.POST(req("POST"), ctx(key))).status).toBe(404);
    expect(applicationRuntime).not.toHaveBeenCalled();
    vi.stubEnv("APPLICATIONS_ENABLED", "true");
    expect((await route.POST(req("POST"), ctx(key))).status).toBe(200);
    expect(applicationRuntime).toHaveBeenCalledTimes(1);
  });
});
