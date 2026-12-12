# /invite/[token] route and client, pricing wired to passes, components registry, keyboard checks

**Lane:** frontend · **Date:** 2026-12-07 · **Branch:** claude/lucid-hopper-84xc8i · **Base:** main

## What changed and why
- **Invite route (task 1).** `/invite/[token]` is real. The server page reads the invite through Backend's own `view` handler (`load-invite.ts`), checks the reply against the contract (`invite-contract.ts`), and renders `AcceptView`. Accept and decline run in the browser through `invite-api.ts` (`Idempotency-Key` kept across a lost reply). The page is `noindex`, `no-referrer` and `force-dynamic`. The terms now come from `TokenView`: deliverables as "N days after you confirm", usage rights from the server's five fields, payment schedule. `TermsBlock` prints strings that two adapters (`creatorTermsData`, `founderTermsData`) prepare. A creator with no profile is asked for a name and the 18+ line only after the server answers 422 for those fields. Signed out, the one action is a link to `/sign-in?returnTo=/invite/{token}` (`/invite` added to the allowed return sections). The "send me a sign-in link" button and the `sign_in_sent` state are removed: no endpoint sends a link to the locked address. Every not-open answer is the server's one 404 and shows one screen.
- **Pricing (task 3).** The annual pass says "Up to 30 deals in 12 months" from `FOUNDING_ANNUAL_MAX_DEALS` (it said "active deals per offer", which was wrong). The seat count is the server's. No timer, no second-year price, no comp wording; a test scans the pricing copy for those.
- **Components registry (task 4).** `docs/components.md` lists all 118 components under `src/components`. `src/components/components-doc.test.ts` fails when one is missing, stale or listed twice.
- **Keyboard (task 5).** `src/components/a11y-keyboard.test.tsx` checks tab order and accessible names on the invite and pricing screens. A real-browser run is below.
- **Dark ring (task 7).** Dark `--field-edge` moved from `oklch(0.55 0.01 85)` (#74716B) to `oklch(0.58 0.01 85)` (#7D7A74): 2.89:1 to 3.28:1 on the selected card's tint (the test's own measure). It stays 4.1:1 on surface and 4.44:1 on paper. I removed the pin in `tests/a11y/pricing-invite-contrast.test.ts` in the same commit, because the PR would be red otherwise. That file is QA's; QA to review the flip.

## Files
`src/app/(flow)/invite/[token]/page.tsx`, `src/components/invites/{invite-contract,invite-api,load-invite,invite-screen,invite-terms,terms-block,accept-view,invite-types,mock-invites}`, `src/components/pricing/*`, `src/components/copy/{invites,pricing}.ts`, `src/components/flows/auth/return-to.ts`, `src/components/flows/apply/apply-form.tsx` (exports `Tick`), `src/styles/tokens.css`, `docs/components.md`, `e2e/helpers/sample-pages.ts`, tests beside each.

## What I ran and saw
- `pnpm lint`: clean. `pnpm typecheck`: 0 errors. `pnpm test`: 155 files passed, 1 skipped (no Postgres here), 5928 tests passed, 6 expected fail, 116 todo.
- Real Chromium against `pnpm dev`: structural audit, 44 px targets and overflow, 31 pages at 390 and 1280 px (every invite, founder-invite and pricing preview state, `/pricing`, and `/invite/sampletoken` with no database, which shows "We couldn't open this invitation"): no findings. The audit was checked to fail on a bad button earlier.
- Real keys in Chromium: Tab order on the signed-in invite is Skip, Accept, Decline; signed out is Skip, Sign in; Enter on Accept moves focus to the new heading; on the open pricing preview Tab reaches one radio stop, then "See refund terms.", then Continue; Space selects, ArrowDown moves the choice; the focus outline is 2px solid; Enter on Continue shows "Purchases are not open yet.".
- `/invite/sampletoken` response: `Cache-Control: no-store, must-revalidate`, `<meta name="robots" content="noindex, nofollow">`, `<meta name="referrer" content="no-referrer">`.
- NOT RUN: axe (`@axe-core/playwright` is not approved), VoiceOver, NVDA, Lighthouse, DB tests, `pnpm build`, the repo Playwright suite (its pinned browser is not installed here), the real route against a database with a real token (no Postgres here).

## Open issues and risks
- The `/invite/[token]` path is in the sign-in URL's `returnTo`, so the token sits in that address. The sign-in page now sends `no-referrer`. The global header is `strict-origin-when-cross-origin`; the page meta overrides it for browsers.
- Founder side (`/founder/.../invite`) is still on sample data; `InviteView` now has `delivery_state`, `accepted_deal_id` and `private_link_path`, so it can be wired next.
- A 401 on Accept (session expired mid-page) shows the generic "We couldn't accept your invite."
- "Expired (founder)" and "revoked (founder)" screens stay in the type and previews; the real route never produces them (the server gives one 404).
- Wording tagged "unworded" in the copy files (rights lines, payment schedule, sign-in) needs Content or Designer review.
- #138 (another pricing page and `docs/components.md`) overlaps this work and will conflict with `main`.

## Decisions needed
- Approve `@axe-core/playwright` as a dev dependency (only Backend edits `package.json`).
- Whether the invite `/sign-in` step should send a link to the locked address (needs a Backend endpoint).

## Next steps
After each B-9 PR lands: statement, mark-paid, dispute and receipt flows. The exact copy "Marked paid: $X. Statement total: $Y." already exists as `ph.mismatch` in `src/components/copy/payment-handshake.ts`, on the sample screen only.

## Addendum, 8 December: merge of main into #144 (Architect)

Conflicts were in `founder-invite-view.tsx`, `invite-types.ts`, `mock-invites.ts`, `e2e/helpers/sample-pages.ts` and `docs/components.md`. Decisions: the **founder-side offer summary keeps main's live shape** (`deliverablesTotal`, `rights`, `OfferTermsSummary`), because it matches what the founder's server read really returns; `founderTermsData` and its unused imports were removed from `invite-terms.ts`. The **creator side keeps this PR's real route and states** (no `sign-in-sent`: that state belonged to the old screen with a `sendSignInLink` action; Backend 2's sign-in-link endpoint will bring it back). `sample-pages.ts` lists this PR's accept states and main's founder states; `docs/components.md` now has one row per component for the invites folder (the doc test needs that). Also carries the two test fixes from #180 (missing `sealResponse`, stale "best" pin); they are identical, so they merge cleanly.
**Ran (on the merged tree, local Postgres):** `pnpm lint` (no warnings or errors), `pnpm typecheck` (0 errors), `pnpm vitest run`: 193 files passed, 1 skipped; 8203 tests passed, 9 expected fail, 118 todo. Not run: Playwright structural audit, axe, `pnpm build`.
