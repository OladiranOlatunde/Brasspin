import { DEAL_STATUSES, type DealStatus } from "@/server/domain/enums";
import { applyEvent, defineMachine, type Actor, type Transition } from "@/server/domain/states/machine";

// PRD 10.5.3, plus the one deal transition PRD 10.7.2 adds (measuring -> lapsed).
export type DealEvent =
  | "confirm"
  | "expire_unconfirmed"
  | "accept_invite"
  | "decline_invite"
  | "deliverables_finished"
  | "route_to_review"
  | "issue_statement"
  | "lapse_no_approved"
  | "founder_decides"
  | "review_deadline_elapsed"
  | "mark_paid"
  | "acknowledge"
  | "dispute"
  | "resolve_dispute_creator"
  | "resolve_dispute_founder"
  | "acknowledgement_window_elapsed"
  | "cancel"
  | "lapse";

export type DealGuard =
  | "withinConfirmationWindow"
  | "confirmationWindowElapsed"
  | "allDeliverablesTerminal"
  | "settleAfterPassed"
  | "hasApprovedDeliverable"
  | "noApprovedDeliverable"
  | "creatorReportedItemsWouldChangeResult"
  | "noCreatorReportedItemsThatChangeResult"
  // INV-13: the hash of terms_snapshot equals terms_hash.
  | "termsHashMatches"
  | "reviewDeadlinePassed"
  | "withinAcknowledgementWindow"
  | "acknowledgementWindowElapsed"
  | "noPostLogged"
  | "allDeliverablesLapsedOrCancelled";

// How a deal first comes into existence. Creation is not a transition from a prior
// status. Note the database default is still `active` (OQ-36), so the code that
// inserts a deal must set one of these explicitly.
export const DEAL_INITIAL_STATE = {
  applicationAccepted: "awaiting_confirmation",
  // ADR-038 (proposed): a creator who accepts an invitation goes through the same confirmation (R22).
  inviteAccepted: "awaiting_confirmation",
  rebookInvite: "invited",
} as const satisfies Record<string, DealStatus>;

const transitions: readonly Transition<DealStatus, DealEvent, DealGuard>[] = [
  {
    event: "confirm",
    from: ["awaiting_confirmation"],
    to: "active",
    actors: ["creator"],
    guards: ["withinConfirmationWindow"],
    source: "PRD 10.5.3: awaiting_confirmation --creator confirms within 72 h (C-53)--> active",
  },
  {
    // The PRD says only "72 h" and the data model calls the actor "Timer". No tick step
    // is listed for it (gap G-DEAL-5). Effect: the slot reopens; no reliability event.
    event: "expire_unconfirmed",
    from: ["awaiting_confirmation"],
    to: "expired_unconfirmed",
    actors: null,
    guards: ["confirmationWindowElapsed"],
    source: "PRD 10.5.3: awaiting_confirmation --72 h--> expired_unconfirmed",
  },
  {
    event: "accept_invite",
    from: ["invited"],
    to: "active",
    actors: ["creator"],
    guards: [],
    source: "PRD 10.5.3: (invited) --creator accepts--> active (free rebooks only)",
  },
  {
    // US-14 "Creator declines a rebook" and PRD 10.6.2 `decline-invite`. The PRD draws no arrow
    // for it (QA SM-DEF-01), so the destination is the one state that fits: `cancelled`. An invite
    // that expires is a different, unspecified case (SM-GAP-06).
    event: "decline_invite",
    from: ["invited"],
    to: "cancelled",
    actors: ["creator"],
    guards: [],
    source: "US-14 'Creator declines a rebook'; PRD 10.6.2 decline-invite",
  },
  {
    event: "deliverables_finished",
    from: ["active"],
    to: "measuring",
    actors: ["system"],
    guards: ["allDeliverablesTerminal"],
    source: "PRD 10.5.3: active --all deliverables terminal--> measuring",
  },
  {
    event: "route_to_review",
    from: ["measuring"],
    to: "awaiting_founder_review",
    actors: ["tick"],
    guards: ["settleAfterPassed", "hasApprovedDeliverable", "creatorReportedItemsWouldChangeResult"],
    source: "PRD 10.5.3 and 10.7.2: measuring --settle_after passed, creator-reported items--> awaiting_founder_review; tick T8",
  },
  {
    event: "issue_statement",
    from: ["measuring"],
    to: "statement_issued",
    actors: ["tick"],
    guards: [
      "settleAfterPassed",
      "hasApprovedDeliverable",
      "noCreatorReportedItemsThatChangeResult",
      "termsHashMatches",
    ],
    source: "PRD 10.5.3 and 10.7.2: measuring --settle_after passed, no creator-reported items--> statement_issued; tick T8; INV-13",
  },
  {
    // PRD 10.7.2 only: "any deliverable approved? no -> deal.lapsed (no statement)".
    // It overlaps the active -> lapsed row of 10.5.3 (gap G-DEAL-6).
    event: "lapse_no_approved",
    from: ["measuring"],
    to: "lapsed",
    actors: ["tick"],
    guards: ["settleAfterPassed", "noApprovedDeliverable"],
    source: "PRD 10.7.2: START --settle_after, no deliverable approved--> deal.lapsed (no statement); tick T8",
  },
  {
    event: "founder_decides",
    from: ["awaiting_founder_review"],
    to: "statement_issued",
    actors: ["founder"],
    guards: ["termsHashMatches"],
    source: "PRD 10.5.3: awaiting_founder_review --decision--> statement_issued; INV-13",
  },
  {
    // On silence the decision is accept = false (PRD 10.7.2, tick T9).
    event: "review_deadline_elapsed",
    from: ["awaiting_founder_review"],
    to: "statement_issued",
    actors: ["tick"],
    guards: ["reviewDeadlinePassed", "termsHashMatches"],
    source: "PRD 10.5.3: awaiting_founder_review --3 days--> statement_issued; tick T9; INV-13",
  },
  {
    event: "mark_paid",
    from: ["statement_issued"],
    to: "paid_marked",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.3: statement_issued --founder marks paid--> paid_marked",
  },
  {
    // Effect: a receipt is created.
    event: "acknowledge",
    from: ["paid_marked"],
    to: "completed",
    actors: ["creator"],
    guards: ["withinAcknowledgementWindow"],
    source: "PRD 10.5.3: paid_marked --creator acknowledges--> completed (receipt created)",
  },
  {
    event: "dispute",
    from: ["paid_marked"],
    to: "disputed",
    actors: ["creator"],
    guards: ["withinAcknowledgementWindow"],
    source: "PRD 10.5.3: paid_marked --creator disputes--> disputed",
  },
  {
    // R9, R26, ADR-010, ADR-027. The applier is the deals repository resolveDispute, which writes the audit row.
    event: "resolve_dispute_creator",
    from: ["disputed"],
    to: "completed",
    actors: ["creator"],
    guards: [],
    source: "PRD 10.5.3: disputed --creator resolves--> completed (R9, R26; writes an audit row)",
  },
  {
    event: "resolve_dispute_founder",
    from: ["disputed"],
    to: "completed_unacknowledged",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.3: disputed --founder resolves--> completed_unacknowledged (R9, R26; writes an audit row)",
  },
  {
    event: "acknowledgement_window_elapsed",
    from: ["paid_marked"],
    to: "completed_unacknowledged",
    actors: ["tick"],
    guards: ["acknowledgementWindowElapsed"],
    source: "PRD 10.5.3: paid_marked --7 days--> completed_unacknowledged; tick T11",
  },
  {
    event: "cancel",
    from: ["active"],
    to: "cancelled",
    actors: ["founder", "creator"],
    guards: ["noPostLogged"],
    source: "PRD 10.5.3: active --cancel (either, before any post)--> cancelled",
  },
  {
    event: "lapse",
    from: ["active"],
    to: "lapsed",
    actors: ["system"],
    guards: ["allDeliverablesLapsedOrCancelled"],
    source: "PRD 10.5.3: active --all deliverables lapsed/cancelled--> lapsed",
  },
];

export const dealMachine = defineMachine({
  name: "deal",
  states: DEAL_STATUSES,
  transitions,
});

export function transitionDeal(
  status: string,
  event: DealEvent,
  actor: Actor,
  facts: Partial<Record<DealGuard, boolean>> = {},
) {
  return applyEvent(dealMachine, status, event, actor, facts);
}
