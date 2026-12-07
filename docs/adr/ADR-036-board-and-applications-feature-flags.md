# ADR-036: BOARD_ENABLED and APPLICATIONS_ENABLED feature flags

| | |
|---|---|
| **Status** | **Accepted** by the founder on 6 December 2026, with the rulings in section 7. Original: **Proposed (mechanism).** That the two flags exist, default to OFF, and that nothing is deleted is the founder's decision of 5 December 2026 (item 2). Where they are read, what each hides and how it is tested is an Architect proposal. |
| **Date** | 5 December 2026 |
| **Author** | Principal Software Architect |
| **Founder decision (verbatim)** | "The public board and the application queue are hidden behind feature flags (default OFF). Nothing is deleted. The flags are BOARD_ENABLED and APPLICATIONS_ENABLED." |
| **Changes PRD text?** | Yes, in effect: US-03 (public board), US-04 (apply), F-07 (creator alerts) and the board-facing screens become flag-dependent. The v1.5 draft (`prd-v1.5-change-control-draft.md`) lists invite-first only; the flag lines are in appendix A below. |

Claim tags follow `AGENTS.md` §2. Line numbers refer to `origin/main` at 49f409c.

## 1. Context

*Founder decision.* Invite-first deals are the front door (ADR-034). The board and the application queue stay in the code and are hidden, so they can come back.

*Existing implementation (verified on main).*

- `src/config/env.ts` reads settings per request and never at import, and already treats `AUTH_ENABLED` as the literal string `"true"` or `"false"`. A bad value raises an `EnvError`.
- `src/config/feature-flags.ts` exists and wraps only `AUTH_ENABLED` (`signInAvailability`). FES ER-10 says flags are read through that file, and the UI hides a feature whose flag is off.
- Board surface: pages `src/app/(public)/offers/page.tsx` and `src/app/(public)/offers/[slug]/page.tsx`; API `GET /api/v1/offers` (public list) and `GET /api/v1/offers/{slug}`. `can()` lets **the owner or anyone** read a `live` offer (`src/server/policy/can.ts`, `offer:read`).
- Application surface: page `src/app/(flow)/offers/[slug]/apply/page.tsx`; API `POST /api/v1/offers/{offerRef}/applications`, `POST /api/v1/applications/{id}/accept` and `/decline`.
- Navigation: the creator tab "Browse" points to `/offers` (`src/components/shell/nav-config.ts`). The marketing page has a "Browse offers" button to `/offers` (`src/app/(marketing)/page.tsx` line 54).
- **Not on main** (searched `origin/main`): a sitemap or robots route, alert subscription routes, a service worker, a manifest. They exist only on open PRs: PWA (#96), alert preferences (#105), and public reads wired to the API (#98).

## 2. Decision (proposal)

### 2.1 What a flag is

| | `BOARD_ENABLED` | `APPLICATIONS_ENABLED` |
|---|---|---|
| Source | Environment variable | Environment variable |
| Default | **OFF** (unset means off) | **OFF** |
| Turns on only with | the exact string `true` (after trimming) | the exact string `true` |
| Any other value | OFF, plus one structured warning that names the variable, never the value | same |

- **Fail closed.** A typo cannot switch a feature on. This differs on purpose from `AUTH_ENABLED`, which raises an error on a bad value: an error here would break the whole site for the sake of a hidden feature.
- **Read on the server, per request**, in `src/config/feature-flags.ts` through a function that takes a source object (as `readAuthEnv` does) so tests pass their own values. Never at import time, so builds need no values.
- **Never `NEXT_PUBLIC_`.** Flags are not secrets, but a public variable is baked into the build and read by the browser. Client components receive the value as a prop from a server component.
- **A change takes effect when the process restarts or the host redeploys.** Whether a given host applies an environment change without a redeploy is *unverified*; ADR-033 says what to check for the chosen host.
- The two flags are independent (section 2.5).

### 2.2 How a hidden thing behaves

- **Pages:** call a guard that runs `notFound()` before any data load. The user sees the normal not-found page. No "this feature is off" page.
- **API routes:** return the **same** `404 not_found` envelope as a missing resource (PRD §10.6.1), not `403` or `501`.
- **Order of checks:** the flag is checked **first**, before authentication, the `Origin` check, body parsing and the database. An anonymous caller and a signed-in caller get the same response, and the response says nothing about why.
- **Navigation, buttons and links:** not rendered. Not disabled, no tooltip (FES ER-10).
- **One list:** a typed constant in `src/config/feature-flags.ts` names every flagged path and the flag that governs it. Navigation, the future sitemap and the tests all read this one list, so a surface cannot be hidden in one place and shown in another. Backend's PR #116 implements it as `FLAGGED_PATHS` with `isPathEnabled` and `filterEnabledPaths`; this ADR adopts that name. It lists **paths only**. Nav items and email links are not in it yet; the proposal is to extend it (or add a sibling list) so the email-link test has a source.

### 2.3 What each flag hides

| Surface | `BOARD_ENABLED` off | `APPLICATIONS_ENABLED` off |
|---|---|---|
| Page `/offers` (the board) | 404 | n/a |
| Page `/offers/[slug]` for a visitor or a non-owner | 404 | n/a |
| Page `/offers/[slug]` for the **owner** | unchanged (owner preview in the founder area) | n/a |
| Apply page `/offers/[slug]/apply` | n/a | 404 |
| "Apply" button on any offer view | n/a | not rendered |
| `GET /api/v1/offers` (public list) | 404 | n/a |
| `GET /api/v1/offers/{slug}` for a non-owner | 404 | n/a |
| `GET /api/v1/offers/{id or slug}` for the **owner** | unchanged | n/a |
| `POST /offers/{id}/applications` | n/a | 404 |
| `GET /offers/{id}/applications` (founder queue), `POST /applications/{id}/accept`, `/decline`, `/withdraw` | n/a | 404 |
| Creator tab "Browse" and the marketing "Browse offers" button | not rendered | n/a |
| Founder "Applications" navigation (when built) | n/a | not rendered |
| PWA manifest "Browse" shortcut (PR #96) | omitted | n/a |
| Founder public page `/s/[slug]` live-offers list (S-18, not on main) | list hidden | n/a |
| Sitemap and robots (none on main) | board and offer pages excluded when added | apply pages excluded |
| Offer share images | not served | n/a |
| Creator alerts: subscribe, confirm, preferences screens (PR #105), digest email E-22 | not served, not sent | n/a |
| Emails and share links that point at a public offer page (for example the "your offer is live" email) | the link goes to the private founder page instead | n/a |
| Tick step T1 (auto-close of applications) | n/a | skipped (section 2.6) |

The offer page for an **invited** creator is not the public offer page. It is `/invite/{token}` (ADR-034) and is not governed by either flag.

**The unsubscribe link keeps working with every flag off.** `GET /alerts/unsubscribe` and the confirmation of an unsubscribe are never hidden. This is policy, not legal advice (counsel, O-21).

### 2.4 What must keep working with both flags off

This is the launch configuration. All of the following work end to end:

- Sign-in, founder profile, the offer builder and publish (with an entitlement, ADR-035).
- Invite-first deals: send, resend, revoke, the invite page, accept, confirm, decline (ADR-034).
- Deliverables, drafts, approvals, extensions, post logging.
- Tracking links, the link page `/try/{code}` and its redirect, the pixel and event ingest.
- Metrics, statements, the payment handshake, disputes, receipts and `/r/[id]`, rebook, the Polar webhook, the tick (every step except those in the table).
- Founder and creator dashboards, the PWA install and offline page, `/api/health`.
- The owner reading their own offers by slug or id.

### 2.5 Combinations

| `BOARD_ENABLED` | `APPLICATIONS_ENABLED` | Result |
|---|---|---|
| off | off | **Launch configuration.** Invite-only |
| on | off | Browse-only. Offer pages show no apply button. Visitors read, nobody applies |
| off | on | Supported but unadvertised. A live offer's apply page opens from a direct link; nothing in the product links to it (open decision OQ-76) |
| on | on | PRD v1.4 behaviour |

### 2.6 When a flag is switched off after use

*Nothing is deleted.* Offers keep their status and keep taking invites. Alert subscriptions are kept; no email is sent while the board is off.

For applications switched off while some are `submitted`: a hidden queue cannot be acted on, so the 7-day auto-close (T1, C-05) would close them and record `no_response_7d` against founders who could not respond. **Proposal:** at switch-off, an operator script closes open applications as `auto_closed` (an existing state), emails each creator a plain notice, and records **no** reliability event. Deals already made from accepted applications are unaffected. No applications exist before launch (unverified: no deployed database was inspected). Open decision OQ-75.

### 2.7 Where the code goes (lanes)

| Part | Owner |
|---|---|
| `readFeatureFlags(source)` and `FLAGGED_PATHS` in `src/config/feature-flags.ts` | Written by Backend in PR #116 under the founder's instruction. `docs/LANES.md` lists this file as Frontend's. OQ-77 asks the founder to pick one owner |
| The API guard helper in `src/server/http/` and its use in the route handlers | Backend |
| Page guards, nav filtering, removing the marketing button | Frontend |
| The manifest shortcut and service worker cache list (PR #96) | Frontend |
| `.env.example` lists both flags with value `false` (PR #63 is open) | Backend / ops |
| Route-manifest test, flags-off end-to-end run, email-link test | QA |

The flag reader is a cross-lane contract: Backend imports from a Frontend-owned file. If the founder prefers one owner, move the reader to `src/config/env.ts` (Backend). Flagged for the founder.

### 2.8 Implementation status (5 December 2026)

Backend's open PR #116 (`backend/feature-flags`, CI green when read) implements section 2.1 and the API half of 2.2 and 2.3: `readFeatureFlags`, `isFeatureEnabled`, `featureGate` (404 before session, database and body), the gate on `GET /api/v1/offers`, the owner-only rule on `GET /api/v1/offers/{slug}`, and the gate on apply, accept and decline. Its handover entry lists what is left for Frontend (page guards, nav filtering, the marketing button) and QA/ops (flags `true` for the board and apply journeys, `.env.example`). The T1 skip waits for the tick PR (#108, stacked and not on main). The founder application queue endpoint (`GET /offers/{id}/applications`) does not exist yet, so there is nothing to gate. Not on main: none of this is verified there.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Flags stored in the database with an admin toggle | No flag storage exists (OQ-43); needs a table, an ops screen and a cache; V1 has no operator console for it |
| `NEXT_PUBLIC_` build-time flags | Baked into the bundle; a change needs a rebuild; the browser can disagree with the server |
| Delete the board and application code | The founder said nothing is deleted |
| Edge middleware that rewrites flagged paths | One more place with its own matcher; easy to miss a route; explicit guards plus one tested list are clearer |
| `403` or a "feature off" page | Leaks that the feature exists |

## 4. Rationale

Founder decision; no rationale beyond the quoted words was supplied. Architect's reading: a single typed list, checked first, with a 404 that matches a missing resource, hides a feature without leaving a trail and is simple to test.

## 5. Consequences

- A new board or application route must be added to `FLAGGED_PATHS`. The route-manifest test fails if a route under the flagged areas is missing from it.
- The existing Playwright flows (PR #74, merged) visit `/offers` and the apply page. They must run with both flags `true`, or they fail. QA sets this in the test environment and adds a second, flags-off run of the launch journey.
- Copy for the empty cases (a creator with no board) belongs to Content. FES §12.1 says the creator bar has the same four slots as the founder bar. With "Browse" removed the creator bar has three. **Designer to propose the replacement slot.** Not decided here.
- PRD §10.11 T1 gets a guard (skip while off).

## 6. Risks

| Risk | Control |
|---|---|
| A flagged route is forgotten | One list; manifest test; code review checks the list |
| A cached page survives after the flag goes off | Board pages are not cached by a shared cache while off (404 has no long cache); the service worker must not precache board routes (PR #96 check) |
| An email still links to the public offer page | Email-link test over every template that carries an offer URL |
| Toggling needs a restart | Document it per host (ADR-033); unverified |
| Misread value switches a feature on | Only the exact string `true` turns on |

## 7. Rulings (founder, 6 December 2026)

| ID | Question | Ruling |
|---|---|---|
| OQ-75 | What happens to `submitted` applications when `APPLICATIONS_ENABLED` is switched off? | Closed as `auto_closed` with a notice and no reliability event (section 2.6). Recommendation taken as the documented default; logged in `docs/OPEN_QUESTIONS.md`. |
| OQ-76 | Is "board off, applications on" supported? | Supported but unadvertised; QA tests it once. Same default basis. |
| OQ-77 | Who owns the reader? | **Backend owns `src/config/**`**, including `src/config/feature-flags.ts`. The file stays at its path. Frontend imports it and does not edit it. `docs/LANES.md` is updated to match. This replaces the recommendation to keep it in Frontend's lane. |
| T1 guard | The tick skips application auto-close while `APPLICATIONS_ENABLED` is off | Required in the tick PR (#108 or its successor). |

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Flags and defaults decided 5 Dec 2026. Mechanism accepted with section 7 rulings | 6 Dec 2026 |
| Principal Software Architect | Proposed | 5 Dec 2026 |
| QA / Security | Pending review | |

## Appendix A. PRD lines the flags affect

Line numbers at 49f409c. For the founder's v1.5 change control; not edited here.

| Line(s) | Topic | Change |
|---|---|---|
| 309 | "publish → apply → accept → deliver ..." | Covered in the v1.5 draft |
| 660 onward (US-03) | Creator browses the public board with no account | "Only while `BOARD_ENABLED` is on" |
| 700 onward (US-04) | Creator applies | "Only while `APPLICATIONS_ENABLED` is on" |
| 758 to 819 (US-05) | Founder reviews and accepts applications | Flag-dependent; the invite path is the default |
| 1357 to 1361 | Zero-applicant extension and day-30 scenarios | Board-only |
| 1447 (F-07) | Creator alerts | Board-only |
| 1433 (F-34) | Seeded claim and publish | Unaffected |
| 1806 (E-22) | Creator alerts digest | Board-only |
| 2016, 2017 (S-03, S-04) | Public board; offer page | `BOARD_ENABLED` |
| 2021, 2022, 2023, 2024 (S-08, S-09, S-10, S-11) | Founder dashboard "applicants waiting"; Applicants; Application form; Creator dashboard "Applications" panel | `APPLICATIONS_ENABLED` |
| 2031 (S-18) | Founder public page `/s/[slug]` with live offers and "View offers" | The live-offers list is hidden while the board is off. Not on main |
| 3295 (T1) | Auto-close of applications | Skipped while off |
