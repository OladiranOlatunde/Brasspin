import { describe, expect, it } from "vitest";
import { canonicalJson } from "@/server/domain/canonical-json";
import { canonical } from "@/server/domain/settlement/canonical";

describe("canonicalJson", () => {
  it("is the settlement engine's canonical function, not a second copy", () => {
    expect(canonicalJson).toBe(canonical);
  });
});
