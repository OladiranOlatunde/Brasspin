# Handover: Frontend /pricing (pilot state)

Date: 7 December 2026. First slice of frontend tasks 5–10.

- **What:** `/pricing` in the marketing group, a server component with the pilot notice, two equal read-only pass cards (Campaign, Founding Annual) from `PASS_CONFIG`, and the shared cost disclosure. No buy button and no radio, per the design doc's "Pilot / unavailable" state. Copy in `src/components/copy/pricing.ts` (registered in `copy.test.ts`). `docs/components.md` created with the two new items.
- **Files:** `src/app/(marketing)/pricing/page.tsx`, `src/components/pricing/{pass-cards.tsx,pricing-model.ts,pricing-model.test.ts}`, `src/components/copy/pricing.ts`, `tests/a11y/sample-pages-structure.test.ts`, `docs/components.md`.
- **Deliberate differences from the design doc:** the annual card says "Up to 30 deals over 12 months" (founder ruling, `FOUNDING_ANNUAL_MAX_DEALS`), not "up to 10 active deals per offer, no total cap". Per-deal examples use half-up (`divideCentsRounded`) per the founder ruling; `passOptions()` in `src/server/passes/pricing.ts` still rounds UP (`divideCentsCeil`), so the paywall option list and this page can differ by one cent. Backend to align or the founder to say which wins.
- **Not built, and why:** the radio, checkout hand-off and return states need approved seller, refund and tax terms (design doc section 10 placeholders) and the Polar sandbox products. Seller and refund lines are not shown.
- **Verified:** typecheck, eslint, vitest (see the PR). Structure audit covers the page; contrast, focus order and axe in a browser were not run here.
