import { sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import type { Tx } from "@/db/tenant";

// withSystem: the system path of row-level security (ADR-042 section 3.2).
//
// For callers that act for nobody, or for a credential other than a session: webhooks, the tick, the operator area,
// event ingest, the Auth.js adapter, the invite-token and tracking-link lookups, the email sender.
//
//   import { getSystemDatabase } from "@/db/client";
//   const systemDb = getSystemDatabase(env.systemDatabaseUrl);   // the bp_system login, its own small pool
//   await withSystem(systemDb, async (tx) => repository(tx).expireStale());
//
// It opens a transaction and first runs `select current_user`; it throws SystemRoleError unless the answer is
// 'bp_system'. So passing the user pool (bp_app) by mistake fails loudly instead of silently running as the user.
// It writes nothing to app.*: the system role has its own policies and needs no identity. Nested withSystem(tx, ...)
// reuses the transaction. A transaction it did not open (for example a withTenant one) is refused.

export const SYSTEM_ROLE = "bp_system";

export class SystemRoleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SystemRoleError";
  }
}

// Transactions opened by withSystem. A WeakSet, so nothing is retained.
const openSystem = new WeakSet<object>();

export async function withSystem<T>(db: Database | Tx, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (openSystem.has(db)) return fn(db as Tx);
  if (!("$client" in db)) {
    throw new SystemRoleError("withSystem: pass the system database, or the tx given by withSystem");
  }
  return (db as Database).transaction(async (tx) => {
    const result = await tx.execute(sql`select current_user as role`);
    const role = (result.rows[0] as { role?: string } | undefined)?.role;
    // The message names the expected role only, never the connection or the role found.
    if (role !== SYSTEM_ROLE) throw new SystemRoleError(`withSystem: the connection is not the ${SYSTEM_ROLE} login`);
    openSystem.add(tx);
    try {
      return await fn(tx);
    } finally {
      openSystem.delete(tx);
    }
  });
}
