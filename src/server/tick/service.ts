import {
  APPLICATION_AUTO_CLOSE_DAYS,
  LISTING_EXTENSION_DAYS,
  TICK_BATCH_SIZE,
  TICK_BUDGET_MS,
} from "@/config/constants";
import type { DealRepository } from "@/server/deals/repository";
import { transitionApplication, transitionDeal, transitionOffer } from "@/server/domain/states";
import type { TickRepository } from "@/server/tick/repository";

// The scheduled tick (PRD 10.11). Steps run in order. A step that fails is reported and the next
// one still runs, so one broken step cannot stop the others. Every step is safe to re-run, and
// two ticks at once are safe too (each step locks its rows with SKIP LOCKED). A step that has not
// started when the 55-second budget is spent is skipped and runs on the next tick.
//
// Built here: T1 (applications), T13 (offers), and the 72-hour terms expiry (gap G-DEAL-5/OQ-37:
// the PRD lists no tick step for it). The other steps are added as their features are built.

export type StepName = "terms_expiry" | "application_auto_close" | "offer_expiry" | "offer_extension";

export type StepResult =
  | { step: StepName; status: "done"; count: number }
  | { step: StepName; status: "failed"; error: { name: string; code: string | null } }
  | { step: StepName; status: "skipped"; reason: "budget" };

export type TickReport = { started_at: string; steps: StepResult[]; complete: boolean };

export type TickDeps = {
  repo: TickRepository;
  deals: DealRepository;
  // Milliseconds since an arbitrary start. Injected so the budget can be tested.
  clock: { now: () => Date; elapsedMs: () => number };
  newRequestId: () => string;
  budgetMs?: number;
  batchSize?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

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

    const plan: { step: StepName; run: () => Promise<number> }[] = [
      {
        step: "application_auto_close",
        run: async () => {
          if (!closeVerdict.ok) throw new Error("the application machine has no auto_close transition");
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
