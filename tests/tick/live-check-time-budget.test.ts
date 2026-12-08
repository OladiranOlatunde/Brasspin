import { describe, expect, it } from "vitest";
import { TICK_BUDGET_MS } from "@/config/constants";
import { FakeDealRepository } from "@/server/deals/fake-repository.test-utils";
import { FakeDeliverableRepository } from "@/server/deliverables/fake-repository.test-utils";
import type { TickRepository } from "@/server/tick/repository";
import { createTickService } from "@/server/tick/service";
import { runLiveChecks } from "@/server/youtube/live-check";
import type { DuePost, LiveCheckRecord, LiveCheckRepository } from "@/server/youtube/repository";

// QA, from a review finding checked against the code (7 Dec 2026): runLiveChecks asks YouTube once per due post and
// never looks at the clock again. Each failing request can take up to 5 seconds (client timeout), a batch is up to
// 200 posts, so one step could run about 1,000 seconds while the whole tick has a 55-second budget. The tick only
// checks the budget BETWEEN steps, so every later step (invite expiry, pass reconciliation, extension grants, terms
// expiry) would be skipped or cut off by the host timeout.
//
// Acceptance, written from the tick budget and not from any fix: with a clock that advances 5 s for every request, the
// step stops asking once the tick budget is spent. The clock is the injected `now` the step already takes.

class Repo implements LiveCheckRepository {
  records: LiveCheckRecord[] = [];
  constructor(private readonly posts: DuePost[]) {}
  async listDue() { return this.posts; }
  async record(record: LiveCheckRecord) { this.records.push(record); }
}

const ID = "dQw4w9WgXcQ";
const posts = (n: number): DuePost[] => Array.from({ length: n }, (_, i) => ({ postId: `p${i}`, deliverableId: `d${i}`, url: `https://youtu.be/${ID}`, disclosureRequired: false }));
const run = { deliverableStatuses: ["posted"], dealStatus: "active", limit: 200, requestId: "req" };

function slowFailingClient() {
  let asked = 0;
  let elapsedMs = 0;
  const start = new Date("2026-12-10T12:00:00.000Z");
  return {
    now: () => new Date(start.getTime() + elapsedMs),
    client: { inspect: async () => { asked += 1; elapsedMs += 5_000; return { kind: "error" as const, reason: "network" as const }; } },
    asked: () => asked,
  };
}

describe("the YouTube live-check step respects the tick budget", () => {
  it("sanity: the fake clock really makes 200 failing requests cost 1,000 seconds", async () => {
    const slow = slowFailingClient();
    const checked = await runLiveChecks({ repo: new Repo(posts(3)), client: slow.client, now: slow.now }, run);
    expect(checked).toBe(3);
    expect(slow.asked()).toBe(3);
    expect(slow.now().getTime() - new Date("2026-12-10T12:00:00.000Z").getTime()).toBe(15_000);
  });

  // Flipped from it.fails when #148 merged. The budget is enforced by the tick (it hands the step a stop signal), so this
  // acceptance runs the real tick service with a clock that advances 5 s per YouTube request, and checks only
  // behaviour: the YouTube step stops well inside the 55 s tick budget and every later step still runs.
  it("with 200 due posts and 5-second failures the tick stops asking before the budget and later steps still run", async () => {
    const slow = slowFailingClient();
    const clock = { elapsed: 0 };
    const posts200 = posts(200);
    const records: LiveCheckRecord[] = [];
    const repo: LiveCheckRepository = {
      async listDue({ limit }) { const done = new Set(records.map((r) => r.postId)); return posts200.filter((p) => !done.has(p.postId)).slice(0, limit); },
      async record(r) { records.push(r); },
    };
    const client = { inspect: async () => { clock.elapsed += 5_000; return { kind: "error" as const, reason: "network" as const }; } };
    let laterRan = 0;
    const tickRepo = { autoCloseApplications: async () => [], expireOffers: async () => [], extendOffers: async () => [] } as unknown as TickRepository;
    const service = createTickService({
      repo: tickRepo,
      deals: new FakeDealRepository(),
      deliverables: new FakeDeliverableRepository(),
      liveCheck: { repo, client, now: slow.now },
      invites: { expirePending: async () => { laterRan += 1; return []; } },
      passes: { reconcile: async () => { laterRan += 1; return { released: 0, failed: 0, ended: 0 }; } },
      clock: { now: () => new Date("2026-12-10T12:00:00.000Z"), elapsedMs: () => clock.elapsed },
      newRequestId: () => "qa",
      batchSize: 200,
    });
    const report = await service.run();
    expect(clock.elapsed).toBeLessThanOrEqual(TICK_BUDGET_MS);
    expect(records.length).toBeLessThan(200);
    expect(laterRan).toBe(2);
    expect(report.steps.filter((s) => s.status === "skipped")).toEqual([]);
  });

  it("a step that finishes inside the budget still checks every post", async () => {
    const slow = slowFailingClient();
    const checked = await runLiveChecks({ repo: new Repo(posts(5)), client: slow.client, now: slow.now }, run);
    expect(checked).toBe(5);
  });
});
