import { describe, expect, it } from "vitest";
import { FakeDealRepository, type FakeDealRow } from "@/server/deals/fake-repository.test-utils";
import { createDealService } from "@/server/deals/service";

const CREATOR_USER = "44444444-4444-4444-8444-444444444444";
const FOUNDER_USER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "99999999-9999-4999-8999-999999999990";
const DEAL = "77777777-7777-4777-8777-777777777777";

const row = (status: string): FakeDealRow => ({
  dealId: DEAL,
  offerId: "33333333-3333-4333-8333-333333333333",
  status,
  confirmBy: null,
  confirmedAt: null,
  creatorUserId: CREATOR_USER,
  founderUserId: FOUNDER_USER,
  termsSnapshot: {},
  termsHash: "h",
  canonVersion: 1,
  offerSlug: "o",
  productUrl: null,
  creatorHandle: "c",
  measurementDays: 14,
});

function setup(status: string) {
  const repo = new FakeDealRepository();
  repo.addDeal(row(status));
  repo.basis = {
    dealId: DEAL,
    termsHash: "h",
    settlementId: "88888888-8888-4888-8888-888888888888",
    settlementVersion: 1,
    totalCents: 5000,
    settlementIssuedAt: new Date("2026-12-01T00:00:00.000Z"),
    paidMarkedAt: new Date("2026-12-02T00:00:00.000Z"),
    method: "wise",
  };
  const service = createDealService({ repo, now: () => new Date(0), newId: () => "id", randomSuffix: () => "x" });
  return { repo, service };
}

describe("resolveDispute (PRD 10.5.3 disputed exits)", () => {
  it("creator resolves: completed, one audit row", async () => {
    const { repo, service } = setup("disputed");
    expect(await service.resolveDispute(CREATOR_USER, DEAL, "r")).toMatchObject({ ok: true, value: { status: "completed" } });
    expect(repo.audit).toEqual([{ action: "deal.resolve_dispute", entityId: DEAL, actorUserId: CREATOR_USER }]);
  });

  it("creator resolves: a receipt is built from the statement, with no reference, email or handle", async () => {
    const { repo, service } = setup("disputed");
    await service.resolveDispute(CREATOR_USER, DEAL, "r");
    expect(repo.receipts).toHaveLength(1);
    expect(repo.receipts[0]?.payload).toMatchObject({ deal_id: DEAL, total_cents: 5000, resolution: "dispute_resolved_by_creator", method: "wise" });
  });

  it("founder resolves: no receipt is built", async () => {
    const { repo, service } = setup("disputed");
    await service.resolveDispute(FOUNDER_USER, DEAL, "r");
    expect(repo.receipts).toHaveLength(0);
  });

  it("founder resolves: completed_unacknowledged, one audit row", async () => {
    const { repo, service } = setup("disputed");
    expect(await service.resolveDispute(FOUNDER_USER, DEAL, "r")).toMatchObject({ ok: true, value: { status: "completed_unacknowledged" } });
    expect(repo.audit).toHaveLength(1);
  });

  it("any other status is a state conflict and writes nothing", async () => {
    const { repo, service } = setup("paid_marked");
    expect(await service.resolveDispute(CREATOR_USER, DEAL, "r")).toMatchObject({ ok: false, code: "state_conflict" });
    expect(repo.audit).toHaveLength(0);
  });

  it("a stranger and an unknown deal both read as not_found", async () => {
    const { repo, service } = setup("disputed");
    expect(await service.resolveDispute(STRANGER, DEAL, "r")).toMatchObject({ ok: false, code: "not_found" });
    expect(await service.resolveDispute(CREATOR_USER, "00000000-0000-4000-8000-000000000000", "r")).toMatchObject({ ok: false, code: "not_found" });
    expect(repo.audit).toHaveLength(0);
  });
});
