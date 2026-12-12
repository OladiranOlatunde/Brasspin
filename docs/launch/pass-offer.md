# Pass offer copy (current, 7 December 2026)

**Status:** proposed copy for founder approval. Not live. Numbers come from config (`src/config/constants.ts`): `FOUNDING_ANNUAL_MAX_DEALS` = 30, 20 founder seats, Campaign Pass $49 and up to 5 deals, Founding Annual Pass $199. If config changes, this copy changes. **No clocks of any kind, no open-ended deal counts, no second-year price promise.** Checkout stays in the Polar sandbox until the founder says otherwise.

## Facts this copy may state

| Statement | Source |
|---|---|
| Campaign Pass: $49, one launch, up to 5 deals | ADR-035 |
| Founding Annual Pass: $199, 12 months, up to 30 deals (about $6.63 a deal) | ADR-039 |
| 20 founder seats, shown as the real number left | ADR-039 |
| One-time payment, no automatic renewal | ADR-035, `docs/legal-drafts/refunds.md` |
| You pay creators directly; Brasspin does not hold or move that money | PRD K3 |
| Refund: billing errors, or within 14 days if the pass is unused | `docs/legal-drafts/refunds.md` |

## Pricing page

**Headline:** Two ways to pay. Creators are never charged.

**Campaign Pass, $49.** One launch. Up to 5 deals. Use it when you have one product to promote.
- One offer, up to 5 creators
- Written terms both sides accept before work starts
- Tracked links, a statement, and a receipt for every deal
- One payment, no renewal

**Founding Annual Pass, $199.** 12 months. Up to 30 deals. For founders who will run several launches.
- Everything in the Campaign Pass, for any offers you run in 12 months
- Up to 30 deals, about $6.63 a deal
- Founding Partner badge
- {n} of 20 founder seats left *(the count is read from the server; show nothing if it cannot be read)*
- One payment, no renewal

**Under the cards:** What you pay a creator is separate. You agree it with them, and you pay them directly. We do not hold it, move it, or take a cut.

**Button labels:** "Choose Campaign Pass" and "Choose Founding Annual Pass". Never "Buy now" with a timer.

## When the 30 deals are used

> You have used all 30 deals on this pass. Deals already in progress continue. To start more, add a Campaign Pass.

## When a pass ends

> Your Founding Annual Pass ended on {date}. Deals already in progress continue to the end. To start new ones, choose a Campaign Pass or a new annual pass if one is on sale. We do not promise the same price or availability.

## Empty and error states

- No seat count available: show the card without a count.
- Checkout unavailable: "Checkout is not open yet. Email hello@Brasspin.co and we will set you up."
- Payment failed: "That payment did not go through. You were not charged twice. Try again, or email hello@Brasspin.co."
