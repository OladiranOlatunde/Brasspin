import { PAYMENT_OVERDUE_DAYS, PAYMENT_REMINDER_DAYS } from "@/config/constants";

// Tick T10 (PRD 10.5.3, C-12, C-13): a deal still `statement_issued` (unpaid) gets a reminder to the
// founder 7 days after the statement was issued, and at 14 days a `payment_overdue` reliability event
// (an event only, never a suspension) with an overdue notice. Neither changes the deal's status.
// The clock starts at the latest settlement's `issued_at`.

export type PaymentStage = "reminder" | "overdue";

export type PaymentStageChange = {
  stage: PaymentStage;
  // The deal status the stage applies to (from the deal machine, never typed in the step).
  dealStatus: string;
  // Statements issued at or before this are due.
  issuedBefore: Date;
  now: Date;
  limit: number;
  requestId: string;
};

export interface PaymentReminderRepository {
  // One SQL statement. Locks due deals (SKIP LOCKED), then writes the notice, and for `overdue` the
  // reliability event, and the audit row, each only when the notice key is new. Returns the deal ids
  // acted on; a repeat, or an overlapping tick, returns none.
  apply(change: PaymentStageChange): Promise<string[]>;
}

const DAY_MS = 86_400_000;

export function createPaymentReminders(deps: { repo: PaymentReminderRepository }) {
  async function run(stage: PaymentStage, dealStatus: string, input: { now: Date; limit: number; requestId: string }): Promise<number> {
    const days = stage === "reminder" ? PAYMENT_REMINDER_DAYS : PAYMENT_OVERDUE_DAYS;
    const ids = await deps.repo.apply({ stage, dealStatus, issuedBefore: new Date(input.now.getTime() - days * DAY_MS), ...input });
    return ids.length;
  }
  return { run };
}

export type PaymentReminders = ReturnType<typeof createPaymentReminders>;
