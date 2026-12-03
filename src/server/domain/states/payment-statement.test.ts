import { describe, expect, it } from "vitest";
import { PAYMENT_CONFIRMATION_KINDS } from "@/server/domain/enums";
import { transitionDeal } from "@/server/domain/states/deal";
import { describeMachine, type Expected } from "@/server/domain/states/matrix.test-utils";
import {
  PAYMENT_STATEMENT_STATES,
  derivePaymentStatementState,
  paymentStatementMachine,
  transitionPaymentStatement,
} from "@/server/domain/states/payment-statement";

// Transcribed from PRD 10.5.5 and the confirmation kinds of PRD 10.4.2. The revise
// flow is absent on purpose: the PRD does not say from which state it may start.
const EXPECTED: Expected[] = [
  { event: "mark_paid", from: ["awaiting_payment"], to: "founder_marked_paid", actors: ["founder"], guards: [] },
  { event: "acknowledge", from: ["founder_marked_paid"], to: "creator_acknowledged", actors: ["creator"], guards: ["withinAcknowledgementWindow"] },
  { event: "dispute", from: ["founder_marked_paid"], to: "creator_disputed", actors: ["creator"], guards: ["withinAcknowledgementWindow"] },
  { event: "acknowledgement_window_elapsed", from: ["founder_marked_paid"], to: "auto_unacknowledged", actors: ["tick"], guards: ["acknowledgementWindowElapsed"] },
];

describeMachine(paymentStatementMachine, EXPECTED, ["creator_acknowledged", "creator_disputed", "auto_unacknowledged"]);

describe("payment statement state", () => {
  it("is awaiting_payment until a confirmation row exists, then follows the latest row", () => {
    expect(derivePaymentStatementState(null)).toBe("awaiting_payment");
    for (const kind of PAYMENT_CONFIRMATION_KINDS) expect(derivePaymentStatementState(kind)).toBe(kind);
  });

  it("uses only the PRD's own words for its states", () => {
    expect([...PAYMENT_STATEMENT_STATES]).toEqual(["awaiting_payment", ...PAYMENT_CONFIRMATION_KINDS]);
  });

  it("has no revise event, because the PRD does not define its source or target state", () => {
    const result = transitionPaymentStatement("founder_marked_paid", "revise" as never, "founder");
    expect(result).toMatchObject({ ok: false, reason: "unknown_event" });
  });

  it("agrees with the deal machine on the payment steps they share", () => {
    const pairs = [
      { event: "mark_paid", dealFrom: "statement_issued", dealTo: "paid_marked", stmtFrom: "awaiting_payment", actor: "founder" },
      { event: "acknowledge", dealFrom: "paid_marked", dealTo: "completed", stmtFrom: "founder_marked_paid", actor: "creator" },
      { event: "dispute", dealFrom: "paid_marked", dealTo: "disputed", stmtFrom: "founder_marked_paid", actor: "creator" },
      {
        event: "acknowledgement_window_elapsed",
        dealFrom: "paid_marked",
        dealTo: "completed_unacknowledged",
        stmtFrom: "founder_marked_paid",
        actor: "tick",
      },
    ] as const;
    const facts = { withinAcknowledgementWindow: true, acknowledgementWindowElapsed: true };
    for (const pair of pairs) {
      const deal = transitionDeal(pair.dealFrom, pair.event, pair.actor, facts);
      const statement = transitionPaymentStatement(pair.stmtFrom, pair.event, pair.actor, facts);
      expect(deal, `deal ${pair.event}`).toMatchObject({ ok: true, to: pair.dealTo });
      expect(statement.ok, `statement ${pair.event}`).toBe(true);
    }
  });

  it("records a dispute only inside the acknowledgement window", () => {
    expect(
      transitionPaymentStatement("founder_marked_paid", "dispute", "creator", { withinAcknowledgementWindow: true }),
    ).toMatchObject({ ok: true, to: "creator_disputed" });
    expect(
      transitionPaymentStatement("founder_marked_paid", "dispute", "creator", { withinAcknowledgementWindow: false }),
    ).toMatchObject({ ok: false, reason: "guard_failed" });
  });
});
