import { describe, expect, it } from "vitest";
import { DELIVERABLE_STATUSES } from "@/server/domain/enums";
import { deliverableMachine, transitionDeliverable } from "@/server/domain/states/deliverable";
import { describeMachine, type Expected } from "@/server/domain/states/matrix.test-utils";

// Transcribed from PRD 10.5.4 and the "Log a post" contract in PRD 10.6.3.
const EXPECTED: Expected[] = [
  { event: "submit_draft", from: ["pending"], to: "draft_submitted", actors: ["creator"], guards: ["draftLinkRequired"] },
  { event: "request_changes", from: ["draft_submitted"], to: "changes_requested", actors: ["founder"], guards: [] },
  { event: "resubmit_draft", from: ["changes_requested"], to: "draft_submitted", actors: ["creator"], guards: [] },
  { event: "approve_draft", from: ["draft_submitted"], to: "draft_approved", actors: ["founder"], guards: [] },
  { event: "log_post", from: ["pending", "draft_approved"], to: "posted", actors: ["creator"], guards: ["postUrlValid", "disclosureAttestedIfRequired"] },
  { event: "approve", from: ["posted"], to: "approved", actors: ["founder"], guards: [] },
  { event: "approve_on_silence", from: ["posted"], to: "approved", actors: ["tick"], guards: ["reviewSilenceLimitElapsed"] },
  { event: "request_fix", from: ["posted"], to: "fix_requested", actors: ["founder"], guards: ["fixNotYetRequested"] },
  { event: "resubmit", from: ["fix_requested"], to: "posted", actors: ["creator"], guards: [] },
  { event: "reject_on_silence", from: ["fix_requested"], to: "rejected", actors: ["tick"], guards: ["fixSilenceLimitElapsed"] },
  { event: "lapse_after_founder_cancel", from: ["pending", "changes_requested"], to: "lapsed", actors: ["tick"], guards: ["dueGraceElapsed", "founderCancelled"] },
  { event: "lapse_auto", from: ["pending", "changes_requested"], to: "lapsed", actors: ["tick"], guards: ["dueLapseLimitElapsed"] },
];

// `cancelled` has no inbound transition in the PRD (gap G-DELIV-1), so it is only
// reachable if a later change adds one. It is terminal, like approved, rejected and lapsed.
describeMachine(deliverableMachine, EXPECTED, ["approved", "rejected", "lapsed", "cancelled"]);

describe("deliverable transitions through the public function", () => {
  it("only lets a fix be requested once", () => {
    const first = transitionDeliverable("posted", "request_fix", "founder", { fixNotYetRequested: true });
    expect(first).toMatchObject({ ok: true, to: "fix_requested" });
    const second = transitionDeliverable("posted", "request_fix", "founder", { fixNotYetRequested: false });
    expect(second).toMatchObject({ ok: false, reason: "guard_failed", failedGuards: ["fixNotYetRequested"] });
  });

  it("returns a fixed post to posted, where the founder can approve it", () => {
    expect(transitionDeliverable("fix_requested", "resubmit", "creator")).toMatchObject({ ok: true, to: "posted" });
    expect(transitionDeliverable("posted", "approve", "founder")).toMatchObject({ ok: true, to: "approved" });
  });

  it("requires a valid post URL and a disclosure attestation to log a post", () => {
    expect(
      transitionDeliverable("pending", "log_post", "creator", { postUrlValid: true, disclosureAttestedIfRequired: false }),
    ).toMatchObject({ ok: false, reason: "guard_failed", failedGuards: ["disclosureAttestedIfRequired"] });
    expect(
      transitionDeliverable("draft_approved", "log_post", "creator", { postUrlValid: true, disclosureAttestedIfRequired: true }),
    ).toMatchObject({ ok: true, to: "posted" });
  });

  it("does not lapse a draft that is waiting for founder review (PRD 10.5.4 lists only pending and changes_requested)", () => {
    expect(transitionDeliverable("draft_submitted", "lapse_auto", "tick", { dueLapseLimitElapsed: true })).toMatchObject({
      ok: false,
      reason: "no_transition",
    });
  });

  it("lapses two ways with the same result", () => {
    expect(
      transitionDeliverable("pending", "lapse_after_founder_cancel", "tick", { dueGraceElapsed: true, founderCancelled: true }),
    ).toMatchObject({ ok: true, to: "lapsed" });
    expect(transitionDeliverable("changes_requested", "lapse_auto", "tick", { dueLapseLimitElapsed: true })).toMatchObject({
      ok: true,
      to: "lapsed",
    });
  });

  it("covers every deliverable status the schema allows", () => {
    expect([...deliverableMachine.states]).toEqual([...DELIVERABLE_STATUSES]);
  });
});
