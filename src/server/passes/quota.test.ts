import { describe, expect, it } from "vitest";
import { restoreDealQuota } from "@/server/passes/quota";

describe("quota restoration (undecided)", () => {
  it("restores nothing", () => {
    expect(restoreDealQuota()).toEqual({ restored: 0, reason: "not_decided" });
  });
});
