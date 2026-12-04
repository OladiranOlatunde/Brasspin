/**
 * The state machines as the PRD defines them, restated as data for tests.
 * Source of every row: docs/architecture/data-model.md section 5 (which restates PRD section 10.5) and the PRD user
 * stories named in `source`. Nothing here is invented: a pair the PRD does not list and does not call out as unspecified
 * is forbidden; a pair that data-model.md lists under "Not specified by the PRD" is `silent` and is never asserted.
 *
 * Vocabulary: event, actor and guard names are those of the shipped transition API (src/server/domain/states, PR #26),
 * because that is the interface under test. Which pairs are allowed, who may move them and which facts must hold are
 * transcribed from the PRD and data-model.md, not read from the implementation. Time windows (72 h, 3 days, 7 days)
 * are reduced to boolean facts by the caller in the shipped design, so threshold arithmetic is not testable here.
 */

export type MachineName = "offer" | "application" | "deal" | "deliverable" | "payment";
export type Actor = "founder" | "creator" | "operator" | "tick" | "webhook" | "system";
export type Facts = Record<string, boolean>;

export const ACTORS: readonly Actor[] = ["founder", "creator", "operator", "tick", "webhook", "system"];

export interface AllowedTransition {
  from: string;
  to: string;
  event: string;
  /** "unspecified" when the PRD names no actor; no wrong-actor test is generated for it. */
  actors: readonly Actor[] | "unspecified";
  /** Every guard fact the PRD requires, all true. */
  facts: Facts;
  source: string;
  /** A transition the PRD requires that the shipped machine does not have. Pinned with it.fails, see DEFECTS. */
  defect?: string;
}

export interface SilentTransition {
  from: string;
  /** "*" means every other state. */
  to: string;
  gap: string;
}

/** A PRD-anchored case: the allowed row for (from, event) with the named guards made false must be refused. */
export interface GuardRejection {
  from: string;
  event: string;
  failed: readonly string[];
  /** Defaults to the first named actor of the allowed row. */
  actor?: Actor;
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
  event: string,
  actors: AllowedTransition["actors"],
  source: string,
  guards: readonly string[] = [],
  defect?: string,
): AllowedTransition => ({
  from,
  to,
  event,
  actors,
  source,
  facts: Object.fromEntries(guards.map((guard) => [guard, true])),
  ...(defect ? { defect } : {}),
});

const r = (from: string, event: string, failed: readonly string[], source: string, actor?: Actor): GuardRejection => ({
  from,
  event,
  failed,
  source,
  ...(actor ? { actor } : {}),
});

const offer: MachineSpec = {
  name: "offer",
  states: ["draft", "pending_payment", "live", "paused", "filled", "expired", "closed"],
  initial: ["draft"],
  allowed: [
    t("draft", "live", "publish_free", ["founder"], "data-model 5.1; US-01, US-02", ["termsValid", "noPaymentNeeded", "pixelVerifiedIfConversionBonus"]),
    t("draft", "pending_payment", "publish_paid", ["founder"], "data-model 5.1; US-02", ["termsValid", "noFreeSlot"]),
    t("pending_payment", "live", "payment_confirmed", ["webhook"], "data-model 5.1 (webhook)", ["paymentEventVerified", "paymentAmountMatchesListingPrice"]),
    t("pending_payment", "draft", "checkout_expired", ["tick"], "data-model 5.1 (T14, C-33)", ["checkoutExpiryElapsed"]),
    t("live", "paused", "pause", ["founder", "operator", "webhook"], "data-model 5.1 (founder, operator, refund webhook per data-model 6)"),
    t("paused", "live", "resume", "unspecified", "data-model 5.1 (resume; actor not stated)"),
    t("live", "filled", "fill", ["system"], "data-model 5.1", ["allSlotsFilled"]),
    t("live", "expired", "expire", ["tick"], "data-model 5.1 (T13)", ["listingEnded", "hasApplicationsOrExtensionUsed"]),
    t("filled", "expired", "expire", ["tick"], "data-model 5.1 (T13)", ["listingEnded", "hasApplicationsOrExtensionUsed"]),
    t("live", "live", "extend", ["tick"], "data-model 5.1 (T13, extended)", ["listingEnded", "noApplications", "extensionNotUsed"]),
    t("live", "closed", "close", ["founder"], "data-model 5.1"),
    t("paused", "closed", "close", ["founder"], "data-model 5.1"),
    t("filled", "closed", "close", ["founder"], "data-model 5.1"),
  ],
  silent: [
    { from: "expired", to: "*", gap: "SM-GAP-01" },
    { from: "closed", to: "*", gap: "SM-GAP-01" },
    { from: "filled", to: "live", gap: "SM-GAP-02" },
  ],
  guardRejections: [
    r("draft", "publish_free", ["termsValid"], "data-model 5.1 guard validateTerms ok"),
    r("draft", "publish_free", ["noPaymentNeeded"], "data-model 5.1; US-02 (no free slot must go to checkout)"),
    r("draft", "publish_free", ["pixelVerifiedIfConversionBonus"], "US-01 edge case; D-17, IR-21 (commercial ladder needs a verified source)"),
    r("draft", "publish_paid", ["noFreeSlot"], "data-model 5.1 (no free slot)"),
    r("pending_payment", "payment_confirmed", ["paymentEventVerified"], "data-model 5.1 (event verified); PRD 10.12 webhooks"),
    r("pending_payment", "payment_confirmed", ["paymentAmountMatchesListingPrice"], "data-model 5.1 (amount = 3900)"),
    r("live", "extend", ["noApplications"], "data-model 5.1 (0 applications)"),
    r("live", "extend", ["extensionNotUsed"], "data-model 5.1 (extension_used = false); US-15"),
    r("live", "expire", ["hasApplicationsOrExtensionUsed"], "data-model 5.1 (applications > 0 or extension used)"),
  ],
};

const application: MachineSpec = {
  name: "application",
  states: ["submitted", "accepted", "declined", "withdrawn", "auto_closed"],
  initial: ["submitted"],
  allowed: [
    t("submitted", "accepted", "accept", ["founder"], "data-model 5.2; US-05"),
    t("submitted", "declined", "decline", ["founder"], "data-model 5.2; US-05"),
    t("submitted", "withdrawn", "withdraw", ["creator"], "data-model 5.2; US-05"),
    t("submitted", "auto_closed", "auto_close", ["tick"], "data-model 5.2 (T1, C-05)", ["founderInactivityLimitElapsed"]),
  ],
  silent: [],
  guardRejections: [r("submitted", "auto_close", ["founderInactivityLimitElapsed"], "data-model 5.2 (7 days, C-05)")],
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
    t("awaiting_confirmation", "active", "confirm", ["creator"], "data-model 5.3 (C-53); US-05", ["withinConfirmationWindow"]),
    t("awaiting_confirmation", "expired_unconfirmed", "expire_unconfirmed", "unspecified", "data-model 5.3 (72 h, 'Timer')", ["confirmationWindowElapsed"]),
    t("invited", "active", "accept_invite", ["creator"], "data-model 5.3 (free rebooks only, D-07); US-14"),
    t("invited", "cancelled", "decline_invite", ["creator"], "US-14 'Creator declines a rebook'; PRD 10.6.2 decline-invite", [], "SM-DEF-01"),
    t("active", "measuring", "deliverables_finished", ["system"], "data-model 5.3", ["allDeliverablesTerminal"]),
    t("measuring", "awaiting_founder_review", "route_to_review", ["tick"], "data-model 5.3 (T8); PRD 10.7.2", ["settleAfterPassed", "hasApprovedDeliverable", "creatorReportedItemsWouldChangeResult"]),
    t("measuring", "statement_issued", "issue_statement", ["tick"], "data-model 5.3 (T8, INV-13); PRD 10.7.2", ["settleAfterPassed", "hasApprovedDeliverable", "noCreatorReportedItemsThatChangeResult", "termsHashMatches"]),
    t("awaiting_founder_review", "statement_issued", "founder_decides", ["founder"], "data-model 5.3 (decision); INV-13", ["termsHashMatches"]),
    t("awaiting_founder_review", "statement_issued", "review_deadline_elapsed", ["tick"], "data-model 5.3 (T9, C-10); INV-13", ["reviewDeadlinePassed", "termsHashMatches"]),
    t("statement_issued", "paid_marked", "mark_paid", ["founder"], "data-model 5.3; US-11"),
    t("paid_marked", "completed", "acknowledge", ["creator"], "data-model 5.3 (C-11); US-11", ["withinAcknowledgementWindow"]),
    t("paid_marked", "disputed", "dispute", ["creator"], "data-model 5.3 (C-11); US-11", ["withinAcknowledgementWindow"]),
    t("paid_marked", "completed_unacknowledged", "acknowledgement_window_elapsed", ["tick"], "data-model 5.3 (T11)", ["acknowledgementWindowElapsed"]),
    t("active", "cancelled", "cancel", ["founder", "creator"], "data-model 5.3 (either party, before any post)", ["noPostLogged"]),
    t("active", "lapsed", "lapse", ["system"], "data-model 5.3", ["allDeliverablesLapsedOrCancelled"]),
    t("measuring", "lapsed", "lapse_no_approved", ["tick"], "data-model 5.3 (T8; PRD 10.7.2)", ["settleAfterPassed", "noApprovedDeliverable"]),
  ],
  silent: [
    { from: "disputed", to: "*", gap: "SM-GAP-03" },
    { from: "completed_unacknowledged", to: "completed", gap: "SM-GAP-04" },
    { from: "awaiting_confirmation", to: "cancelled", gap: "SM-GAP-05" },
  ],
  guardRejections: [
    r("awaiting_confirmation", "confirm", ["withinConfirmationWindow"], "US-05 (creator confirms after 72 h, C-53)"),
    r("active", "cancel", ["noPostLogged"], "data-model 5.3 (only before any post); US-05 edge case", "founder"),
    r("active", "cancel", ["noPostLogged"], "data-model 5.3 (only before any post)", "creator"),
    r("measuring", "issue_statement", ["noCreatorReportedItemsThatChangeResult"], "PRD 10.7.2 (creator-reported items go to founder review)"),
    r("measuring", "route_to_review", ["creatorReportedItemsWouldChangeResult"], "data-model 5.3 (T8)"),
    r("measuring", "issue_statement", ["settleAfterPassed"], "data-model 5.3 (T8)"),
    r("measuring", "issue_statement", ["termsHashMatches"], "INV-13; PRD 10.7.4 rule 6"),
    r("measuring", "issue_statement", ["hasApprovedDeliverable"], "PRD 10.7.2 (no approved deliverable means lapsed, no statement)"),
    r("awaiting_founder_review", "founder_decides", ["termsHashMatches"], "INV-13"),
    r("awaiting_founder_review", "review_deadline_elapsed", ["termsHashMatches"], "INV-13"),
    r("measuring", "lapse_no_approved", ["noApprovedDeliverable"], "PRD 10.7.2 (any deliverable approved? no -> lapsed)"),
    r("paid_marked", "acknowledgement_window_elapsed", ["acknowledgementWindowElapsed"], "data-model 5.3 (T11, C-11)"),
    r("paid_marked", "acknowledge", ["withinAcknowledgementWindow"], "data-model 5.3 (within 7 days)"),
  ],
};

const deliverable: MachineSpec = {
  name: "deliverable",
  states: ["pending", "draft_submitted", "changes_requested", "draft_approved", "posted", "fix_requested", "approved", "rejected", "lapsed", "cancelled"],
  initial: ["pending"],
  allowed: [
    t("pending", "draft_submitted", "submit_draft", ["creator"], "data-model 5.4 (only when require_draft_link); US-06", ["draftLinkRequired"]),
    t("draft_submitted", "changes_requested", "request_changes", ["founder"], "data-model 5.4; US-06"),
    t("changes_requested", "draft_submitted", "resubmit_draft", ["creator"], "data-model 5.4 (resubmit)"),
    t("draft_submitted", "draft_approved", "approve_draft", ["founder"], "data-model 5.4; US-06"),
    t("pending", "posted", "log_post", ["creator"], "data-model 5.4; US-06; PRD 10.6.3", ["postUrlValid", "disclosureAttestedIfRequired"]),
    t("draft_approved", "posted", "log_post", ["creator"], "data-model 5.4; US-06; PRD 10.6.3", ["postUrlValid", "disclosureAttestedIfRequired"]),
    t("posted", "approved", "approve", ["founder"], "data-model 5.4 (founder approves)"),
    t("posted", "approved", "approve_on_silence", ["tick"], "data-model 5.4 (T5, C-31)", ["reviewSilenceLimitElapsed"]),
    t("posted", "fix_requested", "request_fix", ["founder"], "data-model 5.4 (once only)", ["fixNotYetRequested"]),
    t("fix_requested", "posted", "resubmit", ["creator"], "data-model 5.4 (resubmit)"),
    t("fix_requested", "rejected", "reject_on_silence", ["tick"], "data-model 5.4 (T6, C-32)", ["fixSilenceLimitElapsed"]),
    t("pending", "lapsed", "lapse_after_founder_cancel", ["tick"], "data-model 5.4 (T4, C-08)", ["dueGraceElapsed", "founderCancelled"]),
    t("pending", "lapsed", "lapse_auto", ["tick"], "data-model 5.4 (T4, C-09)", ["dueLapseLimitElapsed"]),
    t("changes_requested", "lapsed", "lapse_after_founder_cancel", ["tick"], "data-model 5.4 (T4, C-08)", ["dueGraceElapsed", "founderCancelled"]),
    t("changes_requested", "lapsed", "lapse_auto", ["tick"], "data-model 5.4 (T4, C-09)", ["dueLapseLimitElapsed"]),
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
    r("pending", "submit_draft", ["draftLinkRequired"], "data-model 5.4 (only when require_draft_link)"),
    r("pending", "log_post", ["postUrlValid"], "US-06; PRD 10.6.3 (https, platform host allowlist)"),
    r("draft_approved", "log_post", ["disclosureAttestedIfRequired"], "US-06 'Disclosure'; PRD 11.5"),
    r("posted", "approve_on_silence", ["reviewSilenceLimitElapsed"], "data-model 5.4 (T5, C-31)"),
    r("posted", "request_fix", ["fixNotYetRequested"], "data-model 5.4 (once only)"),
    r("fix_requested", "reject_on_silence", ["fixSilenceLimitElapsed"], "data-model 5.4 (T6, C-32)"),
    r("pending", "lapse_auto", ["dueLapseLimitElapsed"], "data-model 5.4 (T4, C-09)"),
    r("pending", "lapse_after_founder_cancel", ["founderCancelled"], "data-model 5.4 (T4: founder cancelled)"),
  ],
};

/** PRD 10.5.5 and 10.6.3: statement state is derived, never stored. States are the four confirmation kinds plus awaiting_payment. */
const payment: MachineSpec = {
  name: "payment",
  states: ["awaiting_payment", "founder_marked_paid", "creator_acknowledged", "creator_disputed", "auto_unacknowledged"],
  initial: ["awaiting_payment"],
  allowed: [
    t("awaiting_payment", "founder_marked_paid", "mark_paid", ["founder"], "data-model 5.5 (founder_marked_paid); US-11"),
    t("founder_marked_paid", "creator_acknowledged", "acknowledge", ["creator"], "data-model 5.5 (creator_acknowledged); US-11", ["withinAcknowledgementWindow"]),
    t("founder_marked_paid", "creator_disputed", "dispute", ["creator"], "data-model 5.5 (creator_disputed); US-11", ["withinAcknowledgementWindow"]),
    t("founder_marked_paid", "auto_unacknowledged", "acknowledgement_window_elapsed", ["tick"], "data-model 5.5 (auto_unacknowledged, T11)", ["acknowledgementWindowElapsed"]),
  ],
  silent: [
    { from: "creator_disputed", to: "*", gap: "SM-GAP-03" },
    { from: "auto_unacknowledged", to: "creator_acknowledged", gap: "SM-GAP-04" },
  ],
  guardRejections: [
    r("founder_marked_paid", "acknowledge", ["withinAcknowledgementWindow"], "data-model 5.5 (within 7 days)"),
    r("founder_marked_paid", "dispute", ["withinAcknowledgementWindow"], "data-model 5.5 (within 7 days)"),
    r("founder_marked_paid", "acknowledgement_window_elapsed", ["acknowledgementWindowElapsed"], "data-model 5.5 (T11, C-11)"),
  ],
};

export const MACHINES: readonly MachineSpec[] = [offer, application, deal, deliverable, payment];

/** Defects found by this spec: the PRD requires it, the shipped machine lacks it. Each is pinned with it.fails. */
export const DEFECTS: Readonly<Record<string, string>> = {
  "SM-DEF-01":
    "deal: the shipped machine has no invited -> cancelled transition (PRD 10.6.2 decline-invite; US-14 'the deal is cancelled with reason declined'). The invite state is a dead end.",
};

export interface Pair {
  from: string;
  to: string;
}

export function pairKey(from: string, to: string): string {
  return `${from} -> ${to}`;
}

/** Distinct allowed pairs between different states (a self transition such as offer `extend` is not a pair). */
export function allowedPairs(machine: MachineSpec): Pair[] {
  const seen = new Set<string>();
  const pairs: Pair[] = [];
  for (const row of machine.allowed) {
    const key = pairKey(row.from, row.to);
    if (row.from !== row.to && !seen.has(key)) {
      seen.add(key);
      pairs.push({ from: row.from, to: row.to });
    }
  }
  return pairs;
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
    ...allowedPairs(machine).map((pair) => pairKey(pair.from, pair.to)),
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
