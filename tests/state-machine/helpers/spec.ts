/**
 * The state machines as the PRD defines them, restated as data for tests.
 * Source of every row: docs/architecture/data-model.md section 5 (which restates PRD section 10.5) and the PRD user
 * stories named in `source`. Nothing here is invented: a pair the PRD does not list and does not call out as unspecified
 * is forbidden; a pair that data-model.md lists under "Not specified by the PRD" is `silent` and is never asserted.
 *
 * Guard context keys (`context`) are a QA proposal for the facts a transition function needs. They are not in the PRD.
 * The backend lane may rename them; the adapter in ./adapter.ts is the one place that maps them.
 */

export type MachineName = "offer" | "application" | "deal" | "deliverable" | "payment";
export type Actor = "founder" | "creator" | "system" | "operator";
export type Context = Record<string, string | number | boolean>;

export const ACTORS: readonly Actor[] = ["founder", "creator", "system", "operator"];

export interface AllowedTransition {
  from: string;
  to: string;
  /** "unspecified" when the PRD names no actor; no wrong-actor test is generated for it. */
  actors: readonly Actor[] | "unspecified";
  /** Guard facts that make the transition valid. */
  context: Context;
  source: string;
}

export interface SilentTransition {
  from: string;
  /** "*" means every other state. */
  to: string;
  gap: string;
}

export interface GuardRejection {
  name: string;
  from: string;
  to: string;
  actor: Actor;
  context: Context;
  /** 409 state_conflict for a state or timing guard, 422 validation_error for bad input (PRD 10.6.1). */
  code: "state_conflict" | "validation_error";
  source: string;
}

export interface MachineSpec {
  name: MachineName;
  states: readonly string[];
  initial: readonly string[];
  allowed: readonly AllowedTransition[];
  silent: readonly SilentTransition[];
  guardRejections: readonly GuardRejection[];
}

const t = (
  from: string,
  to: string,
  actors: AllowedTransition["actors"],
  source: string,
  context: Context = {},
): AllowedTransition => ({ from, to, actors, context, source });

const offer: MachineSpec = {
  name: "offer",
  states: ["draft", "pending_payment", "live", "paused", "filled", "expired", "closed"],
  initial: ["draft"],
  allowed: [
    t("draft", "live", ["founder"], "data-model 5.1; US-01, US-02", { termsValid: true, freeSlotAvailable: true, conversionSourceVerified: true }),
    t("draft", "pending_payment", ["founder"], "data-model 5.1; US-02", { termsValid: true, freeSlotAvailable: false }),
    t("pending_payment", "live", ["system"], "data-model 5.1 (webhook)", { signatureValid: true, paidAmountCents: 3900 }),
    t("pending_payment", "draft", ["system"], "data-model 5.1 (T14, C-33)", { daysPending: 8 }),
    t("live", "paused", ["founder", "operator", "system"], "data-model 5.1 (founder, operator, refund)"),
    t("paused", "live", "unspecified", "data-model 5.1 (resume; actor not stated)"),
    t("live", "filled", ["system"], "data-model 5.1", { slotsFilled: 2, slotsTotal: 2 }),
    t("live", "expired", ["system"], "data-model 5.1 (T13)", { listingEnded: true, applications: 1, extensionUsed: false }),
    t("filled", "expired", ["system"], "data-model 5.1 (T13)", { listingEnded: true, applications: 1, extensionUsed: false }),
    t("live", "closed", ["founder"], "data-model 5.1"),
    t("paused", "closed", ["founder"], "data-model 5.1"),
    t("filled", "closed", ["founder"], "data-model 5.1"),
  ],
  silent: [
    { from: "expired", to: "*", gap: "SM-GAP-01" },
    { from: "closed", to: "*", gap: "SM-GAP-01" },
    { from: "filled", to: "live", gap: "SM-GAP-02" },
  ],
  guardRejections: [
    { name: "publish with invalid terms", from: "draft", to: "live", actor: "founder", context: { termsValid: false, freeSlotAvailable: true }, code: "validation_error", source: "data-model 5.1 guard validateTerms ok" },
    { name: "publish for free when no free slot is left (must go to checkout)", from: "draft", to: "live", actor: "founder", context: { termsValid: true, freeSlotAvailable: false }, code: "state_conflict", source: "data-model 5.1; US-02" },
    { name: "go to checkout while a free slot is available", from: "draft", to: "pending_payment", actor: "founder", context: { termsValid: true, freeSlotAvailable: true }, code: "state_conflict", source: "data-model 5.1 (no free slot)" },
    { name: "publish with a conversion ladder and no verified source", from: "draft", to: "live", actor: "founder", context: { termsValid: true, freeSlotAvailable: true, conversionSourceVerified: false }, code: "state_conflict", source: "US-01 edge case; data-model 5.1 (pixel verified if conversion bonus)" },
    { name: "webhook with a bad signature activates the offer", from: "pending_payment", to: "live", actor: "system", context: { signatureValid: false, paidAmountCents: 3900 }, code: "state_conflict", source: "data-model 5.1 (event verified)" },
    { name: "webhook with the wrong amount activates the offer", from: "pending_payment", to: "live", actor: "system", context: { signatureValid: true, paidAmountCents: 3800 }, code: "state_conflict", source: "data-model 5.1 (amount = 3900)" },
    { name: "checkout expires before 7 days", from: "pending_payment", to: "draft", actor: "system", context: { daysPending: 6 }, code: "state_conflict", source: "data-model 5.1 (older than 7 days, C-33)" },
    { name: "fills while slots remain", from: "live", to: "filled", actor: "system", context: { slotsFilled: 1, slotsTotal: 2 }, code: "state_conflict", source: "data-model 5.1 (slots_filled = slots_total)" },
    { name: "expires before the listing end", from: "live", to: "expired", actor: "system", context: { listingEnded: false, applications: 1, extensionUsed: false }, code: "state_conflict", source: "data-model 5.1 (T13)" },
    { name: "expires with zero applications and the free extension unused (must extend)", from: "live", to: "expired", actor: "system", context: { listingEnded: true, applications: 0, extensionUsed: false }, code: "state_conflict", source: "data-model 5.1 (T13); US-15" },
  ],
};

const application: MachineSpec = {
  name: "application",
  states: ["submitted", "accepted", "declined", "withdrawn", "auto_closed"],
  initial: ["submitted"],
  allowed: [
    t("submitted", "accepted", ["founder"], "data-model 5.2; US-05", { slotsFilled: 0, slotsTotal: 2, promoCodeInUse: false }),
    t("submitted", "declined", ["founder"], "data-model 5.2; US-05"),
    t("submitted", "withdrawn", ["creator"], "data-model 5.2; US-05"),
    t("submitted", "auto_closed", ["system"], "data-model 5.2 (T1, C-05)", { daysSubmitted: 8 }),
  ],
  silent: [],
  guardRejections: [
    { name: "accept when all slots are filled", from: "submitted", to: "accepted", actor: "founder", context: { slotsFilled: 2, slotsTotal: 2, promoCodeInUse: false }, code: "state_conflict", source: "US-05 'Slots are respected'" },
    { name: "accept with a promo code already used on another deal", from: "submitted", to: "accepted", actor: "founder", context: { slotsFilled: 0, slotsTotal: 2, promoCodeInUse: true }, code: "state_conflict", source: "US-05 edge case; IR-18 (409)" },
    { name: "auto-close before 7 days", from: "submitted", to: "auto_closed", actor: "system", context: { daysSubmitted: 6 }, code: "state_conflict", source: "data-model 5.2 (C-05)" },
  ],
};

const deal: MachineSpec = {
  name: "deal",
  states: [
    "invited",
    "awaiting_confirmation",
    "expired_unconfirmed",
    "active",
    "measuring",
    "awaiting_founder_review",
    "statement_issued",
    "paid_marked",
    "completed",
    "completed_unacknowledged",
    "disputed",
    "cancelled",
    "lapsed",
  ],
  initial: ["invited", "awaiting_confirmation"],
  allowed: [
    t("awaiting_confirmation", "active", ["creator"], "data-model 5.3 (C-53); US-05", { hoursSinceAccepted: 10 }),
    t("awaiting_confirmation", "expired_unconfirmed", ["system"], "data-model 5.3 (72 h, C-53)", { hoursSinceAccepted: 73 }),
    t("invited", "active", ["creator"], "data-model 5.3 (free rebooks only, D-07); US-14"),
    t("invited", "cancelled", ["creator"], "US-14 'Creator declines a rebook'; PRD 10.6.2 decline-invite"),
    t("active", "measuring", ["system"], "data-model 5.3", { allDeliverablesTerminal: true }),
    t("measuring", "awaiting_founder_review", ["system"], "data-model 5.3 (T8)", { settleAfterPassed: true, creatorReportedChangesResult: true }),
    t("measuring", "statement_issued", ["system"], "data-model 5.3 (T8, INV-13)", { settleAfterPassed: true, creatorReportedChangesResult: false, termsHashMatches: true }),
    t("awaiting_founder_review", "statement_issued", ["founder", "system"], "data-model 5.3 (decision or T9, C-10)", { termsHashMatches: true }),
    t("statement_issued", "paid_marked", ["founder"], "data-model 5.3; US-11"),
    t("paid_marked", "completed", ["creator"], "data-model 5.3 (C-11); US-11", { daysSincePaidMarked: 2 }),
    t("paid_marked", "disputed", ["creator"], "data-model 5.3 (C-11); US-11", { daysSincePaidMarked: 2 }),
    t("paid_marked", "completed_unacknowledged", ["system"], "data-model 5.3 (T11)", { daysSincePaidMarked: 8 }),
    t("active", "cancelled", ["founder", "creator"], "data-model 5.3 (either party, before any post)", { anyPostLogged: false }),
    t("active", "lapsed", ["system"], "data-model 5.3", { allDeliverablesLapsedOrCancelled: true }),
    t("measuring", "lapsed", ["system"], "data-model 5.3 (T8; PRD 10.7.2)", { settleAfterPassed: true, anyDeliverableApproved: false }),
  ],
  silent: [
    { from: "disputed", to: "*", gap: "SM-GAP-03" },
    { from: "completed_unacknowledged", to: "completed", gap: "SM-GAP-04" },
    { from: "awaiting_confirmation", to: "cancelled", gap: "SM-GAP-05" },
  ],
  guardRejections: [
    { name: "creator confirms after the 72 h window", from: "awaiting_confirmation", to: "active", actor: "creator", context: { hoursSinceAccepted: 73 }, code: "state_conflict", source: "US-05 (C-53)" },
    { name: "terms expire before 72 h", from: "awaiting_confirmation", to: "expired_unconfirmed", actor: "system", context: { hoursSinceAccepted: 71 }, code: "state_conflict", source: "data-model 5.3 (C-53)" },
    { name: "start measuring while a deliverable is not terminal", from: "active", to: "measuring", actor: "system", context: { allDeliverablesTerminal: false }, code: "state_conflict", source: "data-model 5.3" },
    { name: "cancel after a post was logged", from: "active", to: "cancelled", actor: "founder", context: { anyPostLogged: true }, code: "state_conflict", source: "data-model 5.3 (only before any post); US-05 edge case" },
    { name: "creator cancels after a post was logged", from: "active", to: "cancelled", actor: "creator", context: { anyPostLogged: true }, code: "state_conflict", source: "data-model 5.3" },
    { name: "issue a statement straight from measuring when creator-reported items change the result", from: "measuring", to: "statement_issued", actor: "system", context: { settleAfterPassed: true, creatorReportedChangesResult: true, termsHashMatches: true }, code: "state_conflict", source: "PRD 10.7.2; data-model 5.3" },
    { name: "go to founder review when no creator-reported item changes the result", from: "measuring", to: "awaiting_founder_review", actor: "system", context: { settleAfterPassed: true, creatorReportedChangesResult: false }, code: "state_conflict", source: "data-model 5.3 (T8)" },
    { name: "settle before settle_after", from: "measuring", to: "statement_issued", actor: "system", context: { settleAfterPassed: false, creatorReportedChangesResult: false, termsHashMatches: true }, code: "state_conflict", source: "data-model 5.3 (T8)" },
    { name: "issue a statement when the terms hash does not match (INV-13)", from: "measuring", to: "statement_issued", actor: "system", context: { settleAfterPassed: true, creatorReportedChangesResult: false, termsHashMatches: false }, code: "state_conflict", source: "INV-13; PRD 10.7.4 rule 6" },
    { name: "issue a statement from review when the terms hash does not match (INV-13)", from: "awaiting_founder_review", to: "statement_issued", actor: "founder", context: { termsHashMatches: false }, code: "state_conflict", source: "INV-13" },
    { name: "lapse from measuring while a deliverable is approved", from: "measuring", to: "lapsed", actor: "system", context: { settleAfterPassed: true, anyDeliverableApproved: true }, code: "state_conflict", source: "PRD 10.7.2 (any deliverable approved? no -> lapsed)" },
    { name: "mark silence as unacknowledged before 7 days", from: "paid_marked", to: "completed_unacknowledged", actor: "system", context: { daysSincePaidMarked: 6 }, code: "state_conflict", source: "data-model 5.3 (T11, C-11)" },
  ],
};

const deliverable: MachineSpec = {
  name: "deliverable",
  states: ["pending", "draft_submitted", "changes_requested", "draft_approved", "posted", "fix_requested", "approved", "rejected", "lapsed", "cancelled"],
  initial: ["pending"],
  allowed: [
    t("pending", "draft_submitted", ["creator"], "data-model 5.4 (only when require_draft_link); US-06", { requireDraftLink: true }),
    t("draft_submitted", "changes_requested", ["founder"], "data-model 5.4; US-06"),
    t("changes_requested", "draft_submitted", ["creator"], "data-model 5.4 (resubmit)"),
    t("draft_submitted", "draft_approved", ["founder"], "data-model 5.4; US-06"),
    t("pending", "posted", ["creator"], "data-model 5.4; US-06", { httpsUrl: true, hostAllowed: true, disclosureAttested: true }),
    t("draft_approved", "posted", ["creator"], "data-model 5.4; US-06", { httpsUrl: true, hostAllowed: true, disclosureAttested: true }),
    t("posted", "approved", ["founder", "system"], "data-model 5.4 (founder, or T5 after 3 days, C-31)", { hoursSincePosted: 80 }),
    t("posted", "fix_requested", ["founder"], "data-model 5.4 (once only)", { fixRequestsSoFar: 0 }),
    t("fix_requested", "posted", ["creator"], "data-model 5.4 (resubmit)", { httpsUrl: true, hostAllowed: true, disclosureAttested: true }),
    t("fix_requested", "rejected", ["system"], "data-model 5.4 (T6, C-32)", { hoursSinceFixRequested: 80 }),
    t("pending", "lapsed", ["system"], "data-model 5.4 (T4, C-08, C-09)", { daysPastDue: 8 }),
    t("changes_requested", "lapsed", ["system"], "data-model 5.4 (T4, C-08, C-09)", { daysPastDue: 8 }),
  ],
  silent: [
    { from: "pending", to: "cancelled", gap: "SM-GAP-07" },
    { from: "draft_submitted", to: "cancelled", gap: "SM-GAP-07" },
    { from: "changes_requested", to: "cancelled", gap: "SM-GAP-07" },
    { from: "draft_approved", to: "cancelled", gap: "SM-GAP-07" },
    { from: "posted", to: "cancelled", gap: "SM-GAP-07" },
    { from: "fix_requested", to: "cancelled", gap: "SM-GAP-07" },
  ],
  guardRejections: [
    { name: "submit a draft when the offer does not ask for one", from: "pending", to: "draft_submitted", actor: "creator", context: { requireDraftLink: false }, code: "state_conflict", source: "data-model 5.4 (only when require_draft_link)" },
    { name: "log a post that is not https", from: "pending", to: "posted", actor: "creator", context: { httpsUrl: false, hostAllowed: true, disclosureAttested: true }, code: "validation_error", source: "US-06; PRD 10.6.3 log a post" },
    { name: "log a post on a host outside the allowlist", from: "pending", to: "posted", actor: "creator", context: { httpsUrl: true, hostAllowed: false, disclosureAttested: true }, code: "validation_error", source: "US-06" },
    { name: "log a post without the disclosure attestation", from: "draft_approved", to: "posted", actor: "creator", context: { httpsUrl: true, hostAllowed: true, disclosureAttested: false }, code: "validation_error", source: "US-06 'Disclosure'; PRD 11.5" },
    { name: "auto-approve before 3 days of founder silence", from: "posted", to: "approved", actor: "system", context: { hoursSincePosted: 71 }, code: "state_conflict", source: "data-model 5.4 (T5, C-31)" },
    { name: "request a second fix", from: "posted", to: "fix_requested", actor: "founder", context: { fixRequestsSoFar: 1 }, code: "state_conflict", source: "data-model 5.4 (once only)" },
    { name: "reject before the 3-day fix window ends", from: "fix_requested", to: "rejected", actor: "system", context: { hoursSinceFixRequested: 71 }, code: "state_conflict", source: "data-model 5.4 (T6, C-32)" },
    { name: "lapse before due + 7 days with no founder cancel", from: "pending", to: "lapsed", actor: "system", context: { daysPastDue: 6, founderCancelled: false }, code: "state_conflict", source: "data-model 5.4 (T4, C-09)" },
  ],
};

const payment: MachineSpec = {
  name: "payment",
  states: ["v1_issued", "v2_issued", "paid_marked", "acknowledged", "disputed", "unacknowledged"],
  initial: ["v1_issued"],
  allowed: [
    t("v1_issued", "paid_marked", ["founder"], "data-model 5.5 (founder_marked_paid); US-11"),
    t("v2_issued", "paid_marked", ["founder"], "data-model 5.5; US-11"),
    t("paid_marked", "acknowledged", ["creator"], "data-model 5.5 (creator_acknowledged); US-11", { daysSincePaidMarked: 2 }),
    t("paid_marked", "disputed", ["creator"], "data-model 5.5 (creator_disputed); US-11", { daysSincePaidMarked: 2, reason: "not_received", noteLength: 10 }),
    t("paid_marked", "unacknowledged", ["system"], "data-model 5.5 (auto_unacknowledged, T11)", { daysSincePaidMarked: 8 }),
    t("v1_issued", "v2_issued", ["founder"], "data-model 5.5 (revise once, with a reason); US-11", { reason: "Corrected conversion count" }),
  ],
  silent: [
    { from: "disputed", to: "*", gap: "SM-GAP-03" },
    { from: "unacknowledged", to: "acknowledged", gap: "SM-GAP-04" },
    { from: "paid_marked", to: "v2_issued", gap: "SM-GAP-10" },
  ],
  guardRejections: [
    { name: "revise a second time (v3)", from: "v2_issued", to: "v2_issued", actor: "founder", context: { reason: "Another correction" }, code: "state_conflict", source: "data-model 5.5 and US-11 (revise ONCE)" },
    { name: "revise without a reason", from: "v1_issued", to: "v2_issued", actor: "founder", context: { reason: "" }, code: "validation_error", source: "data-model 5.5 (with a reason)" },
    { name: "dispute with a reason outside not_received, wrong_amount, other", from: "paid_marked", to: "disputed", actor: "creator", context: { daysSincePaidMarked: 2, reason: "dont_like_it", noteLength: 10 }, code: "validation_error", source: "data-model 5.5; PRD 10.6.3" },
    { name: "dispute with a note over 300 characters", from: "paid_marked", to: "disputed", actor: "creator", context: { daysSincePaidMarked: 2, reason: "other", noteLength: 301 }, code: "validation_error", source: "data-model 5.5 (300 characters)" },
    { name: "mark silence as unacknowledged before 7 days", from: "paid_marked", to: "unacknowledged", actor: "system", context: { daysSincePaidMarked: 6 }, code: "state_conflict", source: "data-model 5.5 (T11, C-11)" },
  ],
};

export const MACHINES: readonly MachineSpec[] = [offer, application, deal, deliverable, payment];

export interface Pair {
  from: string;
  to: string;
}

export function pairKey(from: string, to: string): string {
  return `${from} -> ${to}`;
}

export function silentPairs(machine: MachineSpec): Pair[] {
  const pairs: Pair[] = [];
  for (const entry of machine.silent) {
    const targets = entry.to === "*" ? machine.states.filter((state) => state !== entry.from) : [entry.to];
    for (const to of targets) pairs.push({ from: entry.from, to });
  }
  return pairs;
}

/** Every ordered pair of distinct states that is neither allowed nor silent. */
export function forbiddenPairs(machine: MachineSpec): Pair[] {
  const excluded = new Set<string>([
    ...machine.allowed.map((row) => pairKey(row.from, row.to)),
    ...silentPairs(machine).map((pair) => pairKey(pair.from, pair.to)),
  ]);
  const pairs: Pair[] = [];
  for (const from of machine.states) {
    for (const to of machine.states) {
      if (from !== to && !excluded.has(pairKey(from, to))) pairs.push({ from, to });
    }
  }
  return pairs;
}
