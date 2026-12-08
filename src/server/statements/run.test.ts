import { describe, expect, it } from "vitest";
import { LATE_EVENT_GRACE_HOURS } from "@/config/constants";
import { canonical } from "@/server/domain/settlement/canonical";
import type { Metrics, Terms } from "@/server/domain/settlement/types";
import { hashTerms } from "@/server/domain/terms-hash";
import { FakeStatementRunRepository } from "@/server/statements/fake-repository.test-utils";
import { createStatementRun } from "@/server/statements/run";
import type { DueDeal } from "@/server/statements/repository";
import { createHash } from "node:crypto";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SETTLE_AFTER = new Date("2026-12-01T00:00:00.000Z");
const NOW = new Date(SETTLE_AFTER.getTime() + LATE_EVENT_GRACE_HOURS * HOUR);

const terms = (): Terms => ({
  currency: "USD",
  deliverablesTotal: 2,
  baseCents: 20_000,
  totalCapCents: 60_000,
  bonus: { capCents: 30_000, views: { mode: "per_deliverable", minViewsGate: 100, tiers: [{ thresholdViews: 1_000, amountCents: 5_000 }] } },
});

const metrics = (verification: "verified" | "creator_reported", approved = true): Metrics => ({
  deliverables: [
    { deliverableId: "d1", approved, posts: [{ platform: "youtube", views: 5_000, verification }] },
    { deliverableId: "d2", approved, posts: [{ platform: "tiktok", views: 50, verification: "verified" }] },
  ],
  conversions: { verified: 0, creatorReported: 0 },
});

const deal = (id: string, change: Partial<DueDeal> = {}): DueDeal => ({
  id,
  status: "measuring",
  termsSnapshot: terms(),
  termsHash: hashTerms(terms()),
  canonVersion: 1,
  settleAfter: SETTLE_AFTER,
  reviewDeadline: null,
  founderAcceptsReported: null,
  conversionEvent: null,
  ...change,
});

function build() {
  const repo = new FakeStatementRunRepository();
  let n = 0;
  const statements = createStatementRun({ repo, newSettlementId: () => `settlement-${++n}` });
  const input = (now = NOW) => ({ now, limit: 50, requestId: "tick-req" });
  return { repo, statements, input };
}

describe("statement run (T8)", () => {
  it("issues a statement with version 1, the engine's total, and notices to both parties", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("verified"));
    expect(await statements.run("measuring", input())).toEqual({ lapsed: 0, routed: 0, issued: 1, blocked: 0 });
    expect(repo.deals.get("a")?.status).toBe("statement_issued");
    expect(repo.settlements).toHaveLength(1);
    expect(repo.settlements[0]).toMatchObject({ dealId: "a", version: 1, settlementId: "settlement-1", totalCents: 25_000 });
    expect(repo.notices).toEqual(["E-15:deal:a:v1:founder", "E-15:deal:a:v1:creator"]);
    expect(repo.audits).toEqual(["deal.transition:a", "settlement.issue:a"]);
  });

  it("stores the inputs the hash covers", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("verified"));
    await statements.run("measuring", input());
    const stored = repo.settlements[0]?.inputs;
    expect(stored).toEqual({ terms: terms(), metrics: metrics("verified"), decision: { acceptCreatorReported: false } });
    expect(createHash("sha256").update(canonical(stored)).digest("hex")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is idempotent: a second tick issues nothing and writes nothing more", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("verified"));
    await statements.run("measuring", input());
    const second = await statements.run("measuring", input(new Date(NOW.getTime() + 5 * 60_000)));
    expect(second).toEqual({ lapsed: 0, routed: 0, issued: 0, blocked: 0 });
    expect(repo.settlements).toHaveLength(1);
    expect(repo.notices).toHaveLength(2);
  });

  it("does nothing inside the 48-hour late-event grace", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("verified"));
    const early = new Date(SETTLE_AFTER.getTime() + 47 * HOUR);
    expect(await statements.run("measuring", input(early))).toEqual({ lapsed: 0, routed: 0, issued: 0, blocked: 0 });
    expect(repo.deals.get("a")?.status).toBe("measuring");
  });

  it("lapses a deal with no approved deliverable and writes no statement", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("verified", false));
    expect(await statements.run("measuring", input())).toMatchObject({ lapsed: 1, issued: 0 });
    expect(repo.deals.get("a")?.status).toBe("lapsed");
    expect(repo.settlements).toEqual([]);
    expect(repo.notices).toEqual([]);
  });

  it("routes creator-reported items that change the result to founder review with a 3-day deadline and E-14", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("creator_reported"));
    expect(await statements.run("measuring", input())).toMatchObject({ routed: 1, issued: 0 });
    const routed = repo.deals.get("a");
    expect(routed?.status).toBe("awaiting_founder_review");
    expect(routed?.reviewDeadline?.getTime()).toBe(NOW.getTime() + 3 * DAY);
    expect(repo.settlements).toEqual([]);
    expect(repo.notices).toEqual(["E-14:deal:a:v1"]);
  });

  it("blocks a terms hash mismatch (INV-13): no statement, an operator flag, the deal stays measuring, flagged once", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a", { termsSnapshot: { ...terms(), baseCents: 99_999 } }), metrics("verified"));
    expect(await statements.run("measuring", input())).toMatchObject({ blocked: 1, issued: 0 });
    expect(await statements.run("measuring", input())).toMatchObject({ blocked: 0, issued: 0 });
    expect(repo.deals.get("a")?.status).toBe("measuring");
    expect(repo.settlements).toEqual([]);
    expect(repo.flags).toEqual(["a:terms_hash_mismatch"]);
  });

  it("a failing deal does not stop the others, and the failure is thrown after the batch", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("bad"), metrics("verified"));
    repo.add(deal("good"), metrics("verified"));
    repo.failFor.add("bad");
    await expect(statements.run("measuring", input())).rejects.toThrow("boom");
    expect(repo.deals.get("good")?.status).toBe("statement_issued");
    expect(repo.deals.get("bad")?.status).toBe("measuring");
  });
});

describe("statement run (T9)", () => {
  it("issues on silence after the deadline with the decision accept = false recorded", async () => {
    const { repo, statements, input } = build();
    const deadline = new Date(NOW.getTime() + 3 * DAY);
    repo.add(deal("a", { status: "awaiting_founder_review", reviewDeadline: deadline }), metrics("creator_reported"));
    expect(await statements.run("awaiting_founder_review", input(new Date(deadline.getTime() - 1)))).toMatchObject({ issued: 0 });
    expect(await statements.run("awaiting_founder_review", input(deadline))).toMatchObject({ issued: 1 });
    const issued = repo.deals.get("a");
    expect(issued?.status).toBe("statement_issued");
    expect(issued?.founderAcceptsReported).toBe(false);
    expect(repo.settlements[0]).toMatchObject({ totalCents: 20_000, version: 1 });
    expect(repo.settlements[0]?.inputs).toMatchObject({ decision: { acceptCreatorReported: false } });
  });

  it("T8 then T9 in one pass never double-issues: a routed deal waits for its deadline", async () => {
    const { repo, statements, input } = build();
    repo.add(deal("a"), metrics("creator_reported"));
    await statements.run("measuring", input());
    await statements.run("awaiting_founder_review", input());
    expect(repo.deals.get("a")?.status).toBe("awaiting_founder_review");
    const later = new Date(NOW.getTime() + 3 * DAY);
    await statements.run("awaiting_founder_review", input(later));
    await statements.run("awaiting_founder_review", input(later));
    expect(repo.settlements).toHaveLength(1);
    expect(repo.notices.filter((key) => key.startsWith("E-15"))).toHaveLength(2);
  });

  it("blocks a terms hash mismatch at T9 too", async () => {
    const { repo, statements, input } = build();
    repo.add(
      deal("a", { status: "awaiting_founder_review", reviewDeadline: NOW, termsSnapshot: { ...terms(), totalCapCents: 1 } }),
      metrics("creator_reported"),
    );
    expect(await statements.run("awaiting_founder_review", input())).toMatchObject({ blocked: 1, issued: 0 });
    expect(repo.deals.get("a")?.status).toBe("awaiting_founder_review");
  });
});
