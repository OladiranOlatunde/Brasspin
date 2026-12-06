# ADR-039: The Founding Annual Pass is capped at 20 deals

| | |
|---|---|
| **Status** | **Accepted** by the founder on 6 December 2026 (cap). OQ-75 and OQ-76 below are open. |
| **Date** | 6 December 2026 |
| **Author** | Principal Software Architect |
| **Founder ruling** | Asked whether the Founding Annual Pass is "20 seats or 20 deals", the founder answered: "It is 20 deals." |
| **Supersedes** | The words "unlimited active deals" in ADR-035 and in `docs/design/pricing-and-invite.md` (PR #119). |

## 1. Decision

`FOUNDING_ANNUAL_MAX_DEALS = 20` in `src/config/constants.ts`. A Founding Annual Pass allows at most 20 deals in its 12 months, counted as ADR-035 section 2.5 counts deals for the Campaign Pass (an invite or an accept that creates a deal). Any offer may use the pass. The 21st returns `402 payment_required` with `details.reason = "pass_deals_used"` and the options.

The number appears only in config. Copy injects it. The per-offer cap of 10 active deals (ADR-035) stays.

## 2. Consequences

- Copy must not say "unlimited". It says "up to 20 deals in 12 months".
- At the cap, $199.00 is $9.95 per deal. A fully used Campaign Pass is $9.80 per deal. See OQ-75 in ADR-035: the annual pass is never cheaper per deal. The pricing page must show this arithmetic honestly, computed from config, and must not use "save" or "best value" wording.
- ADR-035 rule 3 cannot hold. Its config test is an `it.todo` until OQ-75 is answered.
- Backend: `deal_limit` on annual passes is set from `FOUNDING_ANNUAL_MAX_DEALS` at purchase and stored on the row, so a later config change does not alter a pass already sold.
- QA: a test that the 21st deal on an annual pass is refused, and one that the stored limit survives a config change.

## 3. Open

OQ-75 (value) and OQ-76 (seats), recorded in ADR-035 section 7.
