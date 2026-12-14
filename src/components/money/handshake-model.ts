import { parseMoneyInput } from "@/components/money/currency";
import { DISPUTE_NOTE_MAX, REFERENCE_MAX, REVISION_REASON_MAX, type MarkPaidInput, type PaymentMethod, type StatementRead, type StatementVersion } from "./contract";
import { parseUsdInput } from "@/lib/money";

// Pure rules of the money screens. Amounts are integer cents; nothing here uses a float.

const CONTROL_AND_FORMAT = /[\p{Cc}\p{Cf}]/gu;

// The reference as the server will keep it: trimmed, control characters stripped (founder ruling 3).
export function cleanReference(value: string): string {
  return value.replace(CONTROL_AND_FORMAT, "").trim();
}

export type MarkPaidDraft = { method: PaymentMethod; reference: string; amountText: string; paidOutside: boolean };
export type MarkPaidErrors = { reference?: true; amount?: true; confirm?: true };

// Step one of mark paid. Returns the errors, or the input that step two reviews.
export function checkMarkPaid(draft: MarkPaidDraft): { ok: true; input: MarkPaidInput } | { ok: false; errors: MarkPaidErrors } {
  const errors: MarkPaidErrors = {};
  const reference = cleanReference(draft.reference);
  const amount = parseMoneyInput(draft.amountText);
  const referenceLength = [...reference].length;
  if (referenceLength < 1 || referenceLength > REFERENCE_MAX) errors.reference = true;
  if (amount === null || amount <= 0) errors.amount = true;
  if (!draft.paidOutside) errors.confirm = true;
  if (errors.reference || errors.amount || errors.confirm || amount === null) return { ok: false, errors };
  return { ok: true, input: { amount_cents: amount, method: draft.method, reference } };
}

// Step two: the amount typed back must be the amount marked, to the cent. A typed-back "750" matches 75000 cents.
export function typedBackMatches(typed: string, markedCents: number): boolean {
  const cents = parseMoneyInput(typed);
  return cents !== null && cents === markedCents;
}

export const currentVersion = (data: StatementRead): StatementVersion | null => data.versions.at(-1) ?? null;

// The creator has to acknowledge the newest version; an older acknowledgement does not cover it (PRD US-11, R14).
export function needsAcknowledgement(data: StatementRead): boolean {
  const current = currentVersion(data);
  return current !== null && (data.status === "statement_issued" || data.status === "paid_marked") && data.acknowledged_version !== current.version;
}

export function canRevise(data: StatementRead): boolean {
  return (data.acknowledged_version === null || data.acknowledged_version === undefined) && data.status === "statement_issued" && data.versions.length > 0;
}

export function checkRevision(reason: string, adjustmentText: string): { ok: true; reason: string; adjustment_cents: number } | { ok: false } {
  const text = reason.trim();
  const cents = parseUsdInput(adjustmentText.trim() === "" ? "0" : adjustmentText.trim());
  if (text.length < 1 || text.length > REVISION_REASON_MAX || cents === null) return { ok: false };
  return { ok: true, reason: text, adjustment_cents: cents };
}

export const noteTooLong = (note: string): boolean => [...note].length > DISPUTE_NOTE_MAX;
