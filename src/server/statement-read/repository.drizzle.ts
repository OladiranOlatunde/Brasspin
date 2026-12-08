import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { creators, deals, settlements, startups } from "@/db/schema";
import type { StatementLine, StatementRow } from "@/server/domain/statement-view";
import type { DealForStatement, StatementReadRepository } from "@/server/statement-read/repository";

// The only module that writes SQL for reading a statement. Selects named columns only: the
// payment_confirmations table (method, reference, amount) is never read here.

export function createDrizzleStatementReadRepository(db: Database): StatementReadRepository {
  return {
    async findDealForStatement(dealId: string): Promise<DealForStatement | null> {
      const rows = await db
        .select({ dealId: deals.id, status: deals.status, creatorUserId: creators.userId, founderUserId: startups.ownerUserId })
        .from(deals)
        .innerJoin(startups, eq(deals.startupId, startups.id))
        .innerJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deals.id, dealId))
        .limit(1);
      return rows[0] ?? null;
    },

    async listStatements(dealId: string): Promise<StatementRow[]> {
      const rows = await db
        .select({
          version: settlements.version,
          issuedAt: settlements.issuedAt,
          termsHash: settlements.termsHash,
          inputsHash: settlements.inputsHash,
          lines: settlements.lines,
          baseCents: settlements.baseCents,
          bonusCents: settlements.bonusCents,
          totalCents: settlements.totalCents,
          excludedWouldAddCents: settlements.excludedWouldAddCents,
          revisionReason: settlements.revisionReason,
        })
        .from(settlements)
        .where(eq(settlements.dealId, dealId))
        .orderBy(asc(settlements.version));
      return rows.map((row) => ({ ...row, lines: row.lines as StatementLine[] }));
    },
  };
}
