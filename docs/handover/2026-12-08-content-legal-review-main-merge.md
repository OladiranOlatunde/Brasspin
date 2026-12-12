# Merge main into the legal review branch

**Lane:** content · **Date:** 2026-12-08 · **Branch:** content/legal-review (#153) · **Base:** main

## What changed and why
Merged main into `content/legal-review` (clean merge, no conflicts) so CI runs on current code. No content change in this commit.

## What I ran and saw
`pnpm vitest run tests/invariants src/components/copy` on the merged branch: 7 files, 2376 passed, 1 expected fail (the pinned pass-terms-draft note, which #152 removes). Full CI not run locally.

## Open issues and risks
- The legal drafts describe receipts and ingest, which are not all on main. Not published.
- "30 days" data-request promise: UNCONFIRMED until the founder answers. "2 business days" refund and dispute promise: confirmed.

## Decisions needed
Founder: the "30 days" promise.

## Next steps
Merge #152 first (it removes the drafting-note pin), then #153.
