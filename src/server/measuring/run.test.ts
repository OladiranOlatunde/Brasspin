import { describe, expect, it } from "vitest";
import type { MeasuringCandidate, MeasuringRepository, StartMeasuring } from "@/server/measuring/repository";
import { createMeasuringStart } from "@/server/measuring/run";

const DAY = 86_400_000;
const NOW = new Date("2026-12-08T12:00:00.000Z");
const POSTED = new Date("2026-11-20T00:00:00.000Z");
const deal = (dealId: string, status = "approved"): MeasuringCandidate => ({
  dealId,
  status: "active",
  measurementDays: 14,
  deliverables: [{ status, firstPostedAt: POSTED }],
});

function fake(candidates: MeasuringCandidate[], failFor?: string) {
  const started: StartMeasuring[] = [];
  const queries: unknown[] = [];
  const repo: MeasuringRepository = {
    async findCandidates(query) {
      queries.push(query);
      return candidates;
    },
    async start(change) {
      if (change.dealId === failFor) throw Object.assign(new Error("x"), { code: "40001" });
      started.push(change);
      return true;
    },
  };
  return { repo, started, queries };
}

describe("start measuring", () => {
  it("moves active to measuring with settle_after = last window end, states from the machines", async () => {
    const { repo, started, queries } = fake([deal("d1")]);
    expect(await createMeasuringStart({ repo }).run({ now: NOW, limit: 50, requestId: "r" })).toBe(1);
    expect(started[0]).toMatchObject({ dealId: "d1", from: "active", to: "measuring", settleAfter: new Date(POSTED.getTime() + 14 * DAY), requestId: "r" });
    expect(queries[0]).toMatchObject({ status: "active", limit: 50 });
    expect((queries[0] as { terminalStatuses: string[] }).terminalStatuses.sort()).toEqual(["approved", "cancelled", "lapsed", "rejected"]);
  });

  it("leaves deals the rule says to wait for, and skips a failing deal but still moves the rest", async () => {
    const waiting: MeasuringCandidate = { dealId: "w", status: "active", measurementDays: 14, deliverables: [{ status: "posted", firstPostedAt: POSTED }] };
    const { repo, started } = fake([waiting, deal("bad"), deal("good")], "bad");
    await expect(createMeasuringStart({ repo }).run({ now: NOW, limit: 50, requestId: "r" })).rejects.toMatchObject({ code: "40001" });
    expect(started.map((s) => s.dealId)).toEqual(["good"]);
  });
});
