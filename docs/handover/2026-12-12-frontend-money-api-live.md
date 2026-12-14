# Frontend money screens on the live contract

Branch: `frontend/money-api-live-2026-12`  
Base: `main`  
Scope: Frontend statement, mark-paid, acknowledgement, dispute and receipt availability behavior.

## Implementation

- The live screen reads the B1 statement shape documented in PR #187, including `versions: []` as “No statement yet” and `revision_reason` for version history.
- Mark-paid uses `/statement/mark-paid`; its review remains the typed-back amount step. The live response supplies the paid amount, statement total, method and date.
- Creator acknowledgement sends an empty body to `/acknowledge`; dispute sends one of the documented reasons and a note.
- The statement view has no local-only acknowledgement action. Error outcomes keep 409 allowed actions, 422 field messages, and 429 Retry-After available to the UI. The identical 404 is presented with generic access wording.
- Receipt link visibility requires completed status and a server-confirmed issued receipt with an allowed resolution. Receipt endpoint availability depends on Backend PR #178, which is not on main; dispute resolution is also not available on main.
- A fresh creator GET response does not include marked amount, method or date, so the UI does not fabricate the mark-paid confirmation sentence after reload. Backend needs to expose party-readable payment confirmation data.

## Evidence and follow-up

- `docs/components.md` documents the live response and states.
- Tests cover actual request paths and bodies, response parsing, error outcomes, and the no-fake-ack regression.
- Axe and keyboard checks are NOT RUN: the pinned Playwright browser install failed with a CDN 403, and no live-route spec is available on this branch.
- Local `pnpm install --frozen-lockfile` was blocked by `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH`. The three requested pnpm scripts then stopped at `ERR_PNPM_IGNORED_BUILDS` for esbuild. Their direct binaries were used for local checks where available; results are reported in the PR.

## Needs another lane

- Backend: merge #178 and provide the receipt read and dispute-resolution routes. The existing receipt page loader remains unverified until #178's endpoint contract lands; the link gate does not validate that page's response mapper.
- Backend: expose party-readable marked amount, method and date to the creator; the current statement GET omits those fields.
