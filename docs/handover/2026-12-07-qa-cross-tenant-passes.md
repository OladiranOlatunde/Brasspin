# Cross-tenant tests for passes on real Postgres (PR to follow)

**Lane:** qa · **Date:** 2026-12-07 · **Branch:** qa/cross-tenant · **Base:** main

## What changed and why
`tests/db/pass-cross-tenant.db.test.ts`: one founder cannot read, list, buy for, or borrow the entitlement of another founder's pass. Real handlers, service and repository as bp_app.
Cross-tenant status per area (task 3 of the 7 Dec QA list):
- **Invites:** done, in #128 (`tests/db/invite-abuse.db.test.ts`, cross-tenant group).
- **Passes:** done here.
- **Deals:** NOT DONE. Needs deals, deliverables and two creators seeded; not started.
- **Statements:** NOT DONE. No statement endpoint exists on main (B-9).

## Files
`tests/db/pass-cross-tenant.db.test.ts`, this file.

## What I ran and saw
- `pnpm exec vitest run tests/db/pass-cross-tenant.db.test.ts` with local Postgres 16: 7 passed.
- Mutation: removing the owner check in `getPass` (`row.startupId !== startupId`) fails 1 test. Source restored (`git status` showed only the new file).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: see the PR body.

## Open issues and risks
- Answers are compared as status, body without the request id, and `cache-control`. Timing differences are not measured.

## Decisions needed
None.

## Next steps
Deals cross-tenant tests; statements when B-9 lands.
