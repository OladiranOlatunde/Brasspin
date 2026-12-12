# 7 December 2026: Content: review of the legal drafts (#147)

**Changed:** `docs/legal-drafts/terms.md`, `privacy.md`, `dispute-handling.md`, `README.md`: five claims fixed or softened and three rows added to the claims table; the list is in the README section "Review of 7 December". Attribution kept: "Adapted from the Basecamp open-source policies / CC BY 4.0" and the "changes were made" note remain on every adapted page.
**Not changed and why:** the liability clause (adapted from the source; no counsel by founder decision); deletion periods, governing law, subprocessors (open items stay open).
**Checked against code:** `src/auth/config.ts` (email link only), `src/db/schema/tracking.ts` (hashed IP), tracking and `try` sources (no cookie writes; **not test-pinned**).
**Ran:** `pnpm lint`, `pnpm typecheck` (see PR). Documents only.
**Publish gate:** receipts and ingest are not built; the pages describe them. Do not publish until they are on `main`.
