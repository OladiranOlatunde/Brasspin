# ADR-041: node-postgres replaces the Neon HTTP driver; the middleware runs on the Node.js runtime

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling 5 of 7 December 2026 (`docs/architecture/founder-rulings-2026-12-07-b9.md`): `pg` pool, Node.js middleware. Built and merged in #139 (`907a134`). Status line updated by the Architect on 12 December 2026; the body is unchanged. |
| **Date** | 7 December 2026 |
| **Author** | Backend Engineer |
| **Resolves** | The hosting ruling of 7 December (ADR-033 Option A: a Node web service plus Render Postgres) cannot work with `@neondatabase/serverless` |
| **Amends** | ADR-037 (the public-page limit no longer runs on the Edge runtime). ADR-016 is unchanged. |
| **Changes PRD text?** | No |

## 1. Context

*Fact (read in the code).* `src/db/client.ts` used `@neondatabase/serverless` with `drizzle-orm/neon-http`. That driver sends each statement over HTTP to a Neon endpoint, so it cannot reach Render Postgres or any plain Postgres. It also has no interactive transactions, which is why four repositories used `db.batch`.

## 2. Decision

*Proposal.*

1. **Driver.** `pg.Pool` through `drizzle-orm/node-postgres`, in `src/db/connect.ts` (re-exported by `src/db/client.ts`, which keeps the `server-only` guard). The pool is lazy and cached per URL. TLS comes from the connection string. A missing `DATABASE_URL` raises one clear error that never contains the URL.
2. **Pool settings** (named constants in `src/config/constants.ts`): `max` 10, `idleTimeoutMillis` 30 000, `connectionTimeoutMillis` 5 000, `statement_timeout` 15 000 ms set as a connection option (once per connection, not per query). Reason: one Node process; 10 stays far below a small managed Postgres connection limit; a saturated pool becomes an error after 5 s, not a hang; a runaway query is cancelled by the server.
3. **Batches become transactions.** The four `db.batch` call sites (offers `insertOffer`, startups `insertStartup`, invites `createCreator`, applications `createApplication`) become `db.transaction(async (tx) => ...)`. Same statements, same order, one transaction, any error rolls back everything. The test harness no longer needs its `batch` shim and now runs the application's driver.
4. **Middleware runtime.** `src/middleware.ts` sets `runtime: "nodejs"` (Node.js middleware, stable in Next 15.5; the repository has 15.5.29) and uses the shared pool. **Why this over moving the limiter into route handlers:** it keeps the limiter in the same place with the same matcher, so no public page can lose its limit by being left out of a wrapper; there is one change to review, not one per route. **Cost:** the middleware runs on the Node server, not the Edge, which is what Option A deploys anyway. The Web Crypto key derivation stays (it works on Node and a test pins it to the Node derivation), so a later move back to the Edge is not blocked by the code.
5. **Dependency.** `pg` moves from devDependencies to dependencies; `@neondatabase/serverless` is removed. `@types/pg` stays a dev dependency. (The lockfile keeps `@neondatabase/serverless` only as an optional peer of `drizzle-orm`.)

## 3. Fails open, unchanged

The limiter still fails open with a logged error (ADR-037). A test now runs the real middleware against Postgres and shows the 121st request in a minute gets a 429.

## 4. Consequences and risks

- *Risk.* Node middleware is a newer Next feature. If it misbehaves on the chosen host, the fallback is the route-handler wrapper (option a); the limiter logic is unchanged.
- *Risk.* A pooled Postgres in front of Render (PgBouncer in transaction mode) would break `SET LOCAL` per-request settings (OQ-48). Nothing uses them yet.
- Preview and development databases can stay on Neon: it speaks the Postgres wire protocol through its pooled endpoint.
