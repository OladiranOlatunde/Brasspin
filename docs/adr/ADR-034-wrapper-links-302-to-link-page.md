# ADR-034: A wrapper link answers 302 to `/try/[code]/link`; the page URL is `/try/[code]/link`

| | |
|---|---|
| **Status** | **Proposed.** Amends ADR-021. Needs founder approval. |
| **Date** | 5 December 2026 |
| **Author** | Backend Engineer (drafted for the Principal Software Architect to review) |
| **Basis** | Founder decision recorded in the round-3 instructions: "The R20 wrapper page lives at /try/[code]/link"; R20 split approved ("for a wrapper-mode link, replace the current 501 with a 302 to /try/[code]/link ... never redirect to the destination and never fall back to direct mode") |
| **Amends** | ADR-021 section 2 ("keeps returning 501 for wrapper links") |
| **Changes PRD text?** | Yes, one line each in PRD 7.4 and S-22. See section 6, for founder change control. This ADR does not edit the PRD. |

## 1. Context

*Existing implementation (PR #44).* `GET /try/{code}` returned `501` for a wrapper link because no page existed. ADR-021 (R20) kept that until the page shipped. *Existing implementation (this change).* The Frontend has built the page (PR #76) and the server can now supply its data.

*Requirement.* PRD 7.4.2 and 7.4.4: the link page has one primary button, which goes through `/try/{code}/go`; the entry link sets no cookie and counts nothing for a wrapper link.

## 2. Decision

*Proposal (founder instruction recorded above).*

1. `GET /try/{code}` for a **wrapper-mode** link answers a bare `302` with `Location: /try/{code}/link`, `Cache-Control: no-store`, no cookie, no body. The `Location` is relative so it stays on whichever host the visitor used (`APP_SHORT_ORIGIN` or `APP_ORIGIN`, PRD 7.4.5).
2. The link page is at `/try/{code}/link`. The server never redirects a wrapper entry to the founder's destination and never treats it as a direct click (ADR-021's invariant, unchanged).
3. Nothing is counted on the 302. The first count is the page's own view telemetry (a Frontend and ingest matter) and the outbound click on `/try/{code}/go`.
4. **Direct mode is unchanged**: a bare `302` to the destination with a click token, the click written after the response, never blocked by logging, p95 target 150 ms (PRD 10.8.1).
5. A revoked or inactive link is still `410` on `/try/{code}` and does not redirect to the page. The page itself can still render a "no longer active" state for someone who holds the page URL (PRD 7.4.8); that state is served by `loadWrapper`.
6. `preview` and `healthcheck` are reserved link codes. They are never looked up as links, and no creator link can take them (`src/server/domain/tracking/link-code.ts`). `/try/healthcheck` answers `200 ok` with no database access and no click; `/try/preview` is a page (Frontend) and is a plain `404` if it reaches the route handler.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep 501 until launch | Wrapper is the default mode (`deals.link_mode` default `wrapper`); every default link would be dead. Already rejected as a launch risk in ADR-021 section 6. |
| Render the page from the `/try/{code}` route (no redirect) | Mixes the redirect handler (bare 302, no cookies, p95 150 ms) with a rendered page and its own caching and OG rules. Two paths, one URL, harder to keep the direct path fast. |
| 301 or 308 | Browsers and previewers cache them; a revoked link must stop working at once. 302 with `no-store`. |

## 4. Consequences

- Wrapper deals work end to end once Frontend merges `/try/[code]/link`; until then the 302 lands on a 404 (the Frontend page is not in this PR). This is a merge-order dependency, not a fallback: the server never sends the visitor to the destination instead.
- `loadWrapper(code)` is the server function for the page: a typed result `wrapper | direct | not_found`. A `direct` result tells the page to send the visitor to `/try/{code}`.
- A shared link now costs two requests for a wrapper (302, then the page), by design.

## 5. Gaps recorded (not decided here)

- EC-36 "destination unreachable" needs the server to fetch the founder's URL. That needs the documented SSRF design (AGENTS.md section 6), so it is **not built**; the page data carries no `destination` field.
- The demo host allowlist (C-36) has no list in the PRD. The server hands over only an https URL without credentials; the host check is the page's (Frontend defaults to YouTube-nocookie and Loom). Validation at publish is not built.
- Avatar and Open Graph image have no storage column or asset pipeline yet, so the data has neither.
- `/try/preview?offer=[id]` (operator and builder preview, PRD 7.4.7) is a Frontend page with sample data; no server function is needed.

## 6. PRD change-control list (for the founder; the PRD is not edited)

| Where | Current text | Proposed one-line change |
|---|---|---|
| PRD 7.4.4 (entry behaviour) | wrapper links render the page at `/try/[code]` | "A wrapper link answers 302 to `/try/[code]/link`, the page; a direct link answers 302 to the destination." |
| S-22 (screen list, link page) | route `/try/[code]` | route `/try/[code]/link` (and `/try/preview` for the sample page) |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending (the 302 and the URL were instructed; the ADR amendment and PRD lines need approval) | |
| Principal Software Architect | Pending review | |
| QA / Security | Pending review | |
