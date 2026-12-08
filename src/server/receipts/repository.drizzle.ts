import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, receipts, startups } from "@/db/schema";
import type { ReceiptPayload } from "@/server/domain/receipt";
import type { ReceiptForDeal, ReceiptRepository } from "@/server/receipts/repository";

export function createDrizzleReceiptRepository(db: Database): ReceiptRepository {
  return {
    async findForDeal(dealId: string): Promise<ReceiptForDeal | null> {
      const rows = await db
        .select({
          dealId: deals.id,
          creatorUserId: creators.userId,
          founderUserId: startups.ownerUserId,
          startupName: startups.name,
          creatorHandle: creators.handle,
          creatorDisplayName: creators.displayName,
          receiptId: receipts.id,
          payload: receipts.payload,
          contentHash: receipts.contentHash,
          canonVersion: receipts.canonVersion,
          isPublic: receipts.isPublic,
          allowSearchEngines: receipts.allowSearchEngines,
          showSpend: receipts.showSpend,
          voidedAt: receipts.voidedAt,
          createdAt: receipts.createdAt,
        })
        .from(deals)
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .leftJoin(receipts, eq(receipts.dealId, deals.id))
        .where(eq(deals.id, dealId))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        dealId: row.dealId,
        creatorUserId: row.creatorUserId,
        founderUserId: row.founderUserId,
        parties: { startupName: row.startupName, creatorHandle: row.creatorHandle, creatorDisplayName: row.creatorDisplayName },
        receipt:
          row.receiptId === null
            ? null
            : {
                id: row.receiptId,
                dealId: row.dealId,
                payload: row.payload as unknown as ReceiptPayload,
                contentHash: row.contentHash as string,
                canonVersion: row.canonVersion as number,
                isPublic: row.isPublic as boolean,
                allowSearchEngines: row.allowSearchEngines as boolean,
                showSpend: row.showSpend as boolean,
                voidedAt: row.voidedAt,
                createdAt: row.createdAt as Date,
              },
      };
    },
  };
}
