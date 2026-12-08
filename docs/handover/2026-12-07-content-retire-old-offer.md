# 7 December 2026: Content: retire "first 30 / first listing free / $39" and reword the "best" line

**Changed (nothing deleted):**
- Banner "SUPERSEDED on 7 December 2026" added to `docs/launch/founding-30-offer.md`, `docs/launch/founder-pitch.md`, `docs/launch/outreach-variants.md`, `docs/help/founder-publish-first-offer.md`.
- Notes or line edits in `docs/runbooks/launch-day-checklist.md` (two lines), `docs/runbooks/support.md` (two places), `docs/runbooks/disputes.md` (section 8), `docs/help/README.md`, `docs/LANES.md`.
- `src/components/copy/marketing.ts`: `pw.faq.a4` now "There is no listing fee. A pass covers your deals. See Pricing." (was "...A new public listing is $39.").
- `src/components/copy/invites.ts`: `invite.terms.views.best` now "Only your highest-viewed deliverable counts toward views." (was "...your best deliverable only.").

**Deliberately not changed:** `docs/help/founder-pay-and-get-receipt.md` ("Rebooking is free", "no listing fee"): I could not confirm whether a rebooking uses a pass deal, so I did not touch a claim I cannot verify. `src/components/copy/rebook.ts` ("No listing fee") for the same reason. `LISTING_PRICE_CENTS` and its tests in code: PRD config C-02, not copy. `pw.faq.a1` (the 30-day listing extension) describes the hidden board path (flag off). `docs/design/*`: the `$39.80` is a per-deal figure and "first 30" there is user research, unrelated.
**Heads-up for QA:** #140 pins the old "best" text as a known failure in `tests/invariants/copy-gate-coverage.test.ts` line 42. After this merges, remove that entry when #140 is rebased, or it will report a stale pin.

**Ran:** `pnpm lint` (no errors), `pnpm typecheck` (no errors), `pnpm vitest run` (148 files passed, 1 skipped; 5842 tests passed, 7 expected fail, 116 todo). Not run: `pnpm build` (never locally), Playwright. The banned-copy gate of #140 is not on `main`, so I did not run it; the existing `banned-words.test.ts` is inside the suite above.
