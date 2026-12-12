import type { StatementRow } from "@/server/domain/statement-view";

// What reading a deal's statement needs (PRD 10.6.2 "Statement: GET /deals/{id}/statement").
// Read only.

export type DealForStatement = {
  dealId: string;
  status: string;
  creatorUserId: string;
  founderUserId: string;
};

export interface StatementReadRepository {
  findDealForStatement(dealId: string): Promise<DealForStatement | null>;
  // Every settlements row of the deal. Order is not promised; the view sorts.
  listStatements(dealId: string): Promise<StatementRow[]>;
}
