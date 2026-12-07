# Banned-copy gate covers every copy file, email and launch document (PR to follow)

**Lane:** qa · **Date:** 2026-12-07 · **Branch:** qa/copy-gates · **Base:** main

## What changed and why
`src/components/copy/copy.test.ts` lists its copy files by hand. Eight copy files were not in that list (alert-preferences, creator-kit, creator-profile, payment-handshake, pwa, receipts, rebook, results), and a new pricing or invite copy file would also be skipped. `tests/invariants/copy-gate-coverage.test.ts` finds the files itself (`import.meta.glob`) and applies the same rules (banned words as whole words, no exclamation mark, no hard-coded product name). It also scans all 29 email templates (subject, text, html) and the launch copy documents plus `docs/design/pricing-and-invite.md` for the three money-holding words.

## Files
`tests/invariants/copy-gate-coverage.test.ts`, this file.

## What I ran and saw
- `pnpm exec vitest run tests/invariants/copy-gate-coverage.test.ts`: 1 file, 1455 tests passed.
- Mutation: prefixed one `receipts.ts` string with a banned hype word. The new test failed on that key; `copy.test.ts` did not (it does not list that file). File restored.
- `pnpm exec eslint` on the new file and `pnpm typecheck`: clean.
- No existing copy failed the gate, so no content defect was found. The gap was structural.

## Open issues and risks
Copy that lives outside `src/components/copy` (page files with inline strings, `src/content` once it exists) is still not reached. The hype-word list is the one in `banned-words.test-utils.ts`.

## Decisions needed
None.

## Next steps
When Frontend's pricing and invite copy lands (#138) it is covered automatically; confirm the run shows its keys.
