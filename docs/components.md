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

## Receipts (`src/components/receipts`)

Built against a proposed contract (`contract.ts`) that Backend has not confirmed. Until the routes exist the real pages show the error state.

| Component | Purpose | States | Tests |
|---|---|---|---|
| `ReceiptView` (client) | One screen for the private founder and creator receipts and the public `/r/[id]` page. Receipt card, share tools, sharing toggles, feedback. | loading, issued (creator, creator public, founder, founder showing spend), no receipt (unacknowledged, disputed, not settled), public (with amount, without, creator unnamed), withdrawn, not found, signed out, not yours, error, offline | `receipt.render.test.tsx`, `receipt-model.test.ts`, `receipt-api.test.ts` |
| `ReceiptCard` | The receipt itself: parties, dates, itemised results with their sources, payment record, confirmation, hash line, limitation. No controls. | with and without amount, with and without results, creator named or not, paid on time, late or unknown | `receipt.render.test.tsx` |
| `ReceiptScreenClient` (client) | Connects `ReceiptView` to the real sharing and feedback routes. | n/a | `receipt-api.test.ts` |
| `ReceiptPreview` (client) | Review-aid wrapper with sample actions that change nothing. | n/a | `receipt-states.test.ts` |

## Routes added with them

`/pricing` (public, purchases closed), `/founder/deals/[dealId]/deliverables/[n]` (founder, read-only), `/creator/deals/[dealId]/receipt`, `/founder/deals/[dealId]/receipt`, `/r/[id]` (public), and the non-production review aids `/preview/pricing/[state]`, `/preview/invite/[state]`, `/preview/founder-invite/[state]`, `/preview/receipt/[state]`.
