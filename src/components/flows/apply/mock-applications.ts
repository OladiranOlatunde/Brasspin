import type { ApplyDraft } from "./apply-draft";
import { toApplyPayload } from "./apply-payload";
import { validateApplication, type ApplyContext, type ApplyErrors } from "./apply-validation";

// Stand-in for POST /api/v1/offers/{offer}/applications until it is wired. Nothing here is saved or sent.
// Each sample offer behaves one fixed way so every state can be reviewed:
//   lumen-forms-short-clips        you already applied          (duplicate view on load)
//   tidepool-dashboard-walkthrough the offer closes mid-write   (closed, answer kept)
//   pocketbook-cli-review          the first send fails         (server error, then it works)
//   everything else                the send works
export type ExistingApplication = { angle: string; sentOn: string };

export type SubmitResult =
  | { ok: true }
  | { ok: false; reason: "duplicate"; existing: ExistingApplication }
  | { ok: false; reason: "closed" | "error" }
  | { ok: false; reason: "invalid"; errors: ApplyErrors };

const MOCK_LATENCY_MS = 600;

// The sample creator has no profile yet, so the form asks for a name and the 18+ tick (PRD US-04).
export const SAMPLE_CONTEXT: ApplyContext = { firstApplication: true };

const EXISTING: Record<string, ExistingApplication> = {
  "lumen-forms-short-clips": {
    angle: "I'd cut three short clips from a real form I rebuilt with it, and show the before and after.",
    sentOn: "2026-12-02",
  },
};

const CLOSES_WHILE_WRITING = "tidepool-dashboard-walkthrough";
const FAILS_ON_FIRST_SEND = "pocketbook-cli-review";

function later<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), MOCK_LATENCY_MS);
  });
}

export function mockExistingApplication(slug: string): ExistingApplication | null {
  return EXISTING[slug] ?? null;
}

// `attempt` is 1 for the first send of this form, 2 for the next, and so on.
export function mockSubmitApplication(
  slug: string,
  draft: ApplyDraft,
  context: ApplyContext,
  attempt: number,
): Promise<SubmitResult> {
  const errors = validateApplication(draft, context);
  // The server revalidates with the same rules and builds the body from the draft (ER-14).
  if (Object.keys(errors).length > 0 || toApplyPayload(draft, context) === null) {
    return later({ ok: false, reason: "invalid", errors });
  }
  const existing = EXISTING[slug];
  if (existing) return later({ ok: false, reason: "duplicate", existing });
  if (slug === CLOSES_WHILE_WRITING) return later({ ok: false, reason: "closed" });
  if (slug === FAILS_ON_FIRST_SEND && attempt === 1) return later({ ok: false, reason: "error" });
  return later({ ok: true });
}
