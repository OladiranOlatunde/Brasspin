# ADR-035: Campaign Pass and Founding Annual Pass: the entitlement model

| | |
|---|---|
| **Status** | **Accepted** by the founder on 6 December 2026 with the rulings in section 7 and ADR-039 (the Founding Annual Pass is capped at 20 deals). Open: OQ-80, a value problem the cap creates. Original status text: **Proposed.** Founder decision of 5 December 2026 (item 4) sets the two products and their numbers. The entitlement design is an Architect proposal. Nothing here is approved until the founder says so. |
| **Date** | 5 December 2026 |
| **Author** | Principal Software Architect |
| **Founder decision (verbatim)** | "Two paid products, no tiers: Campaign Pass $49 (one launch, up to 5 deals) and Founding Annual Pass $199 (first 20 founders, unlimited active deals for 12 months). Hold seat limits and prices in config constants so they can change." |
| **Changes PRD text?** | **Yes.** PRD §3.8, US-02, F-05, C-01 to C-04, D-03, D-04 and others (appendix A lists the lines a text search found). Locked decisions D-03 ("Revenue is a $39 per-offer, 30-day listing fee") and D-04 ("First 30 founders get their first listing free") are overridden by the founder decision. PRD §1.5 change control is needed. |

Claim tags follow `AGENTS.md` §2. Line numbers are for `docs/Brasspin_PRD.md` on `origin/main` at 49f409c. Vendor figures were read from the vendors' own pages on 5 December 2026 and are *unverified assumptions* until a person confirms them at checkout.

## 1. Context

*Requirement.* PRD §3.8 (lines 358 to 365): the first 30 founders publish a first 30-day listing free and get a Founding Partner badge; every later listing is $39 for 30 days through Polar (Merchant of Record); a re-hire is free. US-02 (lines 617 to 656) specifies the founding slot, the checkout and the webhook. C-01 to C-04 (lines 2195 to 2198) hold 30, 3900, 30 and 30.

*Approved decisions.* R12 (ADR-013): the Founding Partner perk is the badge, plus the free first listing. R15 (ADR-016): `Idempotency-Key` is required on payment-adjacent POSTs. R16 (ADR-017, draft pending counsel): no refunds except billing errors.

*Existing implementation (verified on main).* `src/config/constants.ts` has `FOUNDING_COHORT_SIZE` 30, `LISTING_PRICE_CENTS` 3900, `LISTING_DAYS` 30. `startups.founding_partner_number` (unique), `offers.is_founding_listing` and `offer_payments` (Polar ids, amount, status) exist in the schema. The offer state machine has `draft -> live` (free slot) and `draft -> pending_payment -> live` (webhook). The paywall UI is open as PR #95. There is no Polar integration on main.

*Founder decisions that bound this design (5 December 2026).* Invite-first deals are a front door (ADR-034). The public board and the application queue are hidden behind flags (ADR-036). The design bar asks for plain words, no dark patterns and honest per-deal pricing math.

## 2. Decision (proposal)

### 2.1 The two products

| | Campaign Pass | Founding Annual Pass |
|---|---|---|
| Price | $49.00 (`CAMPAIGN_PASS_PRICE_CENTS` 4900) | $199.00 (`FOUNDING_ANNUAL_PRICE_CENTS` 19900) |
| What it buys | One launch: one offer, up to 5 deals (`CAMPAIGN_PASS_MAX_DEALS` 5) | **Up to 20 deals** over 12 months, across any offers (`FOUNDING_ANNUAL_MAX_DEALS` 20, `FOUNDING_ANNUAL_MONTHS` 12). Founder ruling 6 Dec 2026, ADR-039. This replaces "unlimited active deals" everywhere below |
| Who can buy | Any founder, any time | The first 20 founders (`FOUNDING_ANNUAL_SEATS` 20), while seats remain |
| Billing | One payment through Polar. No subscription, no stored card, no automatic renewal | Same |
| Tiers | None | None |

All six constants (the five above plus `FOUNDING_ANNUAL_MAX_DEALS`) live in `src/config/constants.ts` and are the **only** place these numbers appear (`AGENTS.md` §4.6). Copy such as "{n} of {seats} seats left" injects them. FES `land.founding` and `pw.founding.*` write "30" as a literal today (OQ-23) and must change.

The existing `FOUNDING_COHORT_SIZE`, `LISTING_PRICE_CENTS` and `LISTING_DAYS` stay in the file, marked dormant with a pointer to this ADR. The founder asked that nothing be deleted.

### 2.2 What replaces the old model

| PRD today | Replacement |
|---|---|
| $39 for a 30-day public listing (D-03, §3.8, C-02, C-03) | **Campaign Pass, $49.** It buys a launch, not a listing, so there is no 30-day clock |
| First 30 founders, first listing free (D-04, C-01) | **Founding Annual Pass, first 20 founders, $199.** There is no free listing for anyone |
| Founding Partner badge on the offer (R12, D-44) | The badge goes to the holder of a Founding Annual Pass. The founding number is the seat number, 1 to 20 (open decision OQ-73) |
| Re-hire is free (D-07, US-14) | Unchanged in spirit: a rebook is a deal under an existing entitlement. It counts as a deal (section 2.4) |
| Zero-applicant extension (§3.8, T13, E-21) | **Retired for pass offers.** They have no listing clock. The code stays dormant for board listings if the board returns |
| Polar checkout at publish, webhook `order.paid` makes the offer live | Same mechanism, with a pass instead of a listing (section 2.7) |

If the public board returns (ADR-036), the recommendation is that a board listing requires an active pass and carries no separate fee, so the product stays at two products and no tiers.

### 2.3 What the founder pays per deal (so neither pass is worse)

Prices are integer cents. Per-deal figures are rounded **up** to the next cent when shown, with the word "about". All division uses integer arithmetic in `src/lib/money.ts`, the one place the lint rule allows cents arithmetic outside the settlement folder (ADR-006).

**Campaign Pass, $49.00 per launch.** The founder pays $49.00 whatever the number of deals, up to 5.

| Deals used in the launch | Price per deal |
|---|---|
| 1 | $49.00 |
| 2 | $24.50 |
| 3 | about $16.34 |
| 4 | $12.25 |
| 5 | $9.80 |

**Founding Annual Pass, $199.00 for 12 months.** The founder pays $199.00 whatever the number of launches or deals.

| Deals in the 12 months | Price per deal |
|---|---|
| 5 | $39.80 |
| 10 | $19.90 |
| 20 | $9.95 |
| 21 | about $9.48 |
| 40 | about $4.98 |

**Break-even.** Four Campaign Passes cost $196.00; five cost $245.00. The Founding Annual Pass is cheaper from the **fifth launch** in a year. If every launch uses all 5 deals, that is 21 deals: 21 deals on the annual pass cost about $9.48 each against $9.80 each on Campaign Passes. A founder who runs fewer than five launches in a year pays less with Campaign Passes. The UI says exactly this, computed from config, not typed into copy.

**Rules so that neither pass is worse than the other** (proposal; each is a config test that fails the build if a price change breaks it):

1. `CAMPAIGN_PASS_PRICE_CENTS < FOUNDING_ANNUAL_PRICE_CENTS`. Otherwise the annual pass would cost no more than one launch and the Campaign Pass would never be worth buying.
2. `breakEvenLaunches = ceil(FOUNDING_ANNUAL_PRICE_CENTS / CAMPAIGN_PASS_PRICE_CENTS)` lies between 2 and 12 inclusive. Below 2 the annual pass dominates; above 12 (one launch a month) the Campaign Pass dominates for a typical year. The current value is 5.
3. **Fails under the 20-deal cap (OQ-80).** The number of deals at which the annual pass becomes cheaper per deal than a fully used Campaign Pass, `floor(FOUNDING_ANNUAL_PRICE_CENTS * CAMPAIGN_PASS_MAX_DEALS / CAMPAIGN_PASS_PRICE_CENTS) + 1`, is at most `CAMPAIGN_PASS_MAX_DEALS * 12` (a full launch every month). Today that number is 21 against a limit of 60, but the annual pass now stops at 20 deals, so it is never cheaper per deal than a fully used Campaign Pass ($9.95 against $9.80). This rule cannot hold as written. It stays in the ADR so the build test is written against the founder's answer to OQ-80, not silently dropped.
4. The paywall shows both products with the same amount of text, neither pre-selected, no countdown, no "most popular" badge, and a seat counter that shows the real number. This follows the design bar (founder decision 5).

### 2.4 What counts as a deal

A **counted deal** is a deal that holds a slot (ADR-034 §2.7): status `invited`, `awaiting_confirmation`, `active`, `measuring`, `awaiting_founder_review`, `statement_issued`, `paid_marked`, `completed`, `completed_unacknowledged` or `disputed`. A deal in `cancelled`, `expired_unconfirmed` or `lapsed` is not counted, because the slot reopens.

This reuses the slot mechanism that already exists. For a Campaign Pass the offer is published with `slots_total <= CAMPAIGN_PASS_MAX_DEALS` (5). The existing atomic `slots_filled < slots_total` update then enforces the 5-deal limit, race-safe, with no new counter. Invited deals, accepted applications, and rebooks all consume a slot the same way.

For a Founding Annual Pass the deal count is not limited. The per-offer slot cap (`MAX_SLOTS_PER_OFFER`, C-14, 10) still applies to each offer. The number of live offers is not limited in this proposal. Abuse is bounded by the invite limits in ADR-034 §4.3.

**The entitlement is checked when a deal is created** (invite sent, application accepted, rebook created), **never retroactively against the creator.** A creator who accepts an invite after the founder's pass lapsed is not penalised.

### 2.5 At the fifth deal, and the sixth

- The fifth deal is allowed. The offer becomes `filled` (existing behaviour).
- A sixth invite or accept returns `402 payment_required` (PRD §10.6.1 already defines the code) with `details.reason = "pass_deals_used"`, and a list of the options with their per-deal math: another Campaign Pass for a new launch, or the Founding Annual Pass if seats remain.
- Nothing is charged, upgraded or created automatically. Existing deals are unaffected.
- A deal that ends in `cancelled`, `expired_unconfirmed` or `lapsed` frees its slot. The founder can use it again.
- If the founder set fewer slots than 5, the offer is full at that number and the normal `409 "All spots are filled"` applies. The founder may raise `slots_total` up to the pass limit while the offer is live (proposal; the PRD says only "limited edits when live").

### 2.6 The seat cap for the Founding Annual Pass

- Seats are 1 to `FOUNDING_ANNUAL_SEATS`. The number is read from config; the database does not hard-code 20.
- **Reservation, not first-to-pay.** When a founder starts a Founding Annual checkout, the system reserves a seat inside one transaction that takes `pg_advisory_xact_lock` on a fixed key, counts passes with `kind = 'founding_annual'` and status `pending_payment` (unexpired) or `active`, and fails with `409 state_conflict` (`details.reason = "seats_taken"`) if the count is at the cap. The seat number is the lowest unused number.
- A reservation lasts `PASS_SEAT_HOLD_MINUTES` (proposal 30) and then the pass moves to `failed` and the seat is free.
- If the payment arrives after the reservation lapsed and the seat is gone, the system **refunds automatically** (a billing error under R16) and emails the founder. If the seat is free it activates.
- `unique (founding_seat_number)` is the backstop. The public counter ("{n} of {seats} left") shows the real number from the same count, cached for at most 60 seconds, with no personal data.
- The same founder cannot hold two Founding Annual Passes at once (partial unique index on `startup_id`).

### 2.7 Data (migration proposal)

All append-only migrations in `drizzle/`.

**New table `passes`:**

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `startup_id` | uuid | NN, FK `startups(id)` | |
| `kind` | text | NN | CHECK in (`campaign`, `founding_annual`) |
| `status` | text | NN | CHECK in (`pending_payment`, `active`, `ended`, `refunded`, `failed`) |
| `amount_cents` | integer | NN | CHECK >= 0. Price paid, frozen at purchase |
| `currency` | text | NN, default `'USD'` | CHECK = `'USD'` |
| `deal_limit` | smallint | null | Campaign only. Snapshot of `CAMPAIGN_PASS_MAX_DEALS` at purchase, so a config change never alters a bought pass |
| `offer_id` | uuid | null, UQ, FK `offers(id)` | Campaign only. Set when the offer is published under the pass |
| `founding_seat_number` | integer | null, UQ | Founding Annual only |
| `starts_at`, `ends_at` | timestamptz | null | Founding Annual only. Set at payment: `ends_at = starts_at + FOUNDING_ANNUAL_MONTHS` |
| `reserved_until` | timestamptz | null | Seat hold |
| `polar_checkout_id`, `polar_order_id` | text | null, UQ each | |
| `paid_at`, `refunded_at` | timestamptz | null | |
| `created_at` | timestamptz | NN, default `now()` | |

Checks: campaign rows have `deal_limit` and no seat or end date; annual rows have a seat and neither `deal_limit` nor `offer_id`. Partial unique index: one `pending_payment` or `active` annual pass per `startup_id`.

**Existing tables.** `offer_payments` and `startups.founding_partner_number` stay. The founding number is set from the seat number when an annual pass becomes `active`. `offers.is_founding_listing` is not set by new code. `webhook_events` records the Polar events. `audit_log` records every pass transition.

**Offer state machine: guard changes only, no new states.**

| Transition | Guard today | Guard proposed |
|---|---|---|
| `draft` to `live` | "free slot claimed (founding)" | An unbound active Campaign Pass or an active Founding Annual Pass exists; for Campaign, `slots_total <= deal_limit`; the pass is bound (`passes.offer_id`) in the same transaction |
| `draft` to `pending_payment` | "no free slot"; Polar checkout created | No entitlement; the founder chose a product; Polar checkout created for that pass |
| `pending_payment` to `live` | webhook, amount = 3900 | webhook verified; amount equals the pass price in config; pass `active` |
| `pending_payment` to `draft` | T14, older than 7 days | Same; the pass becomes `failed` and any seat is released |

Offers under a pass have `listing_starts_at` and `listing_ends_at` null. Tick T13 (expire or extend) must skip them. T14 reconciles pending **passes**.

### 2.8 Endpoints (proposal)

All under `/api/v1` (ADR-003). Mutations check `Origin` and `Sec-Fetch-Site` (ADR-026) and require `Idempotency-Key` (ADR-016 pattern: payment-adjacent).

| Method and path | Caller | Purpose |
|---|---|---|
| `POST /offers/{id}/publish` | Founder | As today. With no entitlement returns `402 payment_required` with `details.options` (both products, price, per-deal math, seats left) |
| `POST /passes` | Founder | Body `{ kind }`. Creates a `pending_payment` pass, reserves a seat for the annual pass, creates the Polar checkout, returns `checkout_url` |
| `GET /passes` | Founder | The founder's passes and their status |
| `GET /passes/{id}` | Founder | Status for the checkout-return poll (OQ-24 still open on the return route) |
| `GET /passes/seats` | Public | `{ seats_total, seats_left }`. No personal data |
| `POST /api/webhooks/polar` | Polar | Existing path (OQ-09 still open on its location) |

### 2.9 Refunds and failures (draft pending counsel, O-21)

R16 says no listing refunds except billing errors. This ADR applies the same rule to passes. A **billing error** includes: charged twice, charged an amount other than the price in config, a Founding Annual payment that lost its seat (section 2.6).

- Refunds go through Polar. Polar does not return its original fees on a refund (Polar fees page, read 5 December 2026), so every refund costs us the fee.
- Polar may also refund a purchase itself up to 60 days after it was made, to head off a dispute (same page). A `refunded` webhook can therefore arrive with no action from us.
- A dispute (chargeback) costs a $15 fee whatever the outcome (same page).
- On `refunded`: the pass becomes `refunded`. A Campaign Pass pauses its bound offer. A Founding Annual Pass pauses the founder's live offers bound by it (all of them, since entitlement is by startup). **Existing deals continue** to settlement, receipt and dispute handling. The seat is released. An operator alert is raised. This is PRD EC-23 as refined by OQ-52: pause only when the refunded payment is the one that entitled the offer.
- **Open decision OQ-72:** R16 gives no refund for a pass the founder never used. For a $199 purchase that may read as unfair. Recommendation for counsel and the founder: allow a refund within 14 days if no deal has reached `active`. Not drafted as policy here.

### 2.10 When a pass ends

- **Campaign Pass:** no clock in this proposal (OQ-70). It stays `active` and bound to its offer. A founder closes the offer when done.
- **Founding Annual Pass:** at `ends_at` it becomes `ended`.
  - New deals are blocked with `402` (no entitlement). Existing deals continue to completion. Records, receipts and disputes stay readable.
  - Live offers keep their status. They accept no new deals.
  - The founder gets a notice 30 days and 7 days before the end (`PASS_RENEWAL_NOTICE_DAYS`, proposal 30 and 7).
  - There is no automatic renewal and no card on file. Whether a second year can be bought, and at what price, is open (OQ-71). Recommendation: decide before month 10; do not promise it in copy.
- No credit is given for upgrading from a Campaign Pass to an annual pass in V1 (OQ-74). Copy says so in plain words.

### 2.11 Platform fees and what we net (unverified)

Polar's fee page (read 5 December 2026): Starter plan 5% + 50¢; +1.5% on cards issued outside the US; the fee is calculated on the total the customer pays, **tax included**; accounts created before 27 May 2026 may be on the Early Member rate (4% + 40¢). PRD §3.8 computed on the pre-tax price; with VAT added to the price the fee base is higher.

| Pass | US card, no tax | Non-US card, no tax |
|---|---|---|
| Campaign, $49.00 | fee $2.95, net $46.05 | fee $3.69, net about $45.31 |
| Founding Annual, $199.00 | fee $10.45, net $188.55 | fee $13.44, net about $185.56 |

At the conservative $45.31 per Campaign Pass, $1,000 a month is **23** passes and $3,000 a month is **67**. The Founding Annual Pass is a one-time cash event: 20 seats at about $185.56 is at most about $3,711 and cannot recur until renewal (OQ-71). Recurring revenue depends on Campaign Passes. Payout fees (Stripe Connect Express through Polar) are extra. Which Polar plan this account is on is not known.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Pass bound to a startup, not an offer, for Campaign too | Needs a separate deal counter and deal-level accounting; the slot mechanism already does it per offer |
| Count a deal at `active` (confirmation) only | A founder could hold unlimited invites while counting none; slots are already the scarce thing |
| Seat claimed at payment (first to pay) | The 21st payer pays for a seat that does not exist and needs a refund |
| Subscription for the annual pass | Founder said a 12-month pass; no stored card, no auto-renewal, no dark pattern |
| Keep the free first listing | Founder decision: two paid products, no tiers |

## 4. Rationale

Founder decision; no rationale beyond the quoted words was supplied. Architect's reading: tying the Campaign limit to slots reuses the one atomic, tested mechanism; checking entitlement at deal creation keeps creators out of the founder's billing; stating both prices per deal, from config, makes it hard to ship a pass that quietly beats the other.

## 5. Consequences

- **Backend:** the `passes` migration; pass service and the three founder endpoints plus the public seat count; the Polar webhook for passes; guard changes on `draft -> live` and `pending_payment -> live`; T13 skip for pass offers; T14 for passes; the entitlement check on invite, accept and rebook; refund handling.
- **Frontend:** the paywall (PR #95 is built for the $39 listing and needs rework), the founder's pass status, the per-deal math, the seat counter.
- **Content:** every copy line that says "$39", "30-day listing", "first 30 founders" or "Founding Partner #12 of 30" (FES and `docs/launch`).
- **QA:** the config invariants in 2.3; a DB test for the seat race (21 simultaneous reservations, 20 succeed); the 5-deal limit; refund and chargeback paths; the late-payment-after-hold path.
- **Founder (external):** Polar products for both passes and a fresh look at the Polar approval request (O-18): the product is now described as an access pass for a self-service marketplace, not a listing. Unverified whether Polar's approval covers this.
- PRD text lists: appendix A.

## 6. Risks

| Risk | Note |
|---|---|
| The two prices are changed later and one pass becomes worse | The config test in 2.3 fails the build |
| Founders negotiate pay per creator, so each creator needs a different offer, so each costs a Campaign Pass | Real price per creator is then $49, not $9.80. OQ-67 (ADR-034) and OQ-74 ask whether one pass should cover several offers |
| The Annual Pass is bought by people who then churn out unlimited offers | Per-offer slot cap, invite limits, audit; no cap on offers in this proposal |
| Counsel changes the refund rule | R16 is a draft |
| Polar fees or plan differ from the page read | Unverified; confirm at checkout (O-10) |
| A late webhook after a seat hold lapsed | Automatic refund path, tested |

## 7. Rulings and open decisions

Founder rulings of 6 December 2026:

| ID | Ruling |
|---|---|
| D-29 | Written approval given for Polar as the payment processor for both passes. |
| Cap | The Founding Annual Pass is capped at **20 deals** (ADR-039). Not "unlimited". |
| OQ-70 | Campaign Pass has no clock in V1 (recommendation, accepted). |
| OQ-73 | The Founding Partner badge goes to Founding Annual holders. The "first 30, first listing free" copy is retired. |
| OQ-74 | "One launch" is one offer in V1, with no credit toward the annual pass (recommendation, accepted). |
| Refunds, seller disclosure, annual renewal, existing-customer migration (OQ-71, OQ-72) | Drafts are held outside the repository for founder review. Not binding and not shown to customers until the founder approves them in writing. |

Open:

| ID | Question | Recommendation |
|---|---|---|
| OQ-80 | With a 20-deal cap, $199 costs $9.95 per deal at the cap and $19.90 at 10 deals. A fully used Campaign Pass costs $9.80 per deal. The annual pass is never cheaper per deal. Its only advantages are several launches and 12 months. The founder asked that value be "genuinely appealing". Does the cap or the price change? | Choose one: (a) keep $199 and raise the cap to at least 30 deals ($6.63 per deal); (b) keep the cap at 20 and lower the price (at $149 it is $7.45 per deal); (c) keep both and sell the annual pass only as "many launches in one year" with per-deal math shown honestly. Architect recommends (a). Until decided, Backend builds with `FOUNDING_ANNUAL_MAX_DEALS` 20 and `FOUNDING_ANNUAL_PRICE_CENTS` 19900, and the config test for rule 3 is written as `it.todo`. |
| OQ-81 | Is the Founding Annual Pass still limited to the first 20 founders (`FOUNDING_ANNUAL_SEATS` 20), or open to everyone? The founder's answer to "seats or deals" was "deals". It did not say whether seats also stay. | Keep 20 seats (the "Founding" name needs a cohort). Config constant, so changing it is one line. |

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Direction decided 5 Dec 2026. Design accepted 6 Dec 2026 with ADR-039. OQ-80 and OQ-81 open | 6 Dec 2026 |
| Principal Software Architect | Proposed | 5 Dec 2026 |
| QA / Security | Pending review | |

## Appendix A. PRD lines that change if this is approved

Line numbers at 49f409c. The founder edits the PRD through change control (§1.5). None is edited here.

| Line(s) | Topic | Change |
|---|---|---|
| 21 | Principle: seller is an individual; "$39 listing" collected through Polar | Say "passes" |
| 51, 358 | Guardrails and §3.8: Founding Partner promises; founding cohort of 30 | Cohort becomes the first 20 annual-pass founders |
| 142 | v1.4 change-log row for R12 | Historical; leave |
| 352 to 353 | Phase table: "first paid listings from non-founding founders" | Say "first paid passes" |
| 358 to 365 | §3.8 model, zero-applicant extension, re-hire | Replace with section 2.2 |
| 367 to 383 | "What $39 nets us" and listings-per-month math | Replace with section 2.11 |
| 425, 427 | Pre-sale test: "Founding Listing Credit" at $39; founding scarcity | Update the product, price and count |
| 437, 451 to 452 | H1 and H6 ("pay $39 for a listing") | Restate for passes |
| 460, 506 | "paid listings"; "Will anyone apply to my listing?" persona row | Reword |
| 591 | Seeded-claim Gherkin: "founding cohort has fewer than 30 founders" | Config-driven count |
| 617 to 656 | US-02 "Founding slot or $39 checkout" | Rewrite for the two passes |
| 1309, 1316, 1326 | US-14 rebook: "no listing fee"; "founding slot or $39"; "avoid listing fees" | Reword |
| 1357 to 1361 | Zero-applicant and day-30 scenarios | Mark retired for pass offers |
| 1400 | F-05 "Listing payment and founding cohort" | Rewrite |
| 1706 | Journey row 11: "You're Founding Partner #12 of 30" | Config-driven |
| 1742 to 1750 | Sequence diagram: listing checkout, 15-minute reconcile | Pass checkout |
| 1805 | E-21 zero-applicant extension email | Dormant |
| 2195 to 2197 | C-01 to C-03 | Mark dormant; add the new constants |
| 2227 | C-33 `PENDING_PAYMENT_EXPIRY_DAYS` | Applies to passes |
| 2393 | `offer_payments` table | Stays; add `passes` |
| 2867 to 2868, 2878 to 2879 | Offer state machine guards and "amount = 3900" | Section 2.7 |
| 3308 | T14 | Reconcile passes |
| 3307 | T13 | Skip pass offers |
| 3320, 3475 | Polar row; "only money we receive is the $39 listing fee" | Passes |
| 3537, 3540, 3558 | A1, A4, R7 | Reword |
| 3580, 3592 | R29, revenue note ("capped by the $39 listing fee") | Reword |
| 3599, 3622, 3630, 3640 | Metrics, revenue target, Gate C ("≥ 10 paid listings"), H1 | Paid passes |
| 3632, 4347 | Launch-announcement gate: "10 genuine Founding Partner offers live" | Still 10 offers; the badge now means an annual pass |
| 3723 | Glossary: Founding Partner | Update |
| 3742 to 3743 | **D-03, D-04 (Locked)** | Superseded by the founder decision of 5 December 2026; record as new decision D-52 |
| 3772 | D-33 "Prices ($39 listing, $99 boost)" | Update the price list |
| 3783 | D-44 | Badge for annual holders |
| 3797, 3810 | O-2, O-15 | Update |
| 4195, 4275 to 4277 | Appendix J rows 47, 42, 43, 44 | Update |
