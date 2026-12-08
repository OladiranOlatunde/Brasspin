# Sample statement: views line without "best"

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/statement-sample-wording · **Base:** main

## What changed and why
Task 6 of the wave 2 Frontend brief. The sample statement screen (`src/components/statements/statement-view.tsx`) said "Best deliverable reached 250,000 views". Ruling 12 keeps "best" banned. It now reads "Highest-viewed deliverable reached 250,000 views", the same term as the approved invite line "Only your highest-viewed deliverable counts toward views."

## Files
`src/components/statements/statement-view.tsx` (one string), `statement-view.test.tsx` (new: both roles, no `\bbest\b`).

## What I ran and saw
- `pnpm vitest run src/components/statements src/components/copy`: 3 files, 605 passed (before the new test file); full results in the PR.

## Open issues and risks
- No separate wording for this line exists in the rulings or the Designer spec; I reused the term from ruling 12's example. Content can replace it.
- #161 (payment handshake) replaces this sample screen. If #161 merges first this PR becomes moot and can be closed.
- The other `// unworded` strings (`invite.terms.*`, `invite.signin.*`, and the rest of `copy/invites.ts`) are still tagged; no Content wording exists, so I left them.

## Decisions needed
- Content: wording for the strings tagged unworded.
