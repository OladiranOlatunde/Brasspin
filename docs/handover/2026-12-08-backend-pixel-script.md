# Pixel script p.js and install check (PR #TBD)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/pixel-script · **Base:** main

## What changed and why
`GET /p.js` (the path the PRD 10.8.2 install snippet names) serves the pixel script, plus the install-check service (Wave 2 task backend-2 section 2, "then the pixel script and its install check").

- **Script** (`src/server/pixel/script.ts`): reads `bp_ref` from the URL, stores it in a first-party cookie (`SameSite=Lax; Secure; Max-Age` = window) and in localStorage with a timestamp, both only under the key `bp_ref`. `window.bd = { track, consent }`; `data-auto-path`, `data-require-consent`, `?bp_verify=`; `sendBeacon` with a `fetch keepalive` fallback (credentials omitted) to the origin the script came from. 2013 bytes raw, **1043 bytes gzipped** (limit 3072), measured by a test.
- **Cache decision:** the URL is the fixed one in every founder's snippet, so it cannot be versioned and `immutable`. `Cache-Control: public, max-age=3600, stale-while-revalidate=86400` plus a strong SHA-256 ETag and 304 on `If-None-Match`: a fix reaches installed sites within an hour, and a revalidation costs no body.
- **No cookies from our side (L-04):** neither the route nor any response sets `Set-Cookie` (tested on 200, 304 and HEAD; also seen on a real `next dev` response). The only cookie is the first-party `bp_ref` the script writes on the founder's own site, as PRD 10.8.2 step 1 specifies.
- **Install check** (`install-check.ts`, `install-check.drizzle.ts`): `createInstallCheck(repo).check(startupId)` returns `waiting`, `receiving_events` or `verified` (+ first verify time and last event time) from `pixel_sites.verified_at` and `last_event_at`, which the ingest endpoint writes. It never fetches the founder's URL (a test greps both files for fetch, http, dns and URL columns).

## Files
`src/server/pixel/` (`script.ts`, `serve.ts`, `install-check.ts`, `install-check.drizzle.ts`, tests), `src/app/p.js/route.ts`, `src/config/constants.ts`.

## What I ran and saw
See the PR body for the exact counts. `next dev` served `/p.js`: 200, 2013 bytes, the cache headers above, no Set-Cookie. NOT RUN: `pnpm build` (forbidden), a real browser (the script is exercised in a Node `vm` with a fake window and document, not in Chrome or Safari; sendBeacon, Safari ITP and cookie behaviour are NOT VERIFIED in a real browser).

## Open issues and risks
- The `bp_verify` token is not validated: there is no column holding it. The verify event only proves an event arrived from a registered Origin (the ingest endpoint refuses others), which is what the install check needs. If the dashboard must bind a token to a session, that needs a column (data model change).
- With `data-require-consent="true"` the verify ping is also held until consent (PRD 10.8.2 step 5 says nothing is sent).
- `data-window-days` defaults to 14 (C-07 default); the snippet generator (`POST /pixel/site`, not built) should emit the offer's real window.
- The script sends `text/plain` JSON so cross-origin beacons need no preflight; the ingest PR accepts it.
- Depends on the ingest PR only at runtime (events are accepted there); this PR is independent in code.

## Decisions needed
None blocking. Confirm the 1 hour cache is acceptable (a script bug fix takes up to an hour to reach installed sites).

## Next steps
Install snippet screen (S-13) and `POST /pixel/site` use `PIXEL_SCRIPT` path `/p.js` and `createInstallCheck` for the "Pixel connected" state.
