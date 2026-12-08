import type { DealForPayment, MarkPaidChange, MarkPaidResult, PaymentRepository } from "@/server/payments/repository";

// An in-memory PaymentRepository. markPaid behaves like the SQL: it applies only while the deal is
// in `from` and has a statement, and writes the confirmation, audit row and notice together.

export type FakeConfirmation = {
  id: string;
  settlementId: string;
  kind: string;
  actorUserId: string;
  method: string;
  reference: string;
  amountCents: number;
};

export class FakePaymentRepository implements PaymentRepository {
  readonly deals = new Map<string, DealForPayment>();
  readonly confirmations: FakeConfirmation[] = [];
  readonly audit: { action: string; entityId: string; actorUserId: string | null }[] = [];
  readonly outbox: { template: string; dealId: string }[] = [];
  markCalls = 0;
  // Runs before markPaid applies, so a test can slip a competing change in first.
  beforeMark: (() => void) | null = null;

  addDeal(deal: DealForPayment): void {
    this.deals.set(deal.dealId, deal);
  }

  async findDealForPayment(dealId: string): Promise<DealForPayment | null> {
    const deal = this.deals.get(dealId);
    return deal ? { ...deal } : null;
  }

  async markPaid(change: MarkPaidChange): Promise<MarkPaidResult | null> {
    this.markCalls += 1;
    this.beforeMark?.();
    const deal = this.deals.get(change.dealId);
    if (!deal || deal.status !== change.from || deal.settlementId === null) return null;
    deal.status = change.to;
    const id = `00000000-0000-4000-8000-${String(this.confirmations.length + 1).padStart(12, "0")}`;
    this.confirmations.push({
      id,
      settlementId: deal.settlementId,
      kind: "founder_marked_paid",
      actorUserId: change.actorUserId,
      method: change.method,
      reference: change.reference,
      amountCents: change.amountCents,
    });
    this.audit.push({ action: "deal.mark_paid", entityId: deal.dealId, actorUserId: change.actorUserId });
    this.outbox.push({ template: "payment.marked_paid", dealId: deal.dealId });
    return {
      confirmationId: id,
      settlementId: deal.settlementId,
      settlementVersion: deal.settlementVersion ?? 1,
      statementTotalCents: deal.totalCents ?? 0,
      markedAt: change.now,
    };
  }
}
