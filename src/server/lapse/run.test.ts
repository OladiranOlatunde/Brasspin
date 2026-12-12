import { describe, expect, it } from "vitest";
import type { LapseCandidate, LapseDeal, LapseRepository } from "@/server/lapse/repository";
import { createDealLapse } from "@/server/lapse/run";

const deal = (dealId: string, ...statuses: string[]): LapseCandidate => ({ dealId, status: "active", deliverables: statuses.map((status) => ({ status })) });

function fake(candidates: LapseCandidate[], failFor?: string) {
  const lapsed: LapseDeal[] = [];
  const queries: unknown[] = [];
  const repo: LapseRepository = {
    async findCandidates(query) {
      queries.push(query);
      return candidates;
    },
    async lapse(change) {
      if (change.dealId === failFor) throw Object.assign(new Error("x"), { code: "40001" });
      lapsed.push(change);
      return true;
    },
  };
  return { repo, lapsed, queries };
}

describe("deal lapse", () => {
  it("moves active to lapsed with event lapse, states and statuses from the machines", async () => {
    const { repo, lapsed, queries } = fake([deal("d1", "lapsed", "cancelled")]);
    expect(await createDealLapse({ repo }).run({ limit: 50, requestId: "r" })).toBe(1);
    expect(lapsed[0]).toMatchObject({ dealId: "d1", from: "active", to: "lapsed", event: "lapse", requestId: "r" });
    expect(queries[0]).toMatchObject({ status: "active", limit: 50 });
    expect([...(queries[0] as { lapsedOrCancelled: string[] }).lapsedOrCancelled].sort()).toEqual(["cancelled", "lapsed"]);
  });

  it("does not write for a deal the rule says to wait for (approved, in progress, none), and counts only real moves", async () => {
    const { repo, lapsed } = fake([deal("a", "lapsed", "approved"), deal("b", "lapsed", "posted"), deal("c"), deal("ok", "cancelled")]);
    expect(await createDealLapse({ repo }).run({ limit: 50, requestId: "r" })).toBe(1);
    expect(lapsed.map((item) => item.dealId)).toEqual(["ok"]);
  });

  it("counts nothing when the repository reports the guard failed at write time", async () => {
    const { repo } = fake([deal("raced", "lapsed")]);
    repo.lapse = async () => false;
    expect(await createDealLapse({ repo }).run({ limit: 50, requestId: "r" })).toBe(0);
  });

  it("skips a failing deal, still moves the rest, then throws the first failure", async () => {
    const { repo, lapsed } = fake([deal("bad", "lapsed"), deal("good", "lapsed")], "bad");
    await expect(createDealLapse({ repo }).run({ limit: 50, requestId: "r" })).rejects.toMatchObject({ code: "40001" });
    expect(lapsed.map((item) => item.dealId)).toEqual(["good"]);
  });
});
