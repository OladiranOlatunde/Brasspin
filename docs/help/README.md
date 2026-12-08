# Help articles: first user flows

**Status:** draft proposal. Not approved copy. These describe the flows as the PRD v1.3 and FES-001 v1.1 design them. They are **not verified against the product**: screens, button names and timings may differ at launch. Check each article against the live product before publishing it, and delete any step that isn't live.

## Articles

**For founders**

| Article | Covers | PRD |
|---|---|---|
| [Publish your first offer](founder-publish-first-offer.md) | Sign-in, offer builder, publish (article predates passes and is marked superseded) | US-01, US-02 |
| [Review applications and accept a creator](founder-accept-a-creator.md) | Applicants, locked terms, the 72-hour confirmation | US-05 |
| [Pay a creator and get your receipt](founder-pay-and-get-receipt.md) | Statement, marking paid, the creator's confirmation, receipt | US-10, US-11, US-12 |

**For creators**

| Article | Covers | PRD |
|---|---|---|
| [Find an offer and apply](creator-find-and-apply.md) | Browsing without an account, reading pay, applying | US-03, US-04 |
| [Confirm the terms and deliver](creator-confirm-and-deliver.md) | Confirming terms, link page, posting, evidence | US-05, US-06, US-07, US-09 |
| [Get paid and confirm](creator-get-paid.md) | Statement, "I received it", problems, receipt | US-10, US-11, US-12 |

## Conventions

- `{{brand}}` is `BRAND.name` from `src/config/brand.ts`. Never replace it with a literal name. The name is still pending domain and trademark clearance (PRD D-14, O-4, O-22).
- `{support_contact}` is a placeholder. The PRD calls for one support inbox (§10.16) and names no address.
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure, privacy or legal line. It stays draft until counsel reviews it. **[DRAFT disclosure language]** means the same for anything about telling an audience a post is paid.
- Button names follow FES-001 (for example "Mark as paid"). If the product's label differs, the product wins and the article changes.
- Numbers come from config at publish time: C-01 (30 founding spots), C-02 ($39), C-03 (30 days), C-05 (7 days), C-10 (3 days), C-11 (7 days), C-14 (10 creators), C-16 ($25), C-35 (3 days), C-53 (72 hours). If config changes, the article changes.
- Voice: plain, second person, sentence case, no exclamation marks near money (FES-001 §3). No claim that {{brand}} holds, moves or pays creator money (PRD K3).

## What the labels on numbers mean

Used in several articles. From PRD §9.3 and §9.3.1.

| Label | Meaning |
|---|---|
| Verified · pixel / server / YouTube API / Stripe | Counted from that source. Say which when you quote a number |
| Founder-signed | A signed event sent from the founder's own backend |
| Link page | Counted by {{brand}} on the creator's link page. A lower bound |
| Creator-reported | Typed in by the creator. Counts only if the founder accepts it, and never toward customer or revenue bonuses |
| Provisional | Not final. Only the statement is final |
| Under review | Flagged by integrity rules and left out for now |

## Not covered here

Pixel and server-event setup, Stripe connection, bonus ladders in depth, rebooking, the link page editor, receipts sharing beyond the basics, and the founder dashboard. Each needs its own article once the flow is verified.

## Open items for the founder

1. **Support contact** is not defined (`{support_contact}`).
2. **Which flows are live on launch day.** Articles describing capabilities that aren't live (for example read-only Stripe verification, a Wave 2 item) are not included. Check each article before publishing.
3. **Where help lives.** If the product shows these articles, their strings belong in `src/content/` (FES-001 CR-10). The Frontend lane wires them in once approved.
4. **Counsel (O-9, O-21)** on every marked line.
