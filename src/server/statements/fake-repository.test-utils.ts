import type { Metrics } from "@/server/domain/settlement/types";
import type {
  BlockChange,
  DueDeal,
  FindDue,
  IssueChange,
  LapseChange,
  LoadMetrics,
  RouteChange,
  StatementRunRepository,
} from "@/server/statements/repository";

// In-memory statement-run repository for service tests. It keeps the real one's contract: a write
// moves the deal only if it is still in the status the run read, and returns false otherwise.
export class FakeStatementRunRepository implements StatementRunRepository {
  deals = new Map<string, DueDeal & { moves: string[] }>();
  metrics = new Map<string, Metrics>();
  settlements: { dealId: string; settlementId: string; totalCents: number; version: number; inputs: Record<string, unknown> }[] = [];
  notices: string[] = [];
  flags: string[] = [];
  audits: string[] = [];
  failFor = new Set<string>();

  add(deal: DueDeal, metrics: Metrics): void {
    this.deals.set(deal.id, { ...deal, moves: [] });
    this.metrics.set(deal.id, metrics);
  }

  async findDue(query: FindDue): Promise<DueDeal[]> {
    return [...this.deals.values()]
      .filter((deal) => {
        const due = query.status === "awaiting_founder_review" ? deal.reviewDeadline : deal.settleAfter;
        return deal.status === query.status && due !== null && due.getTime() <= query.dueBy.getTime();
      })
      .slice(0, query.limit);
  }

  async loadMetrics(query: LoadMetrics): Promise<Metrics> {
    if (this.failFor.has(query.dealId)) throw Object.assign(new Error("boom"), { code: "57014" });
    const metrics = this.metrics.get(query.dealId);
    if (!metrics) throw new Error("no metrics");
    return metrics;
  }

  private move(dealId: string, from: string, to: string): (DueDeal & { moves: string[] }) | null {
    const deal = this.deals.get(dealId);
    if (!deal || deal.status !== from) return null;
    deal.status = to;
    deal.moves.push(`${from}>${to}`);
    this.audits.push(`deal.transition:${dealId}`);
    return deal;
  }

  async lapse(change: LapseChange): Promise<boolean> {
    return this.move(change.dealId, change.from, change.to) !== null;
  }

  async routeToReview(change: RouteChange): Promise<boolean> {
    const deal = this.move(change.dealId, change.from, change.to);
    if (!deal) return false;
    deal.reviewDeadline = change.reviewDeadline;
    this.notices.push(`E-14:deal:${change.dealId}:v1`);
    return true;
  }

  async issue(change: IssueChange): Promise<boolean> {
    const deal = this.move(change.dealId, change.from, change.to);
    if (!deal) return false;
    if (change.recordFounderDecision) deal.founderAcceptsReported = change.acceptCreatorReported;
    this.settlements.push({
      dealId: change.dealId,
      settlementId: change.settlementId,
      totalCents: change.settlement.totalCents,
      version: 1,
      inputs: change.inputs,
    });
    this.audits.push(`settlement.issue:${change.dealId}`);
    this.notices.push(`E-15:deal:${change.dealId}:v1:founder`, `E-15:deal:${change.dealId}:v1:creator`);
    return true;
  }

  async flagBlocked(change: BlockChange): Promise<boolean> {
    const key = `${change.dealId}:${change.reason}`;
    if (this.flags.includes(key)) return false;
    this.flags.push(key);
    return true;
  }
}
