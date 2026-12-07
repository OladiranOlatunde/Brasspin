# Legal drafts: Terms, Privacy, Refunds, Use rules, Disputes, Seller disclosure

**Status: DRAFT for founder review. Not published. Not legal advice. No counsel has reviewed it (founder decision, 7 Dec 2026).** Nothing here goes on a public page until the founder approves it in writing.

## Source and license

Adapted from the Basecamp open-source policies / CC BY 4.0.
- Source: `github.com/basecamp/policies` (`terms/index.md`, `refund/index.md`, `abuse/index.md`), read on 7 December 2026. The repository was archived by its owner; its README points to 37signals.com/policies for the current versions.
- License: `LICENSE.md` in that repository is the Creative Commons Attribution 4.0 International Public License (https://creativecommons.org/licenses/by/4.0/). The README gives the attribution line above.
- **Changes made (CC BY 4.0 requires saying so):** rewritten for Brasspin; removed every 37signals product, address, vendor and policy link; replaced the account, payment, refund, cancellation, uptime and liability sections with Brasspin's passes, creator and founder rules and direct-payment model; added the dispute and use rules for a deal marketplace. The structure and the plain tone follow the source. The Privacy policy is written from what Brasspin's code stores, not copied.
- The published pages must carry the attribution line and a link to the license, in the footer of each adapted page.

## Founder facts used

Entity name: Brasspin. Postal address: none (contact by email). Support: hello@Brasspin.co. Payments by Polar. No tax statement is made. Nobody has paid and nobody was promised anything before 7 December 2026. Disputes are handled by email. The Founding Annual Pass is 30 deals, 20 seats; the Campaign Pass is one launch, up to 5 deals.

## Claims that must stay true (each is checked against the code)

| Claim in the drafts | Where it is true |
|---|---|
| Raw IP addresses are not stored; a daily-salted hash is | `src/db/schema/tracking.ts` (`ip_hash`) |
| We do not hold, move or guarantee money between founders and creators | PRD K3; `tests/invariants/k3-terminology.test.ts` |
| Passes: $49 one launch up to 5 deals; $199, 12 months, up to 30 deals, 20 seats; no auto-renewal | `src/config/constants.ts`, ADR-035, ADR-039 |
| Disputes: reasons not received, wrong amount, other; seven days to acknowledge | PRD §10.5.3, US-11 |
| Invite links expire after 7 days | ADR-038 |

## Open items for the founder (not invented by me)

1. Deletion periods for closed accounts (the source says 30 and 60 days). The drafts say "within 60 days" for account data **only if Backend confirms a deletion job exists**; it does not today. Until then the drafts say we delete on request by email.
2. Governing law and courts: left out. Counsel is excluded by your decision, so I did not invent a jurisdiction. Say which law you want named.
3. Whether Polar is the seller of record for tax purposes: not verified, so the drafts say "prices are shown at checkout" and nothing about tax.
4. Subprocessors list: Render and R2 are planned, not live. The list is marked accordingly and must be checked on the day you publish.
