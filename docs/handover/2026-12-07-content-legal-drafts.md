# 7 December 2026: Content (written by the Architect because the Content agent's environment had no checkout): legal drafts

**Changed:** `docs/legal-drafts/` README, terms, privacy, refunds, use-restrictions, dispute-handling, seller-disclosure. Nothing is published.
**Source:** `basecamp/policies` (terms, refund, abuse files read on 7 Dec; license is `LICENSE.md`, CC BY 4.0). The privacy policy is written from the code (`ip_hash`, Auth.js Resend sign-in, no `Set-Cookie` in the tracking code), with Basecamp's section structure only.
**Ran:** `pnpm lint`, `pnpm typecheck`, `pnpm test` (see PR). Not run: the banned-copy gate over these files unless the suite covers `docs/legal-drafts`.
**Not done:** the pricing, FAQ, email and outreach copy that exists only in the Content agent's chat; the sweep of "first 30 / first listing free" across 13 files (`docs/launch/*`, `docs/help/*`, `docs/runbooks/*`, `src/components/copy/marketing.ts` and others); the reword of the invite "best deliverable" line. These need the Content session in a real checkout.
**Open for the founder:** deletion periods, governing law (left out), subprocessor list on launch day, hosting region, Polar tax role (not claimed).
