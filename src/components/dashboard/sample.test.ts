import { describe, expect, it } from "vitest";
import { parseScenario } from "./sample";

describe("parseScenario", () => {
  it("accepts each known scenario", () => {
    for (const name of ["busy", "waiting", "quiet", "first", "error"]) expect(parseScenario(name)).toBe(name);
  });

  it("falls back to busy for anything else, including hostile input and arrays", () => {
    expect(parseScenario(undefined)).toBe("busy");
    expect(parseScenario("")).toBe("busy");
    expect(parseScenario("<script>")).toBe("busy");
    expect(parseScenario("constructor")).toBe("busy");
    expect(parseScenario(["first", "quiet"])).toBe("first");
  });
});
