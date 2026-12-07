import { EXTENSION_MAX_DAYS } from "@/config/constants";
import {
  isValidDraftUrl,
  isValidPostUrl,
  type DraftInput,
  type ExtensionInput,
  type PostInput,
} from "@/server/domain/deliverable-input";
import type { ValidationDetail } from "@/server/domain/offer-input";
import { deliverableMachine, transitionDeal, transitionDeliverable } from "@/server/domain/states";
import type { ApiErrorCode } from "@/server/http/error-response";
import { UniqueViolation } from "@/server/offers/repository";
import { can } from "@/server/policy/can";
import type { DeliverableContext, DeliverableRepository } from "@/server/deliverables/repository";

// The deliverable workflow (PRD US-06, 10.5.4, 10.6.3). The creator logs a private draft and the
// live post; the founder approves, asks for changes, or asks for one fix. Silence is handled by the
// tick. Every move goes through the deliverable state machine, and only while the deal is active.

export type ServiceFailure = {
  ok: false;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  extra?: Record<string, unknown>;
};
export type ServiceResult<T> = { ok: true; value: T } | ServiceFailure;

export type DeliverableServiceDeps = {
  repo: DeliverableRepository;
  now: () => Date;
  newId: () => string;
};

export type DeliverableView = { deliverable_id: string; status: string };
export type ExtensionView = { deliverable_id: string; extension_status: string; requested_days: number; due_at: string };
export type PostedView = DeliverableView & { post_id: string; owner_verified: boolean };

const fail = (code: ApiErrorCode, message: string, details?: unknown, extra?: Record<string, unknown>): ServiceFailure => ({
  ok: false,
  code,
  message,
  details,
  extra,
});
const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });
const invalid = (field: string, rule: string, message: string): ServiceFailure =>
  fail("validation_error", message, [{ field, rule, message } satisfies ValidationDetail]);

// The status a deal has while work is under way, read from the deal machine (confirm -> active).
const ACTIVE_DEAL = (() => {
  const verdict = transitionDeal("awaiting_confirmation", "confirm", "creator", { withinConfirmationWindow: true });
  if (!verdict.ok) throw new Error("the deal machine has no confirm transition");
  return verdict.to;
})();

// Deliverables whose work is not yet posted: the only ones an extension can still help (F-45
// "before the due date"). Read from the machine's own statuses, not typed in again.
const NOT_YET_POSTED = ["pending", "draft_submitted", "changes_requested", "draft_approved"] as const;

export function createDeliverableService(deps: DeliverableServiceDeps) {
  const { repo } = deps;

  async function load(userId: string, deliverableId: string, role: "creator" | "founder"): Promise<ServiceResult<DeliverableContext>> {
    const ctx = await repo.findDeliverable(deliverableId);
    const resource = ctx && { creatorUserId: ctx.creatorUserId, founderUserId: ctx.founderUserId };
    // Not a party: the same answer as no such deliverable, so ids cannot be probed.
    if (!ctx || !resource || !can({ id: userId }, "deal:read", resource)) return fail("not_found", "Deliverable not found.");
    const action = role === "creator" ? "deliverable:submit" : "deliverable:review";
    if (!can({ id: userId }, action, resource)) {
      return fail("forbidden", role === "creator" ? "Only the creator can do this." : "Only the founder can do this.");
    }
    if (ctx.dealStatus !== ACTIVE_DEAL) {
      return fail("state_conflict", `This deal is ${ctx.dealStatus}, so its deliverables cannot change.`, undefined, { allowed: [] });
    }
    return ok(ctx);
  }

  const conflict = (ctx: DeliverableContext, what: string): ServiceFailure =>
    fail("state_conflict", `A deliverable that is ${ctx.status} cannot ${what}.`, undefined, { allowed: [] });

  const changed = async (ctx: DeliverableContext): Promise<ServiceFailure> => {
    const now = await repo.findDeliverable(ctx.deliverableId);
    return fail("state_conflict", "The deliverable changed while it was being updated. Check its status and try again.", undefined, {
      allowed: [],
      status: now?.status ?? ctx.status,
    });
  };

  // ---- extension requests (F-45) ----

  const extensionView = (ctx: DeliverableContext, status: string, days: number, dueAt: Date): ExtensionView => ({
    deliverable_id: ctx.deliverableId,
    extension_status: status,
    requested_days: days,
    due_at: dueAt.toISOString(),
  });

  async function requestExtension(userId: string, id: string, input: ExtensionInput, requestId: string): Promise<ServiceResult<ExtensionView>> {
    const loaded = await load(userId, id, "creator");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    if (input.days < 1 || input.days > EXTENSION_MAX_DAYS || !Number.isInteger(input.days)) {
      return invalid("days", "range", `Ask for between 1 and ${EXTENSION_MAX_DAYS} days.`);
    }
    // Double click, or a second try: one request per deliverable, whatever became of the first.
    const existing = await repo.findExtension(id);
    if (existing) {
      return fail("state_conflict", "You have already asked for more time on this deliverable. Each one gets a single request.", undefined, {
        allowed: [],
        extension_status: existing.status,
      });
    }
    if (!(NOT_YET_POSTED as readonly string[]).includes(ctx.status)) {
      return conflict(ctx, "take an extension");
    }
    const now = deps.now();
    if (ctx.dueAt.getTime() <= now.getTime()) {
      return fail("state_conflict", "The due date has passed, so it is too late to ask for more time. Message the founder instead.", undefined, { allowed: [] });
    }
    const done = await repo.requestExtension({
      deliverableId: id,
      extensionId: deps.newId(),
      days: input.days,
      now,
      eligibleStatuses: NOT_YET_POSTED,
      dealStatus: ACTIVE_DEAL,
      actorUserId: userId,
      requestId,
    });
    if (!done) return changed(ctx);
    return ok(extensionView(ctx, "requested", input.days, ctx.dueAt));
  }

  // Accept grants the days asked for; decline grants none. No reliability event either way.
  async function decideExtension(userId: string, id: string, accept: boolean, requestId: string): Promise<ServiceResult<ExtensionView>> {
    const loaded = await load(userId, id, "founder");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    const existing = await repo.findExtension(id);
    if (!existing) return fail("not_found", "There is no extension request on this deliverable.");
    const to = accept ? "granted" : "declined";
    // Double click: the same decision again changes nothing.
    if (existing.status === to) return ok(extensionView(ctx, to, existing.requestedDays, ctx.dueAt));
    if (existing.status !== "requested") {
      return fail("state_conflict", `This request was already ${existing.status.replace("_", " ")}.`, undefined, {
        allowed: [],
        extension_status: existing.status,
      });
    }
    const dueAt = await repo.decideExtension({
      deliverableId: id,
      from: "requested",
      to,
      grantDays: accept ? existing.requestedDays : 0,
      dealStatus: ACTIVE_DEAL,
      now: deps.now(),
      actorUserId: userId,
      requestId,
    });
    if (!dueAt) return changed(ctx);
    return ok(extensionView(ctx, to, existing.requestedDays, dueAt));
  }

  // ---- creator ----

  async function submitDraft(userId: string, id: string, input: DraftInput, requestId: string): Promise<ServiceResult<DeliverableView>> {
    const loaded = await load(userId, id, "creator");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    if (!isValidDraftUrl(input.url)) {
      return invalid("url", "draft_host", "Paste a private link from Loom, Google Drive, YouTube (unlisted) or TikTok.");
    }
    // Double click: the same link again changes nothing.
    if (ctx.status === "draft_submitted" && ctx.draftUrl === input.url) return ok({ deliverable_id: id, status: ctx.status });

    const event = ctx.status === "changes_requested" ? "resubmit_draft" : "submit_draft";
    const verdict = transitionDeliverable(ctx.status, event, "creator", { draftLinkRequired: ctx.requireDraftLink });
    if (!verdict.ok) {
      if (verdict.reason === "guard_failed") return conflict(ctx, "take a draft: this offer does not ask for one");
      return conflict(ctx, "take a draft");
    }
    const done = await repo.applyChange({
      deliverableId: id,
      from: verdict.from,
      to: verdict.to,
      dealStatus: ACTIVE_DEAL,
      draftUrl: input.url,
      audit: { actorUserId: userId, actorKind: "user", action: "deliverable.draft_submitted", detail: { event }, requestId },
    });
    return done ? ok({ deliverable_id: id, status: verdict.to }) : changed(ctx);
  }

  // Shared by logging the first post, a cross-post, and a resubmission.
  function checkPost(ctx: DeliverableContext, input: PostInput): ServiceFailure | null {
    if (!ctx.offerPlatforms?.includes(input.platform)) {
      return invalid("platform", "not_in_offer", "This offer does not list that platform. Post on one of the offer's platforms.");
    }
    if (!isValidPostUrl(input.platform, input.url)) {
      return invalid("url", "post_host", "Paste the public https link to your post on that platform.");
    }
    if (ctx.disclosureRequired && !input.disclosure_attested) {
      return invalid("disclosure_attested", "required", "Confirm that your post clearly discloses it is paid (for example #ad).");
    }
    return null;
  }

  async function writePost(
    userId: string,
    ctx: DeliverableContext,
    input: PostInput,
    requestId: string,
    kind: { event: "log_post" | "resubmit" | "cross_post"; from: string; to: string },
  ): Promise<ServiceResult<PostedView>> {
    const now = deps.now();
    const postId = deps.newId();
    try {
      const done = await repo.applyChange({
        deliverableId: ctx.deliverableId,
        from: kind.from,
        to: kind.to,
        dealStatus: ACTIVE_DEAL,
        // The first post starts the measurement window (US-06); later ones leave it alone.
        firstPostedAt: now,
        post: {
          id: postId,
          platform: input.platform,
          url: input.url,
          postedAt: now,
          disclosureAttested: input.disclosure_attested,
          // Handle verification of the posting account is not built, so no post is marked verified.
          ownerVerified: false,
          refreshIfExists: kind.event === "resubmit",
        },
        audit: {
          actorUserId: userId,
          actorKind: "user",
          action: `deliverable.${kind.event}`,
          detail: { platform: input.platform, post_id: postId },
          requestId,
        },
      });
      if (!done) return changed(ctx);
    } catch (error) {
      if (error instanceof UniqueViolation) {
        return fail("state_conflict", "That post is already logged for this deliverable.", undefined, { allowed: [] });
      }
      throw error;
    }
    return ok({ deliverable_id: ctx.deliverableId, status: kind.to, post_id: postId, owner_verified: false });
  }

  async function logPost(userId: string, id: string, input: PostInput, requestId: string): Promise<ServiceResult<PostedView>> {
    const loaded = await load(userId, id, "creator");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    const bad = checkPost(ctx, input);
    if (bad) return bad;

    // Cross-posts of a deliverable that is already posted are added as posts of the same
    // deliverable; views never add up across platforms (US-06).
    if (ctx.status === "posted") {
      return writePost(userId, ctx, input, requestId, { event: "cross_post", from: "posted", to: "posted" });
    }
    const verdict = transitionDeliverable(ctx.status, "log_post", "creator", { postUrlValid: true, disclosureAttestedIfRequired: true });
    if (!verdict.ok) return conflict(ctx, "take a post");
    return writePost(userId, ctx, input, requestId, { event: "log_post", from: verdict.from, to: verdict.to });
  }

  async function resubmit(userId: string, id: string, input: PostInput, requestId: string): Promise<ServiceResult<PostedView>> {
    const loaded = await load(userId, id, "creator");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    const verdict = transitionDeliverable(ctx.status, "resubmit", "creator");
    if (!verdict.ok) return conflict(ctx, "be resubmitted");
    const bad = checkPost(ctx, input);
    if (bad) return bad;
    return writePost(userId, ctx, input, requestId, { event: "resubmit", from: verdict.from, to: verdict.to });
  }

  // ---- founder ----

  async function review(
    userId: string,
    id: string,
    requestId: string,
    spec: {
      event: "approve_draft" | "request_changes" | "approve" | "request_fix";
      what: string;
      note?: string;
      stamp?: "approvedAt" | "fixRequestedAt";
    },
  ): Promise<ServiceResult<DeliverableView>> {
    const loaded = await load(userId, id, "founder");
    if (!loaded.ok) return loaded;
    const ctx = loaded.value;
    const verdict = transitionDeliverable(ctx.status, spec.event, "founder", { fixNotYetRequested: ctx.fixRequestedAt === null });
    if (!verdict.ok) {
      // Double click: the deliverable is already where this action would put it.
      const target = deliverableMachine.transitions.find((transition) => transition.event === spec.event)?.to;
      if (target !== undefined && ctx.status === target) return ok({ deliverable_id: id, status: ctx.status });
      if (verdict.reason === "guard_failed") {
        return fail("state_conflict", "You have already asked for a fix on this deliverable. You can approve it.", undefined, { allowed: ["approve"] });
      }
      return conflict(ctx, spec.what);
    }
    const now = deps.now();
    const done = await repo.applyChange({
      deliverableId: id,
      from: verdict.from,
      to: verdict.to,
      dealStatus: ACTIVE_DEAL,
      ...(spec.stamp === "approvedAt" ? { approvedAt: now } : {}),
      ...(spec.stamp === "fixRequestedAt" ? { fixRequestedAt: now } : {}),
      audit: {
        actorUserId: userId,
        actorKind: "user",
        action: `deliverable.${spec.event}`,
        // The note lives only in the audit row: no column holds it (see the PR).
        detail: spec.note === undefined ? {} : { note: spec.note },
        requestId,
      },
    });
    return done ? ok({ deliverable_id: id, status: verdict.to }) : changed(ctx);
  }

  return {
    requestExtension,
    acceptExtension: (userId: string, id: string, requestId: string) => decideExtension(userId, id, true, requestId),
    declineExtension: (userId: string, id: string, requestId: string) => decideExtension(userId, id, false, requestId),
    submitDraft,
    logPost,
    resubmit,
    approveDraft: (userId: string, id: string, requestId: string) =>
      review(userId, id, requestId, { event: "approve_draft", what: "have its draft approved" }),
    requestChanges: (userId: string, id: string, note: string, requestId: string) =>
      review(userId, id, requestId, { event: "request_changes", what: "have changes requested", note }),
    approve: (userId: string, id: string, requestId: string) =>
      review(userId, id, requestId, { event: "approve", what: "be approved", stamp: "approvedAt" }),
    requestFix: (userId: string, id: string, note: string | undefined, requestId: string) =>
      review(userId, id, requestId, { event: "request_fix", what: "have a fix requested", note, stamp: "fixRequestedAt" }),
  };
}

export type DeliverableService = ReturnType<typeof createDeliverableService>;
export type { ServiceFailure as DeliverableServiceFailure };
