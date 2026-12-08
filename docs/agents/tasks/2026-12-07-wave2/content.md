# Content / Designer: legal pages from Basecamp's open policies, plus copy

Read the README here first. Rulings 8 to 12 apply. **Your last run could not start: its environment had no git checkout and no pnpm.** Work only from a real checkout of the repository with `pnpm install --frozen-lockfile` done; otherwise report BLOCKED and stop.

## 1. Legal pages (founder: no counsel; Content adapts, founder reviews)
- Source: `github.com/basecamp/policies` (the 2018 announcement says Creative Commons; **read the repository's LICENSE and note the exact license and attribution it requires**; if you cannot confirm it, stop and report). Copy to `docs/legal-drafts/` first, never straight to a public page.
- Draft for Brasspin: **Terms of use**, **Privacy policy**, **Refunds**, **Seller disclosure**, **Content and sponsorship rules**, **Dispute handling**. Use the founder's facts: entity Brasspin; no postal address (write "contact by email"); support hello@Brasspin.co; payments through Polar; no tax statement (say prices are as shown at checkout and Polar shows any tax; do not claim Polar is merchant of record, it is unverified). Refund rule (7 Dec rulings): billing errors, plus 14 days if the pass is unused; no uptime promise; no automatic renewal; no second-year price promise; a refunded annual pass releases its seat.
- Disputes: the creator and the founder resolve them; Brasspin does not hold or move money or decide who owes what; notices and help go to hello@Brasspin.co by email.
- Keep the attribution line the license requires. Remove everything that does not describe Brasspin (Basecamp products, 37signals, their addresses). Every claim must match what the product does; list each claim and the file that proves it.
- No unfilled brackets may remain except items that need the founder (list them). Mark every page "Draft for founder review, not legal advice".
- Record "no existing customers as of 7 December 2026" in the migration section.

## 2. Copy
2. Commit pricing, FAQ, email, outreach and decline/cancel copy (they exist only in chat today) with 30 deals, 20 founder seats, no timers, no second-year promise, no "unlimited".
3. Retire "first 30, first listing free" everywhere (`docs/launch/founding-30-offer.md` and others); list every file changed.
4. Comp-pass wording stays internal.
5. Statement, mark-paid, dispute and receipt copy including the exact line "Marked paid: $X. Statement total: $Y." and the silence wording (no receipt).
6. Run QA's banned-copy gate and paste the output.

One PR for legal drafts, one for copy. Report per task as the README requires.
