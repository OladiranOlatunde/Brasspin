import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";

describe("brand config", () => {
  it("exposes a non-empty product name", () => {
    expect(typeof BRAND.name).toBe("string");
    expect(BRAND.name.trim().length).toBeGreaterThan(0);
  });
});
