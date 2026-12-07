import { describe, expect, it } from "vitest";
import { ACKNOWLEDGEMENT_WINDOW_DAYS } from "@/config/constants";
import { FakeDealRepository } from "@/server/deals/fake-repository.test-utils";
import { FakeDeliverableRepository } from "@/server/deliverables/fake-repository.test-utils";
import { createAcknowledgementElapse } from "@/server/acknowledgement/service";
import type { AcknowledgementRepository, ElapseChange } from "@/server/acknowledgement/repository";
import { createTickService } from "@/server/tick/service";

const NOW = new Date("2026-12-05T12:00:00.000Z");

function build(acknowledgementWindow?: (now: Date, requestId: string, limit: number) => Promise<string[]>) {
  return createTickService({
    repo: { autoCloseApplications: async () => [], expireOffers: async () => [], extendOffers: async () => [] },
    deals: new FakeDealRepository(),
    deliverables: new FakeDeliverableRepository(),
    acknowledgementWindow,
    clock: { now: () => NOW, elapsedMs: () => 0 },
    newRequestId: () => "tick-req",
    batchSize: 50,
  });
}

const stepOf = async (service: ReturnType<typeof build>) => (await service.run()).steps.find((s) => s.step === "acknowledgement_window");

describe("tick step acknowledgement_window (T11)", () => {
  it("does nothing, and reports 0, when the step is not wired", async () => {
    expect(await stepOf(build())).toEqual({ step: "acknowledgement_window", status: "done", count: 0 });
  });

  it("hands the clock, request id and batch size over and counts what it closed", async () => {
    const seen: unknown[] = [];
    const service = build(async (now, requestId, limit) => {
      seen.push({ now, requestId, limit });
      return ["a", "b"];
    });
    expect(await stepOf(service)).toEqual({ step: "acknowledgement_window", status: "done", count: 2 });
    expect(seen).toEqual([{ now: NOW, requestId: "tick-req", limit: 50 }]);
  });

  it("reports a failing step by name and code only and still finishes the tick", async () => {
    const service = build(async () => {
      throw Object.assign(new Error("row values here"), { code: "XX000" });
    });
    expect(await stepOf(service)).toEqual({ step: "acknowledgement_window", status: "failed", error: { name: "Error", code: "XX000" } });
  });
});

describe("createAcknowledgementElapse", () => {
  it("asks the repository for paid_marked to completed_unacknowledged with a cutoff of exactly 7 days back", async () => {
    let seen: ElapseChange | undefined;
    const repo = { elapse: async (change: ElapseChange) => ((seen = change), ["d1"]) } as unknown as AcknowledgementRepository;
    expect(await createAcknowledgementElapse({ repo })(NOW, "r1", 25)).toEqual(["d1"]);
    expect(seen).toEqual({
      from: "paid_marked",
      to: "completed_unacknowledged",
      cutoff: new Date(NOW.getTime() - ACKNOWLEDGEMENT_WINDOW_DAYS * 86_400_000),
      limit: 25,
      requestId: "r1",
    });
  });
});
