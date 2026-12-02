import { PAYMENT_CONFIRMATION_KINDS } from "@/server/domain/enums";
import { applyEvent, defineMachine, type Actor, type Transition } from "@/server/domain/states/machine";

// PRD 10.5.5. `settlements` has no status column: statement state is derived from the
// latest payment_confirmations row. States are therefore only values the PRD names:
// `awaiting_payment` (PRD 10.6.3, payment.state) and the four confirmation kinds.
export const PAYMENT_STATEMENT_STATES = ["awaiting_payment", ...PAYMENT_CONFIRMATION_KINDS] as const;
export type PaymentStatementState = (typeof PAYMENT_STATEMENT_STATES)[number];

export type PaymentStatementEvent =
  | "mark_paid"
  | "acknowledge"
  | "dispute"
  | "acknowledgement_window_elapsed";

export type PaymentStatementGuard = "withinAcknowledgementWindow" | "acknowledgementWindowElapsed";

// The state a statement is in before any confirmation row exists, and the state implied
// by the latest row. Pure derivation; callers pass the latest row's `kind` or nothing.
export function derivePaymentStatementState(
  latestConfirmationKind: (typeof PAYMENT_CONFIRMATION_KINDS)[number] | null,
): PaymentStatementState {
  return latestConfirmationKind ?? "awaiting_payment";
}

// "Founder may revise ONCE with a reason -> v2 supersedes v1 -> creator must acknowledge
// v2" is deliberately not a transition here. The PRD does not say from which state a
// revision is allowed or which state follows it (gap G-STMT-1, OQ-39).
const transitions: readonly Transition<
  PaymentStatementState,
  PaymentStatementEvent,
  PaymentStatementGuard
>[] = [
  {
    // Mirrors deal statement_issued -> paid_marked.
    event: "mark_paid",
    from: ["awaiting_payment"],
    to: "founder_marked_paid",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.5: settlement v1 issued -> founder marks paid",
  },
  {
    // Mirrors deal paid_marked -> completed.
    event: "acknowledge",
    from: ["founder_marked_paid"],
    to: "creator_acknowledged",
    actors: ["creator"],
    guards: ["withinAcknowledgementWindow"],
    source: "PRD 10.5.5: founder marks paid -> creator acknowledges",
  },
  {
    // Mirrors deal paid_marked -> disputed.
    event: "dispute",
    from: ["founder_marked_paid"],
    to: "creator_disputed",
    actors: ["creator"],
    guards: ["withinAcknowledgementWindow"],
    source: "PRD 10.5.5: founder marks paid -> creator disputes",
  },
  {
    // Mirrors deal paid_marked -> completed_unacknowledged.
    event: "acknowledgement_window_elapsed",
    from: ["founder_marked_paid"],
    to: "auto_unacknowledged",
    actors: ["tick"],
    guards: ["acknowledgementWindowElapsed"],
    source: "PRD 10.5.5: founder marks paid -> silence (7 days); tick T11",
  },
];

export const paymentStatementMachine = defineMachine({
  name: "payment_statement",
  states: PAYMENT_STATEMENT_STATES,
  transitions,
});

export function transitionPaymentStatement(
  state: string,
  event: PaymentStatementEvent,
  actor: Actor,
  facts: Partial<Record<PaymentStatementGuard, boolean>> = {},
) {
  return applyEvent(paymentStatementMachine, state, event, actor, facts);
}
