# Handover

## frontend/paywall (B3)

- Added the standard $39 per 30-day public listing screen at `/founder/offers/[offerId]/publish`, the founding slot presentation component, five concrete listing inclusions, direct-pay trust copy, extension terms, and four PRD FAQs.
- No provider is named in the UI. The CTA gives a visible preview-not-connected response; it does not claim publication or payment succeeded.
- The route currently uses standard state only. Founding eligibility, real slot count, checkout, publish activation/webhook and receipt are server-owned and remain unconnected; no real cohort count was invented.
- Needs another lane: Backend server-selected eligibility, atomic slot claim, checkout session, publish/webhook state and email receipt; QA coverage (tests/ is outside this lane).
