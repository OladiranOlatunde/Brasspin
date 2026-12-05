# Handover

## frontend/creator-kit (B7.6)

- Requirement: F-26 / US-07 Creator Kit, PRD §7.6.1 and US-07 Creator Kit scenario; FES-001 §12.1 workspace tabs and §17.3.
- Added a reachable sample creator kit from the creator deals dashboard. The kit renders the nine required blocks, each with a copy control, and formats brief and template blocks deterministically from the existing Pocketbook CLI mock offer.
- No selected founder angle, Proof Vault links, promo code or CTA exists in this fixture, so those blocks say that the values are absent. The sample link is labelled as a placeholder. The page says the kit is sample data and includes the guardrail: “Use your own voice. This is a guardrail, not a script.”
- Needs another lane: Backend for authenticated deal kit API, deterministic generation from accepted terms, link/code, source-version updates and Kit updated state. Creator workspace tab navigation is not wired to real deal data. QA for copy-action behavior, access control and kit determinism; Designer for UI review.
