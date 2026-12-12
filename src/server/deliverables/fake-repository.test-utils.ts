import { UniqueViolation } from "@/server/offers/repository";
import type {
  AutoGrantChange,
  DeliverableChange,
  DeliverableContext,
  DeliverableRepository,
  ExtensionDecision,
  ExtensionRecord,
  ExtensionRequest,
  SilenceChange,
} from "@/server/deliverables/repository";

// An in-memory DeliverableRepository. applyChange behaves like the SQL: it applies only while the
// deliverable is still `from` and the deal is still `dealStatus`, writes the post and the audit
// row together, refuses a URL already logged (unless refreshing), and writes nothing otherwise.

export type FakePost = { id: string; platform: string; url: string; postedAt: Date; disclosureAttested: boolean; ownerVerified: boolean };

export class FakeDeliverableRepository implements DeliverableRepository {
  readonly deliverables = new Map<string, DeliverableContext & { approvedAt: Date | null }>();
  readonly posts = new Map<string, FakePost[]>();
  readonly audit: { action: string; entityId: string; actorUserId: string | null; after: Record<string, unknown> }[] = [];
  readonly extensions = new Map<string, ExtensionRecord>();
  applyCalls = 0;
  // Runs before applyChange applies, so a test can slip a competing change in first.
  beforeApply: (() => void) | null = null;

  add(ctx: DeliverableContext): void {
    this.deliverables.set(ctx.deliverableId, { ...ctx, approvedAt: null });
  }

  async findDeliverable(deliverableId: string): Promise<DeliverableContext | null> {
    return this.deliverables.get(deliverableId) ?? null;
  }

  async applyChange(change: DeliverableChange): Promise<boolean> {
    this.applyCalls += 1;
    this.beforeApply?.();
    const row = this.deliverables.get(change.deliverableId);
    if (!row || row.status !== change.from || row.dealStatus !== change.dealStatus) return false;
    const posts = this.posts.get(change.deliverableId) ?? [];
    if (change.post) {
      const same = posts.find((post) => post.url === change.post?.url);
      if (same && !change.post.refreshIfExists) throw new UniqueViolation("deliverable_posts_deliverable_url_unique");
      if (same) {
        same.postedAt = change.post.postedAt;
        same.disclosureAttested = change.post.disclosureAttested;
      } else {
        posts.push({
          id: change.post.id,
          platform: change.post.platform,
          url: change.post.url,
          postedAt: change.post.postedAt,
          disclosureAttested: change.post.disclosureAttested,
          ownerVerified: change.post.ownerVerified,
        });
      }
      this.posts.set(change.deliverableId, posts);
    }
    this.deliverables.set(change.deliverableId, {
      ...row,
      status: change.to,
      draftUrl: change.draftUrl ?? row.draftUrl,
      firstPostedAt: row.firstPostedAt ?? change.firstPostedAt ?? null,
      approvedAt: change.approvedAt ?? row.approvedAt,
      fixRequestedAt: change.fixRequestedAt ?? row.fixRequestedAt,
    });
    this.audit.push({
      action: change.audit.action,
      entityId: change.deliverableId,
      actorUserId: change.audit.actorUserId,
      after: { status: change.to, ...change.audit.detail },
    });
    return true;
  }

  async approveOnSilence(change: SilenceChange): Promise<string[]> {
    const moved: string[] = [];
    for (const row of this.deliverables.values()) {
      if (row.status !== change.from || row.dealStatus !== change.dealStatus) continue;
      const newest = Math.max(0, ...(this.posts.get(row.deliverableId) ?? []).map((post) => post.postedAt.getTime()));
      if (newest === 0 || newest > change.cutoff.getTime()) continue;
      this.deliverables.set(row.deliverableId, { ...row, status: change.to, approvedAt: change.now });
      this.audit.push({ action: "deliverable.approve_on_silence", entityId: row.deliverableId, actorUserId: null, after: { status: change.to } });
      moved.push(row.deliverableId);
    }
    return moved;
  }

  async rejectOnSilence(change: SilenceChange): Promise<string[]> {
    const moved: string[] = [];
    for (const row of this.deliverables.values()) {
      if (row.status !== change.from || row.dealStatus !== change.dealStatus) continue;
      if (row.fixRequestedAt === null || row.fixRequestedAt.getTime() > change.cutoff.getTime()) continue;
      this.deliverables.set(row.deliverableId, { ...row, status: change.to });
      this.audit.push({ action: "deliverable.reject_on_silence", entityId: row.deliverableId, actorUserId: null, after: { status: change.to } });
      moved.push(row.deliverableId);
    }
    return moved;
  }

  async findExtension(deliverableId: string): Promise<ExtensionRecord | null> {
    return this.extensions.get(deliverableId) ?? null;
  }

  async requestExtension(request: ExtensionRequest): Promise<boolean> {
    const row = this.deliverables.get(request.deliverableId);
    if (!row || !request.eligibleStatuses.includes(row.status) || row.dealStatus !== request.dealStatus) return false;
    if (row.dueAt.getTime() <= request.now.getTime() || this.extensions.has(request.deliverableId)) return false;
    this.extensions.set(request.deliverableId, { status: "requested", requestedDays: request.days, requestedAt: request.now, decidedAt: null });
    this.audit.push({ action: "deliverable.extension_requested", entityId: request.deliverableId, actorUserId: request.actorUserId, after: { requested_days: request.days } });
    return true;
  }

  async decideExtension(decision: ExtensionDecision): Promise<Date | null> {
    const row = this.deliverables.get(decision.deliverableId);
    const extension = this.extensions.get(decision.deliverableId);
    if (!row || !extension || extension.status !== decision.from || row.dealStatus !== decision.dealStatus) return null;
    const dueAt = new Date(row.dueAt.getTime() + decision.grantDays * 86_400_000);
    this.extensions.set(decision.deliverableId, { ...extension, status: decision.to, decidedAt: decision.now });
    this.deliverables.set(decision.deliverableId, { ...row, dueAt });
    this.audit.push({ action: `deliverable.extension_${decision.to}`, entityId: decision.deliverableId, actorUserId: decision.actorUserId, after: { granted_days: decision.grantDays } });
    return dueAt;
  }

  async autoGrantExtensions(change: AutoGrantChange): Promise<string[]> {
    const moved: string[] = [];
    for (const [deliverableId, extension] of this.extensions) {
      const row = this.deliverables.get(deliverableId);
      if (!row || extension.status !== change.from || row.dealStatus !== change.dealStatus) continue;
      if (extension.requestedAt.getTime() > change.cutoff.getTime()) continue;
      const days = Math.min(extension.requestedDays, change.maxDays);
      this.extensions.set(deliverableId, { ...extension, status: change.to, decidedAt: change.now });
      this.deliverables.set(deliverableId, { ...row, dueAt: new Date(row.dueAt.getTime() + days * 86_400_000) });
      this.audit.push({ action: "deliverable.extension_auto_granted", entityId: deliverableId, actorUserId: null, after: { granted_days: days } });
      moved.push(deliverableId);
    }
    return moved;
  }
}
