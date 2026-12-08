# Component registry

Every component added from this file's creation onward is listed here with its purpose, its states and where it is tested. AGENTS.md section 8: no undocumented components.

**Scope note (verified 7 Dec 2026).** This file did not exist on `main` before this PR. The shared kit in `src/components/kit` and `src/components/ui` (Card, CardTitle, ChoiceCards, CopyButton, CurrencyInput, EmptyState, FormField, InlineNotice, Money, NumberStepper, OfflineBanner, StatusBadge, Button, Input, Skeleton, Textarea) predates it and is not catalogued here. Cataloguing it is a separate task. Entries below are only what this branch added.

Copy for these components lives in `src/components/copy` (interim home: the frontend lane cannot write `src/content`).

## Pricing (`src/components/pricing`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `PricingView` (client) | `/pricing`: two equal passes, one ink button, never preselected, no timers. The buy button exists only in `ready` and `annual_sold_out`. | pilot (closed), ready, annual sold out, owned, loading, availability unknown, error, denied, offline | `pricing.render.test.tsx`, `pricing-model.test.ts` |
| `PassCard` | One pass: name (h2), price with unit, detail, per-deal examples from the server's figures. Selectable (native radio over the whole card) or read-only. | read-only, unselected, selected, disabled with reason, invalid | `pricing.render.test.tsx` |
| `MoneyText` | Fills a copy template so every amount is `<Money>`. | n/a | `pricing.render.test.tsx` |
| `PricingPreview` (client) | Review-aid wrapper that supplies a checkout stub which always answers "not open". | n/a | n/a |

## Invites (`src/components/invites`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `AcceptView` (client) | The creator's invite screen, phone first. Full terms above one ink Accept button. | loading, valid (signed in, signed out, wrong account), sign-in link sent, accepted, already accepted, declined, closed, expired (founder), revoked (founder), unavailable, changed, error, offline | `accept.render.test.tsx` |
| `FounderInviteView` (client) | The founder's send-invite screen: form, terms summary, invite list with status, copy link, send again, cancel. | loading, empty offer, denied, ready, no capacity, sending, created, sent, delivery failed, duplicate, error, offline | `founder-invite.render.test.tsx`, `invite-status.test.ts` |
| `TermsBlock` | All frozen terms in the open: fees, deliverables, dates, rights, payment, every bonus condition. | UGC production (no ladders), no bonus, views, conversions, customers, revenue | `invite-terms.test.ts`, `accept.render.test.tsx` |
| `AcceptPreview`, `FounderInvitePreview` (client) | Review-aid wrappers with sample actions that change nothing. | n/a | n/a |

## Deliverables (`src/components/deliverables`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `FounderPostList` | Every logged post with its platform, link and where the "is it live" answer came from. | no posts, live, not live, check could not answer, check pending, reported by creator | `founder-post-list.test.tsx`, `post-verdict.test.ts` |
| `EvidenceLabel` (extended) | Gains `not_live`, `pending` and `unchecked` beside `live` and `reported`. Only a YouTube post with a verdict is ever "Live on YouTube". | live, not live, pending, unchecked, reported | `deliverables.render.test.tsx`, `founder-post-list.test.tsx` |

## Results (`src/components/results`)

Built against a PROPOSED contract (`results-contract.ts`, zod) that Backend 2 has not confirmed. The pages call the proposed routes and show the error state until they exist.

| Component | Purpose | States | Tests |
|---|---|---|---|
| `ResultsView` (client) | Campaign results (FES-001 17.6): cost per signup first, six levels each with a source line, lower-bound note, leak finder, compare table, Mark winner, notes, rebook link. Only a verified YouTube API count is called a platform number. | ready, winner marked, no signups, measuring (empty), loading, error, denied, expired, offline, saving, save failed | `results.render.test.tsx`, `results-model.test.ts` |
| `ResultsLive` (client) | Reads results through an injected client (default: the proposed routes) and renders `ResultsView`. | loading, error with retry, denied, expired, ready | `results.render.test.tsx`, `results-api.test.ts` |
| `ResultsPreview` (client) | Review-aid wrapper with sample actions that change nothing. | n/a | n/a |

## Measurement (`src/components/measurement`)

| Component | Purpose | States | Tests |
|---|---|---|---|
| `IngestView` (client) | Measurement setup (FES-001 17.10, PRD S-13): public-key snippet with copy, allowed domains, Check installation / Check again, events counted and events turned away with reasons. | not connected, waiting for first event, verified, verified with dropped events, snippet unavailable, loading, error, denied, expired, offline, checking, check not seen, check seen, check failed | `ingest.render.test.tsx` |
| `IngestLive` (client) | Reads the measurement status through an injected client and renders `IngestView`. | loading, error with retry, denied, ready | `ingest.render.test.tsx`, `results-api.test.ts` |
| `IngestPreview` (client) | Review-aid wrapper whose check answers "not seen" once, then "seen". | n/a | n/a |

## Routes added with them

`/pricing` (public, purchases closed), `/founder/deals/[dealId]/deliverables/[n]` (founder, read-only), `/founder/results` (index), `/founder/results/[offerId]`, `/founder/measurement`, and the non-production review aids `/preview/pricing/[state]`, `/preview/invite/[state]`, `/preview/founder-invite/[state]`, `/preview/results/[state]`, `/preview/measurement/[state]`.
