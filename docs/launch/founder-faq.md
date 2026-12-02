# Founder FAQ

**Status:** draft proposal. Not approved copy. Meant to fit one printed page and to be linked from outreach. Answers are written to stay under about 40 words (FES-001 §16.4).
`{{brand}}` is `BRAND.name` from `src/config/brand.ts`. **[COUNSEL O-21]** marks a money, payment, tax, disclosure, privacy or legal line, which stays draft until counsel reviews it.

---

## Founder FAQ

**What is {{brand}}?**
A board where startups post structured, paid offers for creators. Creators browse without an account and apply. You pick, both sides confirm the same terms, and the deal ends with a statement and a receipt.

**What does it cost?**
Your first 30-day listing is free if you're one of the first 30 founders to publish. After that, $39 for 30 days. Hiring a creator you've already worked with again is free. No commission in V1.

**What if nobody applies?**
We can't promise applicants. On a paid listing, if no complete application arrives in 30 days, we extend it once, for 30 days, at no charge. That's an extension, not a refund. The free listing isn't extended.

**How many creators are on it?**
It's new, and we only quote live numbers from the product. We can't promise how many creators will apply to your offer.

**How do I pay the creator?**
Directly, the way you agreed, such as PayPal, Wise, bank transfer or Stripe. You mark it paid. The creator confirms they received it, and you both get a receipt. **[COUNSEL O-21]**

**Do you hold my money or take a cut?**
No. We never hold your money, and there's no commission in V1. We record the statement and the payment confirmation. **[COUNSEL O-21]**

**What's the most I can owe?**
You set the base pay and the caps. Before you publish, the builder states the most you could pay in plain words. Bonuses only apply when the results you set are met.

**Do I need to install anything?**
No. The creator's link page counts views, plays, code copies and clicks with no code on your site. You only need a verified source, such as signed server events or a pixel, if you offer a bonus for signups, customers or revenue.

**How are results counted?**
Every number shows where it came from. Link page counts are a lower bound, and some browsers limit tracking, so real results can be higher. Creator-typed numbers are labelled creator-reported and never count toward customer or revenue bonuses.

**What if a creator misses a deadline or disappears?**
If they don't confirm the terms within 72 hours, the spot reopens. A late deliverable gets a 3-day grace period. If you haven't acted, the deal lapses 7 days after the due date and the spot reopens. No account is suspended automatically.

**What if we disagree about the amount or the payment?**
Both of you see the same itemised statement and an event log. You can revise a statement once, with a reason. The creator can confirm payment or report a problem. We don't mediate: we record it, and you sort it out directly. **[COUNSEL O-21]**

**Do posts have to say they're paid?**
Yes. Every post must clearly say it's paid, and the offer builder locks this on. **[DRAFT disclosure language: not reviewed by counsel (O-21).]**

**Can I reuse the content?**
Only as far as the usage rights in your offer allow. You choose: just on their channel, repost on your channels, or use in paid ads.

**What data do you keep?**
Link pages set no cookies and store a daily-salted hash instead of a raw IP address. We keep records tied to statements and receipts for longer, for accounting. **[COUNSEL O-21: privacy wording is draft until counsel reviews it.]**

---

*Questions we haven't answered here: {support_contact}.* (The support contact is not set in the PRD. See open item 1.)

## Notes for the sender (not part of the page)

### Sources

| Answer | Source | Status |
|---|---|---|
| What it is | PRD §1.2, §3.0 | requirement |
| Cost, free first listing, re-hire, no commission | PRD §3.8, D-03, D-04, D-07, C-01, C-02, C-03 | approved decision |
| Extension on paid listings only | PRD §3.8, US-15, C-04 | requirement |
| Creator numbers: no number quoted | PRD R1 (cold start is a named risk) | requirement |
| Pay directly; mark paid; confirm | PRD US-11, K3 | approved decision; payment methods listed in US-11 |
| Maximum owed; bonus rules | PRD US-01, §7.5 | requirement |
| No code needed; verified source for bonuses | PRD US-07, US-08, D-17 | requirement |
| Counted results and labels | PRD §9.3, §9.3.1, IR-21 | requirement |
| 72 hours; 3-day grace; 7-day lapse; no suspension | PRD C-53, C-08, C-09, D-12, US-13 | approved decision (D-12, D-31) |
| Statement, revision, dispute | PRD US-10, US-11 | requirement |
| Posts must say they're paid | PRD §11.5, FES-001 §19.2 | requirement; wording draft |
| Usage rights options | FES-001 §15.3 section 5 | requirement |
| Data | PRD §11.4, §10.4.3, F-13 | requirement |

### Before you publish this page

- Every capability it names (link page, pixel, server events, statement, event log, receipts) has to exist in production. PRD describes them; none is verified. Delete any answer that describes something not live.
- "How many creators are on it?" stays as written until a real count exists. If you add one, it must be a live database value.
- The checkout provider is not named (PRD O-20).

### Open items

1. **Support contact.** The PRD calls for one support inbox with an auto-reply linking to the FAQ (§10.16) but names no address or channel. `{support_contact}` stays a placeholder until the founder sets one.
2. **Counsel review (O-9, O-21)** of every marked line, and of the Terms and Privacy pages this FAQ leans on.
3. **Source of truth for FAQ text in the product.** If the product shows an FAQ, its strings belong in `src/content/` (FES-001 CR-10). The Frontend lane wires them in once approved.
