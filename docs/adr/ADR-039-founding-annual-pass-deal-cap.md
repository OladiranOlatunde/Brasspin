# ADR-039: The Founding Annual Pass is capped at 30 deals

| | |
|---|---|
| **Status** | **Accepted.** 6 December 2026: capped ("20 deals"). **7 December 2026: OQ-80 ruled, the cap is 30 deals at $199** (section 4). OQ-81 ruled: 20 founder seats. |
| **Date** | 6 December 2026 |
| **Author** | Principal Software Architect |
| **Founder ruling** | Asked whether the Founding Annual Pass is "20 seats or 20 deals", the founder answered: "It is 20 deals." |
| **Supersedes** | The words "unlimited active deals" in ADR-035 and in `docs/design/pricing-and-invite.md` (PR #119). |

## 1. Decision

`FOUNDING_ANNUAL_MAX_DEALS = 30` in `src/config/constants.ts`. A Founding Annual Pass allows at most 30 deals in its 12 months, counted as ADR-035 section 2.5 counts deals for the Campaign Pass (an invite or an accept that creates a deal). Any offer may use the pass. The 21st returns `402 payment_required` with `details.reason = "pass_deals_used"` and the options.

The number appears only in config. Copy injects it. The per-offer cap of 10 active deals (ADR-035) stays.

## 2. Consequences

- Copy must not say "unlimited". It says "up to 30 deals in 12 months".
- At the cap, $199.00 is $6.63 per deal (integer cents, half-up: 19900 / 30 = 663.33, so 663). Six full Campaign Passes cost $294.00, so the annual pass saves $95.00 (32%) for a founder who would run six launches. The pricing page shows this arithmetic, computed from config, and must not use "best value" or invented discount wording.
- ADR-035 rule 3 now holds: the annual pass is cheaper per deal from the 21st deal, which is within the cap of 30. The config test asserts `crossover <= FOUNDING_ANNUAL_MAX_DEALS`.
- Backend: `deal_limit` on annual passes is set from `FOUNDING_ANNUAL_MAX_DEALS` at purchase and stored on the row, so a later config change does not alter a pass already sold.
- QA: a test that the 21st deal on an annual pass is refused, and one that the stored limit survives a config change.

## 3. Superseded text

The 6 December wording of this ADR said 20 deals. That is withdrawn by the 7 December ruling below.

## 4. Rulings of 7 December 2026

| ID | Ruling |
|---|---|
| OQ-80 | Keep $199.00. Raise the cap to **30 deals**. Decide before the first sale: a pass stores its limit at purchase. Validate the price in the first five founder conversations. If founders balk, lower the price **before** any sale. |
| OQ-81 | Keep **20 founder seats** (`FOUNDING_ANNUAL_SEATS`). The seat count shown must be the real count. No timers, no "only N left" tricks. Say nothing about a second-year price. |
