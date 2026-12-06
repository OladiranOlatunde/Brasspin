# Landing page copy — invite-first pilot

**Status:** revised editorial proposal, 6 December 2026, for PR #119. Replaces the earlier board-first draft. The founder's 5 December decisions govern this proposal; the public board and application queue remain in the product, independently gated by `BOARD_ENABLED` and `APPLICATIONS_ENABLED`, default OFF. This document changes no runtime UI. Founder and Designer approval required before publication.

Render brand interpolation from `BRAND.name`, not a literal product name. Get prices and seat availability from server config. Use FES-001 semantic tokens and existing components only; one ink primary action per viewport. Do not imply a customer count, result, delivery, or checkout is live unless verified.

## Hero and calls to action

| ID | Proposed copy |
|---|---|
| land.eyebrow | Paid creator collaborations, clear from the start |
| land.h1 | Know who you want to work with? Start with a clear offer. |
| land.sub | Set the work, pay and deadlines once. Invite a creator privately. They can read the complete terms before deciding. |
| land.cta.founder | Create an offer |
| land.cta.founder.pilot | See how it works |
| land.cta.pricing | See pricing |
| land.creator.instruction | Received an invitation? Open the link in your email. |
| land.microcopy | Founders pay creators directly. Creator fees are separate from pass prices. |

When the founder builder and private invitation flow have been verified, show **Create an offer** as the sole ink button. Route it to the builder for authenticated founders or to approved sign-in onboarding with safe return. While the pilot is closed, do not send a visitor into an unimplemented purchase path; show **See how it works** as the sole ink button, linking to the on-page explainer. **See pricing** is an underlined secondary link, not another primary button.

When `BOARD_ENABLED=false`, do not render Browse offers, board cards, public listing count, board search or the PWA board shortcut. When `APPLICATIONS_ENABLED=false`, do not render Apply, application counts or creator application prompts. The flags operate independently; do not delete the underlying features. Route/API enforcement belongs to Backend.

## How it works — three steps

**1. Set the offer.** State what the creator will make, the due dates, the base fee, any bonus conditions and the usage rights.

**2. Invite the creator.** Send one private link to the creator you chose. They can read every term before Accept. No application step.

**3. Record what happens.** Both sides confirm the agreed terms. After work, record evidence, the statement and direct payment confirmation as each feature is available. A recorded status is not an independent promise of performance.

## Trust and limits

**Heading:** Clear terms, clear responsibilities

Founders pay creators directly. The pass covers use of the product, not the creator's fee. We record the offer and what each party confirms; we cannot promise a post will be delivered, a campaign will get results, or payment will arrive.

YouTube is the only platform eligible for an official post-live check. After a successful API check, label evidence **“Live on YouTube, checked {date}”**. For other platforms, and an unchecked YouTube post, say **“Creator-reported. We have not independently checked whether this post is live.”**

No fabricated reviews, customer logos, live numbers or receipt examples. Any mock data must carry a prominent "Sample" label. Do not describe the offer or verification service as already deployed based only on this proposal.

## Pricing preview

**Heading:** Two passes, with creator fees separate

**Campaign Pass:** $49.00 for one launch with up to five deals. If all five are used, the pass cost is $9.80 per deal. For three, an upward estimate is about $16.34; conventional half-up to cents is $16.33, so do not mislabel that estimate.

**Founding Annual Pass:** $199.00 for 12 months, with up to 10 active deals per offer. **20 founder seats — pending founder confirmation: seats vs deals.** That seat limit concerns purchasers, not a total deal limit.

**Quiet link:** See pricing.

**Before checkout:** [FOUNDER PLACEHOLDER — approved seller identity, refund terms and annual renewal disclosure must be shown before purchase.] Do not display unresolved legal copy as a policy or enable checkout.

## For creators with a private invite

**Heading:** Invited to a creator deal?

Your founder's link shows the work, pay, due dates, bonus conditions and rights before you accept. You can decline without creating an account. To accept, sign in using the invited address under the proposed invite design.

**Instruction:** Open the private invitation link in your email. There is no public invitation search while the board is hidden.

## FAQ links

Link to the founder FAQ in `docs/launch/invite-first-copy-119.md`, not the old free-listing FAQ. The public FAQ should answer how invite-first works, who pays the creator, what a pass costs, what is and isn't checked and what happens if delivery is late.

## Search and share text

- Page title: `{{brand}} — paid creator deals with clear terms`
- Meta description: `Set the work and pay, invite a creator privately and agree the terms before work starts. Founders pay creators directly.`
- Social card: `Set the terms. Invite the creator. Keep a shared record.`

## Designer and QA acceptance

At 320px and 390px, the heading, description, one primary CTA and pricing link must fit without horizontal overflow. Use semantic tokens, keyboard-visible focus and 44px tap targets. Underlined links stay distinguishable. At 200% zoom and 400% reflow, no content or button is hidden behind a sticky element. Test all four flag combinations and pilot/no-checkout state. Confirm **no** Browse or Apply affordance appears with its flag OFF.

**What remains unverified:** runtime homepage, checkout approval, seller identity, refund and renewal terms, pass implementation, official YouTube integration, actual email delivery and signup timing. No claimed local browser or accessibility test.
