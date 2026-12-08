# Results and ingest UI (PR #PR_NUMBER)

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/results-ingest · **Base:** main

## What changed and why

Wave 2 FRONTEND, slice D: the campaign results screen (FES-001 17.6) and the measurement/ingest screen (FES-001 17.10, PRD US-08, S-13). Neither backend route exists and there is no `docs/api/`, so both screens are built against a **proposed** contract (below) behind an injected client. The live pages call the proposed routes and show the honest error state until Backend 2 ships them. Nothing is invented as if it were real.

- **Results** (`/founder/results/[offerId]`): cost per signup first (integer cents through `Money`), then six levels each with a source line, link-page figures marked as lower bounds, leak finder, compare table, Mark winner, founder notes, rebook link. A view or engagement count is called a platform number only when the contract says YouTube API and verified; anything else reads "reported by creator". No receipt-style or "best" wording. `/founder/results` is now an index that points to offers.
- **Measurement** (`/founder/measurement`): Not connected / Waiting for first event / Verified, the snippet (public site key and an https script address only, both validated before they reach the copied text), allowed domains, Check installation / Check again, events counted and events turned away with reasons (founder ruling 3: the dropped count is visible).
- Review pages `/preview/results/[state]` and `/preview/measurement/[state]` (404 in production, noindex) render every state on sample data.
- Fixes found while verifying in Chromium: the root wrappers shrank to content width inside the preview flex column (page overflow at 390 px; `w-full` added), and a winner button that was `disabled` after marking dropped keyboard focus to the page (it now stays enabled and pressed; pressing it again saves nothing). Both have tests or a browser check.
- The check result region stays mounted after a successful check, so the answer is announced although the button goes away.

## Proposed contract (Backend 2 to confirm or change). Source: `src/components/results/results-contract.ts` (zod)

| Route | Reply / body | Notes |
|---|---|---|
| `GET /api/v1/offers/{offerId}/results` | `resultsSchema` | 401/403 = denied, 410 = expired |
| `POST /api/v1/offers/{offerId}/winner` | body `{creator_id, notes}`; reply `resultsSchema` | `Idempotency-Key` header, kept across a lost reply, renewed after an answer |
| `GET /api/v1/measurement` | `ingestStatusSchema` | the reply carries the public site key only, never a signing secret |
| `POST /api/v1/measurement/check` | `installCheckSchema` `{seen, seen_at, expired?}` | `Idempotency-Key` header |

Key shapes: `stage {level, count, source, verified, lower_bound, net_revenue_cents?}`; `creator row {creator_id, deal_id, name, angle, format, views, views_source, views_verified, clicks, signups, customers, cost_per_customer_cents}`; `results {offer_title, startup_name, state: measuring|ready, first_email_on, cost_per_signup_cents, cost_basis_signups, provisional, stages[], leak{from,to}|null, creators[], winner_creator_id, winner_notes}`; `ingest status {state: not_installed|waiting|connected, site_key, script_url, domains[], first_ping_at, last_event_at, counted, dropped[{reason,count}], dropped_total, window_days}` with reasons `origin_mismatch, bad_signature, clock_skew, rate_limited, too_large, unknown_site`. Sources: `youtube_api, link_page, pixel, server_event, stripe, creator_reported`. All money is integer cents.

Questions for Backend: is `verified` per stage or per source; does `rate_limited`/`too_large` match ruling 3's 429 and 64 KB counts; is `deal_id` available per creator row for the rebook link `/founder/deals/{deal_id}/rebook` (that route is not in this PR).

## Files

New: `src/components/results/` (`results-contract.ts`, `results-model.ts`, `results-api.ts`, `use-loaded.ts`, `results-view.tsx`, `results-live.tsx`, `results-preview.tsx`, `mock-results.ts`, tests), `src/components/measurement/` (`ingest-view.tsx`, `ingest-live.tsx`, `ingest-preview.tsx`, `mock-ingest.ts`, test), `src/components/copy/ingest.ts`, pages under `src/app/(app)/founder/results/[offerId]`, `src/app/(app)/founder/measurement`, `src/app/preview/results/[state]`, `src/app/preview/measurement/[state]`.
Changed: `src/components/copy/results.ts` (rewritten), `src/app/(app)/founder/results/page.tsx` (index), `e2e/helpers/sample-pages.ts`, `docs/components.md`. Removed: `src/components/results/results-screen.tsx` (the old hard-coded sample).

## What I ran and saw

- `pnpm lint`: no output beyond the command line (0 errors, 0 warnings) after fixing one unused variable.
- `pnpm typecheck`: clean.
- `pnpm test`: 152 files passed, 1 skipped; 5967 tests passed, 7 expected fail, 116 todo. Earlier runs failed the brand-name, K3 and float-money invariants on my own text; fixed (`{brand}` filled from `BRAND.name`; a fractional literal near "cents" replaced).
- Chromium (Playwright, dev server, sample data): structural audit of 20 pages (8 results states, 9 measurement states, `/founder/results`, `/founder/results/o1`, `/founder/measurement`) at 390 and 1280 px: ALL CLEAN (no structure findings, no targets under 44 px at 390, no horizontal page overflow, no page errors). Keyboard at both widths: tab order is skip link, set-up link, compare-table region, Mark winner buttons, notes, copy link, new offer; Enter on Mark winner marks it and focus stays on that button; Check installation by Enter then Check again by Space ends on "Pixel connected. First event seen …"; focus ring is a 2 px solid outline.
- Widths run: 390 and 1280 only. Nothing else is claimed.

## Open issues and risks

- Contract is unconfirmed; the live pages will show the error state until Backend ships the routes.
- Not run: axe (`@axe-core/playwright` not yet added), Lighthouse (no staging), a screen reader, `pnpm build` (not run locally by rule), any database or real-route test. The Playwright structural audit is not axe.
- The rebook route `/founder/deals/{deal_id}/rebook` is linked but not built here.
- Level reached (AGENTS.md §14): built, unit and render tested, browser-structure and keyboard checked on sample data. Not integrated with a real backend.

## Decisions needed

Backend 2 to confirm the contract above. Founder: none.

## Next steps

Backend confirms or edits `results-contract.ts` and ships the routes; swap in `docs/api/` types; run axe once the dependency lands; Lighthouse when staging exists.
