import { describe, expect, it } from "vitest";
import { DEAL_STATUSES } from "@/server/domain/enums";
import { DEAL_INITIAL_STATE, dealMachine, transitionDeal } from "@/server/domain/states/deal";
import { describeMachine, type Expected } from "@/server/domain/states/matrix.test-utils";

// Transcribed from PRD 10.5.3, plus measuring -> lapsed from PRD 10.7.2.
const EXPECTED: Expected[] = [
  { event: "confirm", from: ["awaiting_confirmation"], to: "active", actors: ["creator"], guards: ["withinConfirmationWindow"] },
  { event: "expire_unconfirmed", from: ["awaiting_confirmation"], to: "expired_unconfirmed", actors: null, guards: ["confirmationWindowElapsed"] },
  { event: "accept_invite", from: ["invited"], to: "active", actors: ["creator"], guards: [] },
  // US-14 "Creator declines a rebook"; the PRD draws no arrow for it (QA SM-DEF-01).
  { event: "decline_invite", from: ["invited"], to: "cancelled", actors: ["creator"], guards: [] },
  { event: "deliverables_finished", from: ["active"], to: "measuring", actors: ["system"], guards: ["allDeliverablesTerminal"] },
  { event: "route_to_review", from: ["measuring"], to: "awaiting_founder_review", actors: ["tick"], guards: ["settleAfterPassed", "hasApprovedDeliverable", "creatorReportedItemsWouldChangeResult"] },
  { event: "issue_statement", from: ["measuring"], to: "statement_issued", actors: ["tick"], guards: ["settleAfterPassed", "hasApprovedDeliverable", "noCreatorReportedItemsThatChangeResult", "termsHashMatches"] },
  { event: "lapse_no_approved", from: ["measuring"], to: "lapsed", actors: ["tick"], guards: ["settleAfterPassed", "noApprovedDeliverable"] },
  { event: "founder_decides", from: ["awaiting_founder_review"], to: "statement_issued", actors: ["founder"], guards: ["termsHashMatches"] },
  { event: "review_deadline_elapsed", from: ["awaiting_founder_review"], to: "statement_issued", actors: ["tick"], guards: ["reviewDeadlinePassed", "termsHashMatches"] },
  { event: "mark_paid", from: ["statement_issued"], to: "paid_marked", actors: ["founder"], guards: [] },
  { event: "acknowledge", from: ["paid_marked"], to: "completed", actors: ["creator"], guards: ["withinAcknowledgementWindow"] },
  { event: "dispute", from: ["paid_marked"], to: "disputed", actors: ["creator"], guards: ["withinAcknowledgementWindow"] },
  { event: "resolve_dispute_creator", from: ["disputed"], to: "completed", actors: ["creator"], guards: [] },
  { event: "resolve_dispute_founder", from: ["disputed"], to: "completed_unacknowledged", actors: ["founder"], guards: [] },
  { event: "acknowledgement_window_elapsed", from: ["paid_marked"], to: "completed_unacknowledged", actors: ["tick"], guards: ["acknowledgementWindowElapsed"] },
  { event: "cancel", from: ["active"], to: "cancelled", actors: ["founder", "creator"], guards: ["noPostLogged"] },
  { event: "lapse", from: ["active"], to: "lapsed", actors: ["system"], guards: ["allDeliverablesLapsedOrCancelled"] },
];

// The PRD draws no exit from these. completed, cancelled, lapsed and expired_unconfirmed
// are natural ends. disputed (gap G-DEAL-1) and completed_unacknowledged (gap G-DEAL-2)
// are ends only because the PRD is silent about what happens next. disputed now has the two
// PRD 10.5.3 exits (R9, R26); completed and completed_unacknowledged are ends.
describeMachine(dealMachine, EXPECTED, [
  "expired_unconfirmed",
  "completed",
  "completed_unacknowledged",
  "cancelled",
  "lapsed",
]);

describe("deal transitions through the public function", () => {
  it("starts an accepted application in awaiting_confirmation and a rebook invite in invited", () => {
    expect(DEAL_INITIAL_STATE.applicationAccepted).toBe("awaiting_confirmation");
    expect(DEAL_INITIAL_STATE.rebookInvite).toBe("invited");
  });

  it("walks the happy path from confirmation to a completed deal", () => {
    let status: string = DEAL_INITIAL_STATE.applicationAccepted;
    const steps = [
      ["confirm", "creator", { withinConfirmationWindow: true }],
      ["deliverables_finished", "system", { allDeliverablesTerminal: true }],
      [
        "issue_statement",
        "tick",
        {
          settleAfterPassed: true,
          hasApprovedDeliverable: true,
          noCreatorReportedItemsThatChangeResult: true,
          termsHashMatches: true,
        },
      ],
      ["mark_paid", "founder", {}],
      ["acknowledge", "creator", { withinAcknowledgementWindow: true }],
    ] as const;
    for (const [event, actor, facts] of steps) {
      const result = transitionDeal(status, event, actor, facts);
      expect(result.ok, `${event} from ${status}`).toBe(true);
      if (result.ok) status = result.to;
    }
    expect(status).toBe("completed");
  });

  it("goes through founder review when creator-reported numbers would change the result", () => {
    const toReview = transitionDeal("measuring", "route_to_review", "tick", {
      settleAfterPassed: true,
      hasApprovedDeliverable: true,
      creatorReportedItemsWouldChangeResult: true,
    });
    expect(toReview).toMatchObject({ ok: true, to: "awaiting_founder_review" });
    expect(transitionDeal("awaiting_founder_review", "founder_decides", "founder", { termsHashMatches: true })).toMatchObject({
      ok: true,
      to: "statement_issued",
    });
  });

  it("refuses to issue a statement when the terms hash does not match (INV-13)", () => {
    const result = transitionDeal("measuring", "issue_statement", "tick", {
      settleAfterPassed: true,
      hasApprovedDeliverable: true,
      noCreatorReportedItemsThatChangeResult: true,
      termsHashMatches: false,
    });
    expect(result).toMatchObject({ ok: false, reason: "guard_failed", failedGuards: ["termsHashMatches"] });
    const afterReview = transitionDeal("awaiting_founder_review", "review_deadline_elapsed", "tick", {
      reviewDeadlinePassed: true,
      termsHashMatches: false,
    });
    expect(afterReview).toMatchObject({ ok: false, reason: "guard_failed" });
  });

  it("lapses a measured deal with no approved deliverable instead of issuing a statement", () => {
    expect(
      transitionDeal("measuring", "lapse_no_approved", "tick", { settleAfterPassed: true, noApprovedDeliverable: true }),
    ).toMatchObject({ ok: true, to: "lapsed" });
    expect(
      transitionDeal("measuring", "issue_statement", "tick", {
        settleAfterPassed: true,
        hasApprovedDeliverable: false,
        noCreatorReportedItemsThatChangeResult: true,
        termsHashMatches: true,
      }),
    ).toMatchObject({ ok: false, reason: "guard_failed" });
  });

  it("lets either party cancel only before any post", () => {
    expect(transitionDeal("active", "cancel", "founder", { noPostLogged: true })).toMatchObject({ ok: true, to: "cancelled" });
    expect(transitionDeal("active", "cancel", "creator", { noPostLogged: true })).toMatchObject({ ok: true, to: "cancelled" });
    expect(transitionDeal("active", "cancel", "creator", { noPostLogged: false })).toMatchObject({ ok: false, reason: "guard_failed" });
    expect(transitionDeal("active", "cancel", "tick", { noPostLogged: true })).toMatchObject({ ok: false, reason: "actor_not_allowed" });
  });

  it("does not let a creator mark their own payment, or a founder acknowledge it", () => {
    expect(transitionDeal("statement_issued", "mark_paid", "creator")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
    expect(transitionDeal("paid_marked", "acknowledge", "founder", { withinAcknowledgementWindow: true })).toMatchObject({
      ok: false,
      reason: "actor_not_allowed",
    });
  });

  it("closes the acknowledgement window: a creator cannot acknowledge or dispute after it, and the tick can only close it", () => {
    expect(transitionDeal("paid_marked", "acknowledge", "creator", { withinAcknowledgementWindow: false })).toMatchObject({
      ok: false,
      reason: "guard_failed",
    });
    expect(transitionDeal("paid_marked", "dispute", "creator", { withinAcknowledgementWindow: false })).toMatchObject({
      ok: false,
      reason: "guard_failed",
    });
    expect(
      transitionDeal("paid_marked", "acknowledgement_window_elapsed", "tick", { acknowledgementWindowElapsed: true }),
    ).toMatchObject({ ok: true, to: "completed_unacknowledged" });
  });

  it("a disputed deal has exactly the two PRD 10.5.3 exits, each for its own actor", () => {
    for (const event of ["acknowledge", "mark_paid", "cancel", "lapse", "founder_decides"] as const) {
      expect(transitionDeal("disputed", event, "founder", {})).toMatchObject({
        ok: false,
        reason: "no_transition",
        allowed: ["resolve_dispute_creator", "resolve_dispute_founder"],
      });
    }
    expect(transitionDeal("disputed", "resolve_dispute_creator", "creator")).toMatchObject({ ok: true, to: "completed" });
    expect(transitionDeal("disputed", "resolve_dispute_founder", "founder")).toMatchObject({ ok: true, to: "completed_unacknowledged" });
    expect(transitionDeal("disputed", "resolve_dispute_creator", "founder")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
    expect(transitionDeal("disputed", "resolve_dispute_founder", "creator")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
  });

  it("covers every deal status the schema allows", () => {
    expect([...dealMachine.states]).toEqual([...DEAL_STATUSES]);
    expect(DEAL_STATUSES).toHaveLength(13);
  });
});
