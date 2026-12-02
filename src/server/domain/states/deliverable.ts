import { DELIVERABLE_STATUSES, type DeliverableStatus } from "@/server/domain/enums";
import { applyEvent, defineMachine, type Actor, type Transition } from "@/server/domain/states/machine";

// PRD 10.5.4.
export type DeliverableEvent =
  | "submit_draft"
  | "request_changes"
  | "resubmit_draft"
  | "approve_draft"
  | "log_post"
  | "approve"
  | "approve_on_silence"
  | "request_fix"
  | "resubmit"
  | "reject_on_silence"
  | "lapse_after_founder_cancel"
  | "lapse_auto";

export type DeliverableGuard =
  | "draftLinkRequired"
  // PRD 10.6.3 "Log a post": https, platform host allowlist, disclosure attested when required.
  | "postUrlValid"
  | "disclosureAttestedIfRequired"
  | "fixNotYetRequested"
  | "reviewSilenceLimitElapsed"
  | "fixSilenceLimitElapsed"
  | "dueGraceElapsed"
  | "founderCancelled"
  | "dueLapseLimitElapsed";

const transitions: readonly Transition<DeliverableStatus, DeliverableEvent, DeliverableGuard>[] = [
  {
    event: "submit_draft",
    from: ["pending"],
    to: "draft_submitted",
    actors: ["creator"],
    guards: ["draftLinkRequired"],
    source: "PRD 10.5.4: pending --(require_draft)--> draft_submitted",
  },
  {
    event: "request_changes",
    from: ["draft_submitted"],
    to: "changes_requested",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.4: draft_submitted <--> changes_requested",
  },
  {
    event: "resubmit_draft",
    from: ["changes_requested"],
    to: "draft_submitted",
    actors: ["creator"],
    guards: [],
    source: "PRD 10.5.4: draft_submitted <--> changes_requested",
  },
  {
    event: "approve_draft",
    from: ["draft_submitted"],
    to: "draft_approved",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.4: draft_submitted ... --> draft_approved",
  },
  {
    // The first post starts the measurement window (first_posted_at). The PRD allows
    // posting from `pending` even when a draft link is required (gap G-DELIV-2).
    event: "log_post",
    from: ["pending", "draft_approved"],
    to: "posted",
    actors: ["creator"],
    guards: ["postUrlValid", "disclosureAttestedIfRequired"],
    source: "PRD 10.5.4: pending|draft_approved --post logged--> posted; PRD 10.6.3",
  },
  {
    event: "approve",
    from: ["posted"],
    to: "approved",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.4: posted --founder approves--> approved",
  },
  {
    event: "approve_on_silence",
    from: ["posted"],
    to: "approved",
    actors: ["tick"],
    guards: ["reviewSilenceLimitElapsed"],
    source: "PRD 10.5.4: posted --3 days silence--> approved; tick T5",
  },
  {
    event: "request_fix",
    from: ["posted"],
    to: "fix_requested",
    actors: ["founder"],
    guards: ["fixNotYetRequested"],
    source: "PRD 10.5.4: posted --founder requests fix (once)--> fix_requested",
  },
  {
    event: "resubmit",
    from: ["fix_requested"],
    to: "posted",
    actors: ["creator"],
    guards: [],
    source: "PRD 10.5.4: fix_requested --creator resubmits--> posted",
  },
  {
    event: "reject_on_silence",
    from: ["fix_requested"],
    to: "rejected",
    actors: ["tick"],
    guards: ["fixSilenceLimitElapsed"],
    source: "PRD 10.5.4: fix_requested --3 days--> rejected; tick T6",
  },
  {
    // Effect: creator missed_deadline event.
    event: "lapse_after_founder_cancel",
    from: ["pending", "changes_requested"],
    to: "lapsed",
    actors: ["tick"],
    guards: ["dueGraceElapsed", "founderCancelled"],
    source: "PRD 10.5.4: pending|changes_requested --due + 3 days grace + founder cancel--> lapsed; tick T4",
  },
  {
    event: "lapse_auto",
    from: ["pending", "changes_requested"],
    to: "lapsed",
    actors: ["tick"],
    guards: ["dueLapseLimitElapsed"],
    source: "PRD 10.5.4: pending|changes_requested --+7 days auto--> lapsed; tick T4",
  },
];

export const deliverableMachine = defineMachine({
  name: "deliverable",
  states: DELIVERABLE_STATUSES,
  transitions,
});

export function transitionDeliverable(
  status: string,
  event: DeliverableEvent,
  actor: Actor,
  facts: Partial<Record<DeliverableGuard, boolean>> = {},
) {
  return applyEvent(deliverableMachine, status, event, actor, facts);
}
