# Handover

## frontend/wire-api (B6)

- Replaced the public offers board and offer detail sample reads with browser calls to `GET /api/v1/offers` and `GET /api/v1/offers/{slug}`. API responses are adapted to the existing presentation type; unavailable payment timing and delivery dates are not invented.
- Sign-in was already using the Auth.js API flow on main.
- Still on sample or local-only state: founder deals/dashboard and founder offers/dashboard; creator deals and earnings; offer builder save/create/publish (backend create contract currently requires offer `platforms` not present in the builder and has no draft PATCH/autosave endpoint); application form (main lacks the A1 fields and does not match the backend input contract); statement/revision and dispute/receipt screens; paywall checkout/founding claim UI; offer builder startup step (no GET `/api/v1/startups/me`).
- Backend/API gaps: no GET startup profile endpoint; no draft update/autosave endpoint; offer builder/API field mismatch (`platforms`, target audience and complete terms); application form/API mismatch and missing A1 fields; no list endpoints for a founder's own offers/applications or creator's deals; no publish-payment checkout endpoint wiring in frontend.
- The public offer list endpoint returns live offers only and is paginated. UI currently requests the first 100 and does not expose `next_cursor`; full offers and later pages are not shown yet.
- Needs another lane: Backend to align the create/application/startup read contracts and add missing endpoints; QA to add API-flow coverage (tests/ outside this lane).
