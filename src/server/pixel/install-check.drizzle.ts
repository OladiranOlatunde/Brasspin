import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { pixelSites } from "@/db/schema";
import type { InstallCheckRepository } from "@/server/pixel/install-check";

// The only SQL for the install check: two timestamps the ingest endpoint wrote. No secret column is selected.
export function createDrizzleInstallCheckRepository(db: Database): InstallCheckRepository {
  return {
    async findSiteSeen(startupId) {
      const rows = await db
        .select({ verifiedAt: pixelSites.verifiedAt, lastEventAt: pixelSites.lastEventAt })
        .from(pixelSites)
        .where(eq(pixelSites.startupId, startupId))
        .limit(1);
      return rows[0] ?? null;
    },
  };
}
