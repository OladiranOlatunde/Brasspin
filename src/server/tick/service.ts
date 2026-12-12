import type { PassService } from "@/server/passes/service";
import type { InviteRepository } from "@/server/invites/repository";
import {
  APPLICATION_AUTO_CLOSE_DAYS,
  DELIVERABLE_FIX_SILENCE_DAYS,
  DELIVERABLE_REVIEW_SILENCE_DAYS,
  EXTENSION_AUTO_GRANT_HOURS,
  EXTENSION_AUTO_GRANT_MAX_DAYS,
  LISTING_EXTENSION_DAYS,
  TICK_BATCH_SIZE,
  TICK_BUDGET_MS,
  YOUTUBE_LIVE_CHECK_MAX_MS,
} from "@/config/constants";
import type { DealRepository } from "@/server/deals/repository";
import type { DeliverableRepository } from "@/server/deliverables/repository";
import { transitionApplication, transitionDeal, transitionDeliverable, transitionOffer } from "@/server/domain/states";
import { runLiveChecks, type LiveCheckDeps } from "@/server/youtube/live-check";
import type { PaymentReminders } from "@/server/statements/payment-reminders";
import type { MeasuringStart } from "@/server/measuring/run";
import type { StatementRun } from "@/server/statements/run";
import type { TickRepository } from "@/server/tick/repository";

// The scheduled tick (PRD 10.11). Steps run in order. A step that fails is reported and the next
// one still runs, so one broken step cannot stop the others. Every step is safe to re-run, and
// two ticks at once are safe too (each step locks its rows with SKIP LOCKED). A step that has not
// started when the 55-second budget is spent is skipped and runs on the next tick.
//
// Built here: the start of measuring (active to measuring), T1 (applications), T5 and T6 (deliverable silence), the F-45 extension auto-grant, T13 (offers), T8 and T9 (the statement run),
// and the 72-hour terms expiry (gap G-DEAL-5/OQ-37: the PRD lists no tick step for it). The other steps are added as their features are built.

export type StepName =
  | "terms_expiry"
  | "application_auto_close"
  | "offer_expiry"
  | "offer_extension"
  | "deliverable_approve_on_silence"
  | "deliverable_reject_on_silence"
  | "extension_auto_grant"
  | "youtube_live_check"
  | "invite_expiry"
  | "pass_reconcile"
  | "start_measuring"
  | "acknowledgement_window"
  | "statement_run"
  | "statement_review_deadline"
  | "payment_reminder"
  | "payment_overdue";

export type StepResult =
  | { step: StepName; status: "done"; count: number }
  | { step: StepName; status: "failed"; error: { name: string; code: string | null } }
  | { step: StepName; status: "skipped"; reason: "budget" };

export type TickReport = { started_at: string; steps: StepResult[]; complete: boolean };

export type TickDeps = {
  repo: TickRepository;
  deals: DealRepository;
  deliverables: DeliverableRepository;
  // The YouTube post-live check (founder decision 3). Left out, the step does nothing.
  liveCheck?: LiveCheckDeps;
  // Invitations (ADR-038). Left out, the step does nothing.
  invites?: Pick<InviteRepository, "expirePending">;
  // Passes (ADR-035): stale checkouts fail and free their seat; an annual pass past its end becomes ended.
  passes?: Pick<PassService, "reconcile">;
  // Active deals whose deliverables are all terminal start measuring (PRD 10.5.3). Left out, the step does nothing.
  measuring?: MeasuringStart;
  // T11 (PRD 10.5.3): paid_marked for 7 days becomes completed_unacknowledged, with no receipt.
  // Left out, the step does nothing.
  acknowledgementWindow?: (now: Date, requestId: string, limit: number) => Promise<string[]>;
  // The statement run (PRD 10.7.2, T8 and T9). Left out, the two steps do nothing.
  statements?: StatementRun;
  // Tick T10: payment reminder at 7 days and overdue at 14 days after the statement. Left out, the two steps do nothing.
  paymentReminders?: PaymentReminders;
  // APPLICATIONS_ENABLED (founder decision 2, 5 Dec). While it is off, no application can be waiting
  // on a founder, so T1 (auto-close of unanswered applications) does nothing and closes none that
  // were left behind. Left out, the step runs as before.
  applicationsEnabled?: () => boolean;
  // Milliseconds since an arbitrary start. Injected so the budget can be tested.
  clock: { now: () => Date; elapsedMs: () => number };
  newRequestId: () => string;
  budgetMs?: number;
  batchSize?: number;
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function createTickService(deps: TickDeps) {
  const budgetMs = deps.budgetMs ?? TICK_BUDGET_MS;
  const limit = deps.batchSize ?? TICK_BATCH_SIZE;

  async function run(): Promise<TickReport> {
    const now = deps.clock.now();
    const requestId = deps.newRequestId();
    const steps: StepResult[] = [];

    // Each step gets the state names from the machines, so no status literal lives here.
    const closeVerdict = transitionApplication("submitted", "auto_close", "tick", { founderInactivityLimitElapsed: true });
    const termsVerdict = transitionDeal("awaiting_confirmation", "expire_unconfirmed", "tick", { confirmationWindowElapsed: true });
    const expireVerdicts = ["live", "filled"].map((status) =>
      transitionOffer(status, "expire", "tick", { listingEnded: true, hasApplicationsOrExtensionUsed: true }),
    );
    const extendVerdict = transitionOffer("live", "extend", "tick", {
      listingEnded: true,
      noApplications: true,
      extensionNotUsed: true,
    });

    const approveVerdict = transitionDeliverable("posted", "approve_on_silence", "tick", { reviewSilenceLimitElapsed: true });
    const rejectVerdict = transitionDeliverable("fix_requested", "reject_on_silence", "tick", { fixSilenceLimitElapsed: true });
    // Deliverables move only while the deal is active (the deal machine's confirm target).
    const activeDeal = transitionDeal("awaiting_confirmation", "confirm", "creator", { withinConfirmationWindow: true });

    const settleVerdict = transitionDeal("measuring", "issue_statement", "tick", { settleAfterPassed: true, hasApprovedDeliverable: true, noCreatorReportedItemsThatChangeResult: true, termsHashMatches: true });
    const reviewVerdict = transitionDeal("awaiting_founder_review", "review_deadline_elapsed", "tick", { reviewDeadlinePassed: true, termsHashMatches: true });

    const unpaid = transitionDeal("statement_issued", "mark_paid", "founder", {});

    const plan: { step: StepName; run: () => Promise<number> }[] = [
      {
        step: "application_auto_close",
        run: async () => {
          if (!closeVerdict.ok) throw new Error("the application machine has no auto_close transition");
          if (deps.applicationsEnabled && !deps.applicationsEnabled()) return 0;
          const ids = await deps.repo.autoCloseApplications({
            from: closeVerdict.from,
            to: closeVerdict.to,
            cutoff: new Date(now.getTime() - APPLICATION_AUTO_CLOSE_DAYS * DAY_MS),
            now,
            limit,
            requestId,
          });
          return ids.length;
        },
      },
      {
        step: "deliverable_approve_on_silence",
        run: async () => {
          if (!approveVerdict.ok || !activeDeal.ok) throw new Error("the deliverable machine has no approve_on_silence transition");
          const ids = await deps.deliverables.approveOnSilence({
            from: approveVerdict.from,
            to: approveVerdict.to,
            cutoff: new Date(now.getTime() - DELIVERABLE_REVIEW_SILENCE_DAYS * DAY_MS),
            dealStatus: activeDeal.to,
            now,
            limit,
            requestId,
          });
          return ids.length;
        },
      },
      {
        step: "deliverable_reject_on_silence",
        run: async () => {
          if (!rejectVerdict.ok || !activeDeal.ok) throw new Error("the deliverable machine has no reject_on_silence transition");
          const ids = await deps.deliverables.rejectOnSilence({
            from: rejectVerdict.from,
            to: rejectVerdict.to,
            cutoff: new Date(now.getTime() - DELIVERABLE_FIX_SILENCE_DAYS * DAY_MS),
            dealStatus: activeDeal.to,
            now,
            limit,
            requestId,
          });
          return ids.length;
        },
      },
      {
        // Founder decision 3: YouTube posts only, through the official API; everything else stays
        // creator-reported. Records what YouTube says; never changes a deliverable's status.
        step: "youtube_live_check",
        run: async () => {
          if (!approveVerdict.ok || !rejectVerdict.ok || !activeDeal.ok) throw new Error("the deliverable machine has no review transitions");
          if (!deps.liveCheck) return 0;
          // Its own share of the budget, so a slow or failing API cannot starve the steps after it.
          const startedAt = deps.clock.elapsedMs();
          return runLiveChecks(deps.liveCheck, {
            shouldStop: () => {
              const elapsed = deps.clock.elapsedMs();
              return elapsed >= budgetMs || elapsed - startedAt >= YOUTUBE_LIVE_CHECK_MAX_MS;
            },
            deliverableStatuses: [approveVerdict.from, rejectVerdict.from],
            dealStatus: activeDeal.to,
            limit,
            requestId,
          });
        },
      },
      {
        // ADR-038: an invitation nobody answered in 7 days becomes expired. No deal exists to cancel.
        step: "invite_expiry",
        run: async () => {
          if (!deps.invites) return 0;
          return (await deps.invites.expirePending({ now, limit, requestId })).length;
        },
      },
      {
        step: "pass_reconcile",
        run: async () => {
          if (!deps.passes) return 0;
          const done = await deps.passes.reconcile(limit, requestId);
          return done.released + done.failed + done.ended;
        },
      },
      {
        // F-45: a founder who has not answered an extension request in C-55 hours grants up to 3 days.
        step: "extension_auto_grant",
        run: async () => {
          if (!activeDeal.ok) throw new Error("the deal machine has no confirm transition");
          const ids = await deps.deliverables.autoGrantExtensions({
            from: "requested",
            to: "auto_granted",
            cutoff: new Date(now.getTime() - EXTENSION_AUTO_GRANT_HOURS * HOUR_MS),
            maxDays: EXTENSION_AUTO_GRANT_MAX_DAYS,
            dealStatus: activeDeal.to,
            now,
            limit,
            requestId,
          });
          return ids.length;
        },
      },
      {
        // PRD 10.5.3: active --all deliverables terminal--> measuring, with settle_after = the last
        // approved window end (10.7.4). Runs before T8 so a deal that is already due moves on at once.
        step: "start_measuring",
        run: async () => {
          if (!deps.measuring) return 0;
          return deps.measuring.run({ now, limit, requestId });
        },
      },
      {
        // T8 (PRD 10.7.2): measuring deals past settle_after plus the C-52 grace lapse, go to founder
        // review, or get their statement. One settlement function; INV-13 checked before any statement.
        step: "statement_run",
        run: async () => {
          if (!settleVerdict.ok) throw new Error("the deal machine has no issue_statement transition");
          if (!deps.statements) return 0;
          const counts = await deps.statements.run(settleVerdict.from, { now, limit, requestId });
          return counts.lapsed + counts.routed + counts.issued;
        },
      },
      {
        // T9: a founder review nobody answered in 3 days issues the statement with accept = false.
        step: "statement_review_deadline",
        run: async () => {
          if (!reviewVerdict.ok) throw new Error("the deal machine has no review_deadline_elapsed transition");
          if (!deps.statements) return 0;
          const counts = await deps.statements.run(reviewVerdict.from, { now, limit, requestId });
          return counts.lapsed + counts.routed + counts.issued;
        },
      },
      {
        // T10: the founder has not paid 7 days after the statement: one E-17 reminder per statement version.
        step: "payment_reminder",
        run: async () => {
          if (!unpaid.ok) throw new Error("the deal machine has no mark_paid transition");
          if (!deps.paymentReminders) return 0;
          return deps.paymentReminders.run("reminder", unpaid.from, { now, limit, requestId });
        },
      },
      {
        // T10: still unpaid at 14 days: a payment_overdue reliability event, an audit row and an E-17 overdue notice, once.
        step: "payment_overdue",
        run: async () => {
          if (!unpaid.ok) throw new Error("the deal machine has no mark_paid transition");
          if (!deps.paymentReminders) return 0;
          return deps.paymentReminders.run("overdue", unpaid.from, { now, limit, requestId });
        },
      },
      {
        step: "terms_expiry",
        run: async () => {
          if (!termsVerdict.ok) throw new Error("the deal machine has no expire_unconfirmed transition");
          const ids = await deps.deals.expireUnconfirmed({ from: termsVerdict.from, to: termsVerdict.to, now, requestId });
          return ids.length;
        },
      },
      {
        // Extension first: its rows (no applications, extension unused) never match expiry, but
        // running it first keeps the order the PRD lists ("expire or extend").
        step: "offer_extension",
        run: async () => {
          if (!extendVerdict.ok) throw new Error("the offer machine has no extend transition");
          const ids = await deps.repo.extendOffers({
            from: extendVerdict.from,
            now,
            extendMs: LISTING_EXTENSION_DAYS * DAY_MS,
            limit,
            requestId,
          });
          return ids.length;
        },
      },
      {
        step: "offer_expiry",
        run: async () => {
          const verdicts = expireVerdicts.flatMap((verdict) => (verdict.ok ? [verdict] : []));
          const to = verdicts[0]?.to;
          if (verdicts.length !== expireVerdicts.length || to === undefined) {
            throw new Error("the offer machine has no expire transition");
          }
          const ids = await deps.repo.expireOffers({ from: verdicts.map((verdict) => verdict.from), to, now, limit, requestId });
          return ids.length;
        },
      },
      {
        step: "acknowledgement_window",
        run: async () => {
          if (!deps.acknowledgementWindow) return 0;
          return (await deps.acknowledgementWindow(now, requestId, limit)).length;
        },
      },
    ];

    for (const item of plan) {
      if (deps.clock.elapsedMs() >= budgetMs) {
        steps.push({ step: item.step, status: "skipped", reason: "budget" });
        continue;
      }
      try {
        steps.push({ step: item.step, status: "done", count: await item.run() });
      } catch (error) {
        // Name and code only: a database error message can carry row values.
        const { name, code } = (error ?? {}) as { name?: string; code?: string };
        steps.push({ step: item.step, status: "failed", error: { name: name ?? "Error", code: code ?? null } });
      }
    }

    return { started_at: now.toISOString(), steps, complete: steps.every((step) => step.status === "done") };
  }

  return { run };
}

export type TickService = ReturnType<typeof createTickService>;
