# DRAFT pass terms (approved in principle 7 Dec 2026; NOT published; counsel review required before real money)

**Status:** drafted 6 December 2026. The founder approved the positions below on 7 December 2026 (refunds: billing errors plus 14 days if unused, no uptime clause; no auto-renewal and no second-year price promise; seller disclosure as written). **Not published. Not legal advice.** Do not show any of this to a customer until the [square brackets] are filled and counsel has reviewed it (PRD O-21). Stay in the Polar sandbox until then.
**Counsel:** these are plain-language drafts, not reviewed by a lawyer. PRD item O-21 already calls for counsel on refunds and seller disclosure. Items in [square brackets] are facts only you have. I did not invent them. Where I give a recommendation, it is a recommendation, not a decision.
**Payment processor:** Polar (approved by you on 6 December 2026, D-29). **I have not verified** whether Polar acts as the merchant of record for these sales. Section 2 depends on it. Check Polar's current terms before publishing.

Decisions these drafts rest on: Campaign Pass $49.00, one launch, one offer, up to 5 deals. Founding Annual Pass $199.00, 12 months, up to 30 deals (ADR-039, 7 December), first 20 founders (OQ-81 ruled). Both one-time payments, no subscription, no automatic renewal. Creators are paid directly by the founder; the platform does not hold or move that money (K3).

---

## 1. Refund terms

### Recommended position (customer-facing wording)

**Refunds**

> You pay for a pass once. We refund a pass in these cases:
>
> 1. **We charged you wrongly.** You were charged twice, charged an amount different from the price shown, or charged for a Founding Annual Pass seat that was no longer available. We refund the full amount, and we tell you by email.
> 2. **You have not used it.** If you ask within [14] days of buying and you have not sent an invite or accepted a creator on that pass, we refund the full amount.
> We do not refund a pass after you have used it for a deal, except in case 1. We do not refund or guarantee what you pay a creator, or what a creator delivers. That is between you and the creator, and the platform does not hold that money.
>
> To ask for a refund, email [support address]. We answer within [2 business days]. A refunded pass stops working: offers that depend on it pause.

### Notes for you

- **This is a change from R16**, which says no refunds except billing errors. Case 2 (unused, 14 days) is OQ-72's recommendation, approved 7 Dec subject to counsel.
- The uptime clause was removed (founder, 7 Dec). Revisit after a month of measured uptime.
- The refund of a Founding Annual Pass releases its seat (ADR-035). The founding number goes back to the pool. Say so if you want it in the public text.
- Some places give buyers legal rights to cancel that you cannot remove by contract. Check this with counsel for the countries you will sell to. Polar's own terms may also apply to refunds if it is the merchant of record.

---

## 2. Seller disclosure

### What this section must say (facts only you have)

> **Who you are buying from.** [If Polar is the merchant of record: "Polar Software Inc. [confirm exact entity and address from Polar's terms] sells the pass to you as the merchant of record and handles payment, tax and your receipt. Brasspin provides the software."] [If you are the seller: "The seller is [legal name], [address], [country], [registration number if any]."]
>
> **What the price includes.** $49.00 USD (Campaign Pass) or $199.00 USD (Founding Annual Pass). [Tax: "Tax is added at checkout where required" or "Prices include tax", matching how Polar is configured.]
>
> **What you are not buying.** A pass is software access. It is not a promise of results, signups, views or revenue. It does not include the fee you pay creators. You pay each creator directly, on the terms you both accepted.
>
> **Contact.** [support email], [postal address if required].

### Notes for you

- I cannot fill the brackets. They are legal and tax facts about your company. Please give them to me or Content.
- The disclosure must match what Polar shows at checkout. If they disagree, Polar's checkout is what the buyer sees last.
- Do not describe the pass as an investment, "lifetime" access, or "best value". The copy rules ban those words.

---

## 3. Annual renewal rules

### Recommended position

> **No automatic renewal.** A Founding Annual Pass lasts 12 months from the day you pay. We do not store your card for renewal and we do not charge you again. [On the day the pass ends it simply stops. Offers you already published keep running until their deals finish; you cannot start new deals on that pass.]
>
> **Before it ends.** We email you [30] days and [7] days before the end date, with the date and the number of deals you used.
>
> **Buying again.** [Option A: "When your pass ends you can buy a Campaign Pass for each launch, or a new annual pass if one is on sale at that time. We do not promise the same price or availability."] [Option B: "You can renew at $[price] for 12 more months."]

### Decisions (approved 7 Dec as recommended)

| Question | My recommendation |
|---|---|
| Is there a renewal price, and is it promised? (OQ-71) | **No promise.** Say nothing about the second year until you decide, as ADR-035 says. Use Option A. "Founding" pricing then stays a one-time thing |
| What happens to deals in progress when the pass ends? | Deals already confirmed continue to the end. The pass limits starting new deals, not finishing existing ones |
| Do unused deals carry over? | No. 30 deals in 12 months. Unused deals expire with the pass |
| What if the 30-deal cap is reached before 12 months? | The founder can buy a Campaign Pass for further launches. The pricing page says this plainly. At 30 deals the annual pass is $6.63 a deal, against $9.80 for a full Campaign Pass |

---

## 4. Entitlement migration for existing customers

### What I could verify

- **No paying customer exists.** The old product was a $39 listing fee with "first 30 founders, first listing free" (`LISTING_PRICE_CENTS` 3900, `FOUNDING_COHORT_SIZE` 30). The paywall for it (#95) was never merged. The payment code for it was never live. I found no evidence in the repository of any founder having paid. **I cannot see your outside records** (emails, DMs, spreadsheets, Polar). If anyone paid or was promised something, tell me and I will redo this section.
- The passes are new tables (`passes`, migration 0010). There is nothing to migrate in the database today.

### Recommended position

1. **Paid $39 listings (if any):** refund in full to the original payment method, or honour them as a Campaign Pass credit, at the founder's choice **per customer, in writing**. Never convert silently.
2. **"First listing free" promised to a founder (in outreach, in a DM, or on a page):** honour it by giving that founder one **Campaign Pass at no charge**, recorded as a pass with amount 0 (the schema allows amount 0 or more). This keeps the promise and puts them in the same system. Do this by hand with the founder's agreement, and record it in `audit_log`.
3. **"Founding Partner" badge promised to the first 30:** the badge now goes to Founding Annual Pass holders (ADR-035 OQ-73). A founder who was promised the badge and does not buy the annual pass would lose it. Recommendation: honour the badge for those named people only, in writing, and stop promising it to anyone new.
4. **Copy:** retire "first 30, first listing free" everywhere. The seeded outreach and launch pages contain it (`docs/launch/founding-30-offer.md` and others). Content must replace them before launch.

### Still needed from the founder

- Confirmation that nobody paid or was promised a free listing or the badge. Then record "no existing customers as of [date]". If anyone did, choose per person for items 1 to 3.

---

## 5. Things I deliberately did not write

- A warranty, a limit of liability, a governing-law clause, or an arbitration clause. Those are for counsel.
- Any promise about uptime, refunds of creator fees, or the outcome of a deal.
- Any wording that calls the platform a holder, transmitter or guarantor of money (K3).
