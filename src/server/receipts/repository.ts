import type { ReceiptBasis, ReceiptParties, StoredReceipt } from "@/server/domain/receipt";

// What reading a receipt needs (PRD 10.5.3, US-12). Issuing one is not here: it is written in the
// same statement as the deal's move, by the acknowledgement and deals repositories.

export type ReceiptForDeal = {
  dealId: string;
  creatorUserId: string;
  founderUserId: string;
  parties: ReceiptParties;
  // Null while the deal has no receipt (not completed through an acknowledgement or a creator resolution).
  receipt: StoredReceipt | null;
};

export interface ReceiptRepository {
  findForDeal(dealId: string): Promise<ReceiptForDeal | null>;
}

export type { ReceiptBasis };
