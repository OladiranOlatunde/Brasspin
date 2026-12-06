import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/flags/route";

describe("GET /api/flags", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off by default and says nothing else", async () => {
    vi.stubEnv("BOARD_ENABLED", "");
    vi.stubEnv("APPLICATIONS_ENABLED", "");
    const response = await GET();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ board: false, applications: false });
  });

  it("reflects the environment, and only the exact text true turns a flag on", async () => {
    vi.stubEnv("BOARD_ENABLED", "true");
    vi.stubEnv("APPLICATIONS_ENABLED", "TRUE");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await (await GET()).json()).toEqual({ board: true, applications: false });
  });
});
