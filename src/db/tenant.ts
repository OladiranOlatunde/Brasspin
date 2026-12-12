import { sql } from "drizzle-orm";
import type { Database } from "@/db/connect";

// withTenant: the request identity for row-level security (ADR-042, founder ruling 4 of 7 Dec 2026).
//
// USAGE
//   import { withTenant } from "@/db/tenant";
//   const result = await withTenant(db, { userId, role: "user" }, async (tx) => {
//     return repository(tx).listMyDeals();      // every statement here runs in ONE transaction
//   });
//
// WHAT IT DOES
//   1. Rejects an invalid context (userId must be a uuid, role one of TENANT_ROLES) BEFORE any SQL.
//   2. Opens db.transaction, then runs `select set_config('app.user_id', $1, true), set_config('app.role', $2, true)`
//      with both values as bind parameters. is_local = true means the setting lives until COMMIT or ROLLBACK and
//      then disappears; it never reaches the pooled connection's session state (ADR-041).
//   3. Calls fn(tx). Use `tx` for every query inside; never the outer `db`, which would run on another connection.
//   4. Nested use inside fn: withTenant(tx, sameCtx, inner) reuses the same transaction. A different ctx throws
//      TenantContextError; it never overrides the identity silently.
//
// RULES FOR CALLERS
//   - Webhooks, the tick, the operator area, ingest and Auth.js use the system path (withSystem, next PR), not this.
//   - Anonymous requests set nothing: policies then deny every tenant table. Public reads are policies on published
//     rows only (ADR-042 section 4).
//   - Never set app.* at session scope (the SET statement, or set_config with is_local false), and never build the
//     value into the SQL text. tenant.static.test.ts greps for it.
//   - The identity is "which user is asking", not a permission. can() still decides what the user may do.

export const TENANT_ROLES = ["user", "operator"] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export type TenantContext = {
  // The authenticated user's id (users.id). Validated as a uuid before any SQL.
  userId: string;
  // Reserved. Policies grant nothing from this value alone (a forged value must not widen access, ADR-042 section 3.3).
  role: TenantRole;
};

// The transaction handle handed to fn: the same drizzle transaction type the repositories already use.
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class TenantContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantContextError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A transaction opened by withTenant, with the context it was opened for. A WeakMap, so nothing is retained.
const openContexts = new WeakMap<object, TenantContext>();

function validate(ctx: TenantContext): TenantContext {
  // The message never contains the rejected value: it can be attacker-controlled.
  if (typeof ctx?.userId !== "string" || !UUID.test(ctx.userId)) {
    throw new TenantContextError("withTenant: userId must be a uuid");
  }
  if (!(TENANT_ROLES as readonly unknown[]).includes(ctx.role)) {
    throw new TenantContextError("withTenant: role must be 'user' or 'operator'");
  }
  return { userId: ctx.userId.toLowerCase(), role: ctx.role };
}

export async function withTenant<T>(db: Database | Tx, ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const context = validate(ctx);

  const open = openContexts.get(db);
  if (open) {
    if (open.userId !== context.userId || open.role !== context.role) {
      throw new TenantContextError("withTenant: nested call with a different context");
    }
    return fn(db as Tx);
  }
  if (!("$client" in db)) {
    // A transaction we did not open: its identity is unknown, so it cannot be reused safely.
    throw new TenantContextError("withTenant: pass the database, or the tx given by withTenant");
  }

  return (db as Database).transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.user_id', ${context.userId}, true), set_config('app.role', ${context.role}, true)`,
    );
    openContexts.set(tx, context);
    try {
      return await fn(tx);
    } finally {
      openContexts.delete(tx);
    }
  });
}
