import type { ReceiptBasis } from "@/server/domain/receipt";
import { UniqueViolation } from "@/server/offers/repository";
import type {
  ConfirmChange,
  ConfirmedDeliverable,
  DealForConfirm,
  DealRepository,
  ExpireChange,
  ResolveDisputeChange,
} from "@/server/deals/repository";

// An in-memory DealRepository. confirmDeal behaves like the SQL: it applies only while the deal
// is in `from` and the window has not passed, writes deliverables and links together, and refuses
// a taken link code. expireUnconfirmed frees one slot per expired deal.

export type FakeDealRow = DealForConfirm & { offerId: string };

export class FakeDealRepository implements DealRepository {
  readonly deals = new Map<string, FakeDealRow>();
  readonly deliverables = new Map<string, (ConfirmedDeliverable & { dealId: string; destinationUrl: string })[]>();
  readonly slotsFilled = new Map<string, number>();
  readonly codes = new Set<string>();
  readonly audit: { action: string; entityId: string; actorUserId: string | null }[] = [];
  confirmCalls = 0;
  // Runs before confirmDeal applies, so a test can slip a competing change in first.
  beforeConfirm: (() => void) | null = null;

  addDeal(deal: FakeDealRow): void {
    this.deals.set(deal.dealId, deal);
  }

  async findDealForConfirm(dealId: string): Promise<DealForConfirm | null> {
    return this.deals.get(dealId) ?? null;
  }

  async listConfirmedDeliverables(dealId: string): Promise<ConfirmedDeliverable[]> {
    return [...(this.deliverables.get(dealId) ?? [])].sort((a, b) => a.seq - b.seq);
  }

  async confirmDeal(change: ConfirmChange): Promise<boolean> {
    this.confirmCalls += 1;
    this.beforeConfirm?.();
    const deal = this.deals.get(change.dealId);
    if (!deal || deal.status !== change.from) return false;
    if (deal.confirmBy === null || deal.confirmBy.getTime() < change.confirmedAt.getTime()) return false;
    for (const row of change.deliverables) {
      if (this.codes.has(row.code)) throw new UniqueViolation("tracking_links_code_key");
    }
    for (const row of change.deliverables) this.codes.add(row.code);
    this.deals.set(change.dealId, { ...deal, status: change.to, confirmedAt: change.confirmedAt });
    this.deliverables.set(
      change.dealId,
      change.deliverables.map((row) => ({
        deliverableId: row.id,
        seq: row.seq,
        title: row.title,
        dueAt: row.dueAt,
        code: row.code,
        dealId: change.dealId,
        destinationUrl: row.destinationUrl,
      })),
    );
    this.audit.push({ action: "deal.confirm", entityId: change.dealId, actorUserId: change.actorUserId });
    return true;
  }

  async expireUnconfirmed(change: ExpireChange): Promise<string[]> {
    const expired: string[] = [];
    for (const deal of this.deals.values()) {
      if (deal.status !== change.from || deal.confirmBy === null || deal.confirmBy.getTime() >= change.now.getTime()) continue;
      this.deals.set(deal.dealId, { ...deal, status: change.to });
      this.slotsFilled.set(deal.offerId, (this.slotsFilled.get(deal.offerId) ?? 0) - 1);
      this.audit.push({ action: "deal.expire_unconfirmed", entityId: deal.dealId, actorUserId: null });
      expired.push(deal.dealId);
    }
    return expired;
  }

  receipts: { dealId: string; payload: unknown }[] = [];
  basis: ReceiptBasis | null = null;

  async findReceiptBasis(dealId: string): Promise<ReceiptBasis | null> {
    return this.basis && this.basis.dealId === dealId ? this.basis : null;
  }

  async resolveDispute(change: ResolveDisputeChange): Promise<boolean> {
    const deal = this.deals.get(change.dealId);
    if (!deal || deal.status !== change.from) return false;
    if (change.receipt) this.receipts.push({ dealId: change.dealId, payload: change.receipt.payload });
    this.deals.set(change.dealId, { ...deal, status: change.to });
    this.audit.push({ action: "deal.resolve_dispute", entityId: change.dealId, actorUserId: change.actorUserId });
    return true;
  }
}
