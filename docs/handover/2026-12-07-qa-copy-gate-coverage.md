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
- When first run, no existing copy failed: the gap was structural. After `main` gained Frontend's invite copy (`src/components/copy/invites.ts`), the new gate failed CI on one key: `invite.terms.views.best` = "Views are counted on your best deliverable only." contains the banned word "best". It states a rule rather than a boast, but the word is on the list. I did not loosen the gate: the key is listed in `KNOWN` inside the test and runs as an expected failure with the reason. It flips when the wording changes (the test also fails if the key disappears from the copy without being removed from the list).
- `pnpm lint` clean, `pnpm typecheck` clean, the new file: 1648 passed, 1 expected fail.

- Legal drafts (`docs/legal-drafts`, merged in #147): the gate now scans every draft for the three money-holding words, exclamation marks and banned hype words. Seven drafts are clean. `pass-terms-draft.md` line 50 is a drafting note that quotes "lifetime" and "best value"; pinned as an expected failure (Content to remove the note before publishing). The product-name rule is not applied to the drafts: the entity name is a founder-mandated fact there.

## Open issues and risks
Copy that lives outside `src/components/copy` (page files with inline strings, `src/content` once it exists) is still not reached. The hype-word list is the one in `banned-words.test-utils.ts`.

## Decisions needed
Frontend and Content: reword `invite.terms.views.best`, or the founder decides that "best" is allowed when it states a rule (then the word list changes in one place, `banned-words.test-utils.ts`).

## Next steps
When Frontend's pricing and invite copy lands (#138) it is covered automatically; confirm the run shows its keys.
