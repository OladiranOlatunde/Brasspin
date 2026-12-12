# Remove the drafting note that quoted banned words

**Lane:** content · **Date:** 2026-12-08 · **Branch:** content/pass-copy (#152) · **Base:** main

## What changed and why
- Merged main into `content/pass-copy` (clean merge) so CI runs on current code.
- Removed the drafting note on line 50 of `docs/legal-drafts/pass-terms-draft.md` (it quoted two banned words). The copy rules still apply to anything published; the note added nothing the gate does not already enforce.
- Removed the matching known-defect pin from `tests/invariants/copy-gate-coverage.test.ts`; all legal drafts now go through the same banned-word and money-word checks with no exceptions.

## Files
`docs/legal-drafts/pass-terms-draft.md`, `tests/invariants/copy-gate-coverage.test.ts`.

## What I ran and saw
`pnpm vitest run tests/invariants/copy-gate-coverage.test.ts src/components/copy`: 4 files, 2303 tests, all passed. Full CI not run locally; see the PR checks.

## Open issues and risks
- `src/components/copy/receipts.ts` has no strings tagged "unworded" on main. Nothing to word there. The tags are in apply, auth, dashboard, deliverables, invites, offer-builder, offers, wrapper and the two dashboards; I have not touched them (separate task).
- The sample statement screen (`src/components/statements/statement-view.tsx`, Frontend's file) still prints "Best deliverable reached 250,000 views". Approved replacement: "Highest-viewed deliverable reached 250,000 views". Frontend applies it.
- The "30 days" data-request promise stays UNCONFIRMED in the privacy draft until the founder answers. The "2 business days" refund and dispute promise is confirmed.
- The legal drafts describe receipts and ingest, which are not all on main. Do not publish.

## Decisions needed
Founder: confirm or change the "30 days" data-request promise.

## Next steps
Frontend swaps the sample statement string. Content words the tagged strings when asked for a specific screen.
