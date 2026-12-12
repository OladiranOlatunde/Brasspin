# Open questions: conflicts and gaps found during the architecture baseline

**Status:** Partly resolved. On 3 December 2026 the founder ruled on R1 to R16; on 4 December 2026 on R17 to R31. Each ruling has an ADR in `docs/adr/`. The "Resolution log" below lists which entries a ruling closed, which it closed in part, and what remains. Entries not in the log are still open. The Principal Software Architect recorded each question and made no choice; the rulings are the founder's. Where `AGENTS.md` §2 says two authoritative documents that conflict must be escalated to the founder, "Decision owner" says so.
**Scope:** every conflict or gap found between PRD v1.3 and FES-001 v1.1 (Part 1). Parts 2 and 3 record related conflicts found between those documents and the repository instructions, and gaps inside the PRD that block the data model. They are separate because they came up during the same read and would otherwise be lost. Part 4 records questions raised by the rulings themselves.
**Date:** 2 December 2026. Updated 3 December 2026 for rulings R1 to R16 and 4 December 2026 for rulings R17 to R31.

How to read an entry: **Sources** gives the locations. **Finding** says what conflicts or is missing. **Impact** says what goes wrong if it is left. **Decision owner** says who must decide. **Blocks** names the first work that cannot proceed safely.

Precedence note (PRD D-38, not applied to any item): FES-001 governs visuals, components and UI copy; the PRD governs behaviour, money, states, data and scope. Many findings below fall across that line, which is why they are escalated and not settled.

## Resolution log (founder rulings, 3 December 2026)

"Resolved" means the ruling answers the entry as written. "Partly" says what remains open. Rulings marked **PRD** change PRD text and need founder change control (PRD §1.5) before the PRD says so.

| Entry | Ruling | ADR | Result |
|---|---|---|---|
| OQ-01, OQ-02, OQ-03, OQ-04 | R1 | [ADR-002](../adr/ADR-002-source-layout.md) | Resolved. Residual drift on main is OQ-50 |
| OQ-05 | R2 | [ADR-003](../adr/ADR-003-mutations-via-rest.md) | Resolved. Webhook, cron and ingest paths: see OQ-09 |
| OQ-11 | R3 (**PRD**) | [ADR-004](../adr/ADR-004-offer-title-and-draft-columns.md) | Partly. Title resolved. Builder "Pitch" versus `startups.pitch` open |
| OQ-15 | R3 (**PRD**) | ADR-004 | Partly. NOT NULL resolved. Concurrent-edit detection and draft-revision binding open (no revision column) |
| OQ-19 | R4 | [ADR-005](../adr/ADR-005-no-product-url-fetch.md) | Resolved. Tick T19 is OQ-53 |
| OQ-20 | R5 | [ADR-006](../adr/ADR-006-settlement-lint-exemption.md) | Resolved |
| OQ-26 | R6 (**PRD**) | [ADR-007](../adr/ADR-007-remove-performance-only-pay-mode.md) | Resolved |
| OQ-27 | R7 | [ADR-008](../adr/ADR-008-adr-and-open-question-locations.md) | Resolved. `AGENTS.md` amendment is the founder's |
| OQ-30 | R1 | ADR-002 | Resolved. CODEOWNERS fixed in the same PR |
| OQ-31 | R2 | ADR-003 | Partly. Only the `flows/*` server-action bullet. The rest is open |
| OQ-32 | R8 | [ADR-009](../adr/ADR-009-docs-stubs-chore-pr.md) | Partly. Three stubs await the chore PR (see OQ-55). `docs/components.md` not covered |
| OQ-36 | R9 | [ADR-010](../adr/ADR-010-deal-default-status-and-dispute-exits.md) | Resolved |
| OQ-37 | R9 | ADR-010 | Partly. Only the `disputed` exits, and those await confirmation (OQ-54). Everything else in OQ-37 is open |
| OQ-39 | R14 (**PRD**) | [ADR-015](../adr/ADR-015-statement-versions-sequential.md) | Partly. The "once" limits are resolved. State during an unacknowledged revision, carry-over of "paid", the receipt pointer and revision after `paid_marked`/`completed`/`disputed` are open |
| OQ-43 | R15 | [ADR-016](../adr/ADR-016-rate-limits-append-only-role-idempotency.md) | Partly. Sign-in counter resolved. Other limiters, the `Idempotency-Key` store and every other bullet are open |
| GAP-07 (QA, not an OQ entry) | R10 (**PRD**) | [ADR-011](../adr/ADR-011-bonus-tier-monotonicity.md) | Resolved |
| PRD O-15 (not an OQ entry) | R12 | [ADR-013](../adr/ADR-013-founding-partner-badge-only.md) | Resolved: badge only |
| Landing microcopy conflict (not an OQ entry) | R11 | [ADR-012](../adr/ADR-012-banned-word-negated-forms.md) | Resolved. O-18 wording is OQ-57 |
| PRD §7.9 / R25 (not an OQ entry) | R13 | [ADR-014](../adr/ADR-014-soft-launch-outreach-limit.md) | Confirmed. Cap value is OQ-58 |
| Runbook open items (refunds, suspension) | R16 | [ADR-017](../adr/ADR-017-draft-policy-defaults.md) | Draft only, pending counsel (O-21). Refund interaction is OQ-52 |
| PRD §10.6.3 versus US-05, F-47 (not an OQ entry) | R17 (**PRD**) | [ADR-018](../adr/ADR-018-tracking-links-at-creator-confirmation.md) | Resolved. Links are created at creator confirmation |
| `terms_hash` algorithm (not an OQ entry) | R18 | [ADR-019](../adr/ADR-019-terms-hash-sha256-canonical-json.md) | Resolved. Versioning of the canonical form is OQ-62 |
| Metric validation (Backend GAP-11, not an OQ entry) | R19 | [ADR-020](../adr/ADR-020-settlement-rejects-invalid-metrics.md) | Resolved for negative, fractional and NaN. Other non-integers are OQ-63 |
| Wrapper links (Backend, PR #44; EC-36) | R20 | [ADR-021](../adr/ADR-021-wrapper-links-fail-closed.md) | Resolved. Wrapper page is a launch blocker |
| OQ-17 (part) | R21 | [ADR-022](../adr/ADR-022-prd-governs-apply-form.md) | Partly. Apply-form fields and the 18+ checkbox follow the PRD. Other creator-profile fields in OQ-17 are open |
| Terms confirmation (Frontend, not an OQ entry) | R22 (**PRD**) | [ADR-023](../adr/ADR-023-creator-confirms-terms-within-72h.md) | Resolved. Creator-only, 72 h |
| Apply label (Frontend, not an OQ entry) | R23 | [ADR-024](../adr/ADR-024-apply-label-strongest.md) | Resolved |
| Sign-in `returnTo` (Frontend, not an OQ entry) | R24 | [ADR-025](../adr/ADR-025-signin-returnto-allowlist-and-hmac.md) | Resolved in principle. Payload, expiry and failure behaviour are OQ-61 |
| OQ-05 (CSRF clause), QA F-07 | R25 (**PRD**) | [ADR-026](../adr/ADR-026-csrf-samesite-origin-sec-fetch-site.md) | Resolved for browser requests. Missing headers and signed endpoints are OQ-60 |
| OQ-54 | R26 | [ADR-027](../adr/ADR-027-disputed-exits-confirmed.md) | Resolved for destinations and actors. Windows and the dispute count remain |
| OQ-53 | R27 | [ADR-028](../adr/ADR-028-switch-off-reachability-check-t19.md) | Resolved. PRD T19 and EC-36 need editing |
| OQ-55 | R28 | [ADR-029](../adr/ADR-029-open-questions-pointer-stub.md) | Resolved |
| OQ-39 (part) | R29 | [ADR-030](../adr/ADR-030-no-revision-after-acknowledgement.md) | Partly. Founder revision after acknowledgement is closed. The integrity-correction path is OQ-59 |
| ADR-011 consequence | R30 | [ADR-031](../adr/ADR-031-validate-terms-before-publish.md) | Resolved. Release-gate item |
| PRD change control | R31 | [ADR-032](../adr/ADR-032-prd-change-control-approved.md) | Approved for ten rulings. PRD edits are a separate PR |

## Index

| ID | Title | Part | Blocks |
|---|---|---|---|
| OQ-01 | Source root: `src/` versus root-level folders | 1 | D1 scaffold |
| OQ-02 | Layering: `lib/domain` + `lib/services` versus `server/` + `lib/` | 1 | D1 scaffold, all backend work |
| OQ-03 | Location of the config constants file | 1 | D1 scaffold |
| OQ-04 | Placement of `db/`, `emails/`, `tests/`, `drizzle/` and `cn()` | 1 | D1 scaffold, first migration |
| OQ-05 | Mutation channel: REST `/api/v1` versus server actions | 1 | Every write path |
| OQ-06 | Upload endpoint, kinds and limits | 1 | Evidence and logo upload |
| OQ-07 | `/try/[code]` runtime, route shape and split ownership | 1 | US-07 |
| OQ-08 | ISR caching versus private and voided receipts | 1 | `/r/[id]` |
| OQ-09 | Route inventory differs between PRD and FES tree | 1 | Route scaffold |
| OQ-10 | Field length and range rules differ | 1 | Offer builder, schema checks |
| OQ-11 | Offer title and pitch: builder fields do not match the schema | 1 | Offer builder |
| OQ-12 | Default payment timing: 7 days versus 14 days | 1 | Offer builder |
| OQ-13 | Usage rights: FES options versus PRD JSON shape | 1 | Offer builder |
| OQ-14 | Deliverable rows: FES fields have no column | 1 | Offer builder, deals |
| OQ-15 | Draft persistence and concurrent edits versus NOT NULL offer columns | 1 | Offer builder |
| OQ-16 | Platform lists differ across FES, `applications` and `social_accounts` | 1 | Onboarding, apply |
| OQ-17 | Creator quick profile does not collect required creator columns | 1 | Creator onboarding |
| OQ-18 | F-49 pay preference and the `creator_profiles` table | 1 | Creator onboarding |
| OQ-19 | Product URL fetch needs an SSRF design that does not exist | 1 | Founder onboarding |
| OQ-20 | FES money lint rule versus the settlement module | 1 | CI lint, settlement |
| OQ-21 | Payout simulator: client import versus `POST /api/v1/simulate` | 1 | Offer builder |
| OQ-22 | Zero-applicant extension: "no complete application" versus "0 applications" | 1 | T13 |
| OQ-23 | Founding slots: hard-coded 30, public counter, race and constraint | 1 | Paywall, publish |
| OQ-24 | Checkout return route, polling endpoint and "return signature" | 1 | Paywall |
| OQ-25 | FES tooling and docs files absent from the agent docs skeleton | 1 | CI, docs |
| OQ-26 | "Performance only" pay mode versus C-16 and the rev-share non-goal | 1 | Offer builder, `validateTerms` |
| OQ-27 | Where ADRs and the open-questions file live | 2 | Docs |
| OQ-28 | Status of the stack decision (D-01 versus D-32) | 2 | ADR-001 |
| OQ-29 | Old `BD` / `bd` identifiers versus the `bp_` prefix rule | 2 | `p.js`, event API |
| OQ-30 | Settlement and money paths in `CODEOWNERS` versus PRD | 2 | CODEOWNERS, scaffold |
| OQ-31 | Folders with no owner, or two owners | 2 | Role boundaries |
| OQ-32 | Role prompts require docs that do not exist | 2 | Every agent start |
| OQ-33 | Dependency rules: "latest stable" versus pinned lockfile | 2 | D1 scaffold |
| OQ-34 | Ingest `ref` field and link-code format | 3 | Tracking |
| OQ-35 | PRD schema editorial defects | 3 | First migration |
| OQ-36 | `deals.status` default versus the confirmation step | 3 | Accept flow |
| OQ-37 | Deal and deliverable transitions and tick steps the PRD does not specify | 3 | State machines |
| OQ-38 | Offer states: missing exits and slot reopening | 3 | State machines |
| OQ-39 | Statement revision and supersession | 3 | US-11 |
| OQ-40 | Money columns without CHECK constraints; currency casing | 3 | First migration |
| OQ-41 | `integrity_flags` cannot reference `bigserial` entities | 3 | Integrity engine |
| OQ-42 | Delete behaviour and account deletion versus retention | 3 | First migration |
| OQ-43 | Storage the PRD needs but does not define | 3 | Backend slices |
| OQ-44 | Status columns with values but no transitions | 3 | State machines |
| OQ-45 | Overlapping columns on `offers` and `deals` | 3 | First migration |
| OQ-46 | Free rebooks: `offer_id`, slots and invitation | 3 | US-14 |
| OQ-47 | `settle_after` has two definitions | 3 | T8 |
| OQ-48 | Auth.js adapter shape versus the PRD `users` table | 3 | Auth |
| OQ-49 | Per-table RLS policy set is not specified | 3 | Auth, tenant isolation |
| OQ-50 | Layout drift on main after R1 | 4 | Scaffold clean-up |
| OQ-51 | Draft offer slug when the title is empty | 4 | Offer create |
| OQ-52 | Billing-error refund versus "refund pauses the offer" | 4 | Refund handling |
| OQ-53 | Tick T19 reachability check under R4 | 4 | T19, EC-36 |
| OQ-54 | `disputed` exits: destinations, actors, windows | 4 | State machine |
| OQ-55 | `OPEN_QUESTIONS.md` stub versus the single list | 4 | Chore PR |
| OQ-56 | Idempotency-Key scope and same-key behaviour | 4 | `/api/v1` handlers |
| OQ-57 | Banned-word rule and the Polar request wording (O-18) | 4 | Polar request |
| OQ-58 | Seeded-list cap: "about 15" versus 15 | 4 | F-34 script |
| OQ-59 | "Platform integrity correction" after acknowledgement | 4 | Statement revise |
| OQ-60 | Origin / Sec-Fetch-Site: missing headers and signed endpoints | 4 | `/api/v1` mutation check |
| OQ-61 | Signed `returnTo`: payload, expiry, failure behaviour | 4 | Sign-in |
| OQ-62 | Canonical JSON: version tag for stored hashes | 4 | Accept, receipts |
| OQ-63 | Settlement metrics: Infinity and out-of-range values | 4 | Settlement engine |

---

# Part 1. PRD v1.3 versus FES-001 v1.1

### OQ-01. Source root: `src/` versus root-level folders

- **Resolved (R1, [ADR-002](../adr/ADR-002-source-layout.md)).** The source root is `src/`, as in FES-001 §5. Residual drift on main is OQ-50.

- **Sources:** PRD §10.2 "Repo layout" (`/app`, `/lib/...`, `/db`, `/emails`, `/tests`, `/docs`). FES-001 §5 (`src/app`, `src/lib`, `src/server`, ...). `AGENTS.md` §3 "Layout" uses root-style paths. `AGENTS.md` §1 and §8 use `src/config/brand.ts` and `src/styles/tokens.css`.
- **Finding:** Two roots are specified. `AGENTS.md` uses both. Another agent's uncommitted scaffold in the main checkout uses `src/` (unverified, not on `main`).
- **Impact:** Every import alias, `tsconfig` path, Drizzle config, ESLint boundary rule, CODEOWNERS path and ownership rule depends on this.
- **Decision owner:** Founder (two authoritative documents).
- **Blocks:** D1 scaffold.

### OQ-02. Layering: `lib/domain` + `lib/services` versus `server/` + `lib/`

- **Resolved (R1, ADR-002).** Pure domain code is under `src/server/domain/`; I/O adapters are under `src/server/<area>/`; there is no `lib/services/`. Still open and tied to OQ-21: FES ER-04 (`server-only`) versus a client import of the settlement engine.

- **Sources:** PRD §10.1 and §10.2: `/lib/domain` (pure, no I/O) and `/lib/services` (I/O). FES-001 §5: `src/server/` ("db, actions, queries, settlement import, auth") and `src/lib/` ("pure utilities: cn, money, dates, urls, a11y, analytics"). FES ER-03 dependency direction is `app -> flows -> kit -> ui -> lib`, with no `domain` layer.
- **Finding:** The FES tree has no home for pure domain modules (settlement, states, integrity, validation) and no `services` layer. `lib/` in the FES means UI utilities. The PRD uses `lib/` for the domain. "Settlement import" under `server/` implies settlement lives elsewhere.
- **Impact:** Where the single settlement implementation sits, and whether the ER-03 import rule allows `kit` and `flows` to reach it (the simulator needs it, see OQ-21).
- **Decision owner:** Founder.
- **Blocks:** D1 scaffold; all Backend work.

### OQ-03. Location of the config constants file

- **Resolved (R1, ADR-002).** `src/config/constants.ts`.

- **Sources:** PRD §10.2, §10.3 and `AGENTS.md` §3, §4.6: `/lib/config.ts`. FES-001 §5 and ER-09: `src/config/constants.ts`. Role prompt (Architect step 2): `/lib/config.ts`.
- **Finding:** Two names for the one file that holds every C-xx constant. FES also adds `config/feature-flags.ts` (see OQ-43).
- **Impact:** Duplicate constant files would let two values drift.
- **Decision owner:** Founder.
- **Blocks:** D1 scaffold.

### OQ-04. Placement of `db/`, `emails/`, `tests/`, `drizzle/` and `cn()`

- **Resolved (R1, ADR-002).** Migrations in `drizzle/`; tests colocated plus `tests/` and `e2e/`; emails in `src/emails/` (Architect proposal); `cn()` at `src/lib/cn.ts`. `src/db/` placement is OQ-50.

- **Sources:** PRD §10.2: `/db/schema.ts`, `/db/migrations`, `/emails`, `/tests/{unit,property,integration,e2e}`. FES-001 §5: none of these; `e2e/` at the repository root and `server/` for `db`. `.github/CODEOWNERS`: `/drizzle/`. FES §4.1 names `src/lib/cn.ts`; the shadcn default is `lib/utils.ts` (seen in the unverified scaffold).
- **Finding:** Migrations are at `/db/migrations` (PRD) and `/drizzle/` (CODEOWNERS). Email templates have no FES home (`content/emails.ts` holds copy only). Test locations differ.
- **Impact:** The first migration and the CODEOWNERS review gate must point to the same folder, or founder review of migrations is silently skipped.
- **Decision owner:** Founder.
- **Blocks:** D1 scaffold; first migration.

### OQ-05. Mutation channel: REST `/api/v1` versus server actions

- **Resolved (R2, [ADR-003](../adr/ADR-003-mutations-via-rest.md)).** Every mutation is a REST endpoint under `/api/v1`. No server actions for mutations.

- **Sources:** PRD §10.6: every mutation is a REST endpoint under `/api/v1`, with `Idempotency-Key` (24 h replay), a same-origin check plus the Auth.js CSRF token, and error codes. FES ER-14 and §10.1: mutations are server actions validated by the same Zod schema, returning `Result<T>`. FES ER-07: every `flows/*` module exposes a server action. `AGENTS.md` §12 lists budgets for both "API p95" and "server actions p95". Role prompts: Backend owns `/app/api/*`; Frontend does not change APIs.
- **Finding:** The documents do not say whether server actions are the browser-facing mutation path with REST kept only for webhooks, cron and ingest, or whether both exist. PRD idempotency, CSRF, `409 state_conflict` with `details.allowed`, and cursor pagination are defined only for REST.
- **Impact:** Where `can()` is called, where idempotency keys are enforced, what E2E and authorization tests target, and which role owns each write path.
- **Decision owner:** Founder.
- **Blocks:** Every write path.

### OQ-06. Upload endpoint, kinds and limits

- **Sources:** PRD §10.6.2 `POST /deliverables/{id}/evidence/presign`; C-19 (5 files, 5 MB, png/jpeg/webp, EXIF stripped); `evidence_uploads` (deliverable-scoped, `bytes <= 5242880`). FES-001 §10.4: `POST /api/upload/sign {kind,size,mime}` with kinds `logo`, `avatar`, `evidence`, `payment-proof`; PDF allowed for payment proof; client accepts 10 MB raw; evidence at most 1.5 MB; product images and avatars.
- **Finding:** Different endpoint shape. FES has four upload kinds. The PRD schema has storage for one (`evidence_uploads`) plus `startups.logo_key`. There is no column or table for avatar, product image or payment proof. PDF is outside the C-19 type list. The PRD has no payment-proof feature: `mark-paid` takes method, reference and amount only.
- **Impact:** Possible new tables, columns and a changed upload policy. `AGENTS.md` §19 forbids inventing tables.
- **Decision owner:** Founder.
- **Blocks:** Evidence upload; logo upload.

### OQ-07. `/try/[code]` runtime, route shape and split ownership

- **Sources:** FES-001 §5 and §5.2.1: edge runtime, own layout, under 15 KB JS. PRD §10.1: "Next.js app (App Router, Node runtime)"; §10.8.1: DB lookup, `after()` to insert the click, `302` in direct mode. Role prompts: Backend owns the redirect and telemetry; Frontend owns the page UI. FES §13.3: service worker uses `NetworkOnly` for `/try/*`.
- **Finding:** (a) Runtime conflict. DB access and `after()` behaviour from the edge with the chosen Postgres driver are unspecified. (b) One URL serves both the wrapper page and the direct redirect (`link_mode`, per offer and per deal). A route handler and a page cannot share a segment, and the document set does not say how this is structured. (c) One folder with two owners.
- **Impact:** The p95 ≤ 150 ms redirect budget and the "never blocked by logging" rule depend on this.
- **Decision owner:** Founder (runtime); Architect and Backend (structure, after the runtime is decided).
- **Blocks:** US-07.

### OQ-08. ISR caching versus private and voided receipts

- **Sources:** FES-001 §5.2.1: `/offers/[slug]`, `/c/[handle]`, `/s/[slug]`, `/r/[id]` are ISR with tag revalidation. PRD US-12 and `receipts`: a receipt is private until the creator publishes (`is_public`), `show_spend` and `allow_search_engines` toggle independently, and a voided receipt shows "withdrawn". PRD §10.10: private receipts are readable only by the two parties.
- **Finding:** A cached, shared render cannot also serve a private receipt to its two parties only. How private, public, spend-hidden and voided states combine with ISR is not specified. The same question applies to paused or closed offers on `/offers/[slug]`.
- **Impact:** Risk of leaking private deal data or amounts through a shared cache (`AGENTS.md` §6, privacy).
- **Decision owner:** Founder; QA/Security must review the answer.
- **Blocks:** `/r/[id]`.

### OQ-09. Route inventory differs between PRD and the FES tree

- **Still open, with a new question from R2 (ADR-003).** "Every mutation under `/api/v1`" read literally includes `POST /api/webhooks/polar`, `POST /api/cron/tick` and `POST /api/track/event`, which the PRD places outside `/api/v1`. ADR-003 does not move them. Founder: move them under `/api/v1`, or keep the PRD paths?

- **Sources:** PRD §10.6.2, §10.10, §9.4 (S-33 `/tools/creator-roi-calculator`), §10.8.2 (`p.js`). FES-001 §5, §16.5.
- **Finding:** Routes named by one document and absent from the other, or named differently:

  | Route | Named by | Missing from |
  |---|---|---|
  | `/ops` operator console (separate credential, IP allowlist) | PRD §10.10 | FES tree |
  | Sign-in screen S-02 | FES §14.3 | PRD route list; FES tree |
  | `/checkout/return?session=...` | FES §16.5 | PRD; FES tree |
  | `/roi` | FES tree | PRD uses `/tools/creator-roi-calculator` (S-33) |
  | `/p.js`, `/api/track/event`, `/api/health`, `/api/webhooks/polar`, `/api/cron/tick` | PRD | FES `api/` lists only "cron tick, webhooks, upload sign" |
  | `/api/upload/sign` | FES | PRD |
  | `/api/v1/*` | PRD §10.6.1 | FES tree |

  The PRD itself mixes `/api/v1/...` with unversioned `/api/track/event`, `/api/cron/tick`, `/api/webhooks/polar`, `/api/health`.
- **Impact:** Route scaffolding, CSP and rate-limit rules, CODEOWNERS and tests.
- **Decision owner:** Founder.
- **Blocks:** Route scaffold.

### OQ-10. Field length and range rules differ

- **Sources:** PRD §10.4.2 versus FES-001 §10.1, §14.4 F-2, §15.3.
- **Finding:**

  | Field | PRD | FES |
  |---|---|---|
  | `startups.name` | 2 to 80 | 2 to 60 |
  | `startups.pitch` | at most 120 | "10 to 140 characters" (builder "Pitch") |
  | `offers.title` | 5 to 100 | 8 to 80 (example schema in §10.1) |
  | `offers.audience_problem` | at most 600 | 20 to 400 |

  `AGENTS.md` §8 says one Zod schema per form is shared with the server action (FES §4.2), and the database also enforces CHECKs. A value valid in one layer is rejected in the other.
- **Impact:** Users can enter data the database rejects, or the stricter FES range is used and the database range is never exercised.
- **Decision owner:** Founder (a value change touches the data model: PRD §1.5).
- **Blocks:** Offer builder; first migration.

### OQ-11. Offer title and pitch: builder fields do not match the schema

- **Partly resolved (R3, [ADR-004](../adr/ADR-004-offer-title-and-draft-columns.md); PRD change control pending).** The offer gets a required title at publish, prefilled from the product name. Still open: the builder's required "Pitch" versus the optional `startups.pitch`.

- **Sources:** PRD `offers.title` NOT NULL; `startups.pitch` nullable (on the startup, not the offer); PRD §10.6.3 sample body has `title`. FES-001 §15.3 Section 1 collects "Product URL" and "Pitch" (required) and has no title field. FES §14.4 F-2 collects product URL and startup name.
- **Finding:** The builder never asks for an offer title, which the schema requires. The builder's "Pitch" is required, but the PRD stores it on `startups` as optional and has no `offers.pitch`. The FES says the `OfferPage` shows the title (offer-drop card uses "offer title"). Whether the title is generated, asked elsewhere or derived is not stated.
- **Impact:** Offer cannot be created from the builder as specified, or a new field is needed.
- **Decision owner:** Founder.
- **Blocks:** Offer builder.

### OQ-12. Default payment timing: 7 days versus 14 days

- **Sources:** PRD `offers.payment_due_days` default 14, allowed 7, 14, 30 (v1.2); C-12 and C-13 (reminder at 7 days, overdue at 14). FES-001 §15.3 Section 4: "Paid within 7 days of the statement." shown as the PRD default.
- **Finding:** FES describes 7 days as the PRD default. The PRD default is 14.
- **Impact:** Creators are told a different due date from the one stored.
- **Decision owner:** Founder.
- **Blocks:** Offer builder; statement copy.

### OQ-13. Usage rights: FES options versus PRD JSON shape

- **Sources:** PRD `offers.usage_rights` `{organic_repost, paid_ads_days, spark_code, cross_post, collab_post}` and `rights_detail`. FES-001 §15.3 Section 5: radio `none` / `repost` / `ads`, with detail in Advanced.
- **Finding:** No mapping is given between the three FES values and the five PRD keys. `cross_post` and `collab_post` have no FES control. `ads` implies `paid_ads_days` and `spark_code` values the FES does not collect.
- **Impact:** Terms frozen at acceptance (`terms_snapshot`) must be unambiguous.
- **Decision owner:** Founder.
- **Blocks:** Offer builder; terms.

### OQ-14. Deliverable rows: FES fields have no column

- **Sources:** FES-001 §15.3 Section 3: each row has "format (from `/formats`), quantity, due date"; soft cap 5 in the UI, hard cap C-18 (30). PRD `deliverables` has `seq`, `title`, `due_at`; §10.6.3 `deliverable_schedule: [{ seq, due_at }]`; `terms.deliverablesTotal`.
- **Finding:** Per-row format and quantity are not stored. A row with quantity above 1 has no defined expansion into `deliverables` rows. `deliverables.title` has no source in the builder.
- **Impact:** Deal creation, per-deliverable settlement and tracking-link creation (one per deliverable).
- **Decision owner:** Founder.
- **Blocks:** Offer builder; accept flow.

### OQ-15. Draft persistence and concurrent edits versus NOT NULL offer columns

- **Partly resolved (R3, ADR-004; PRD change control pending).** Eleven offer columns are nullable while the status is `draft`, with a CHECK that requires them once it is not. Still open: concurrent-edit detection and checkout "bound to the draft revision" need `updated_at` or a revision column, and the PRD has neither.

- **Sources:** FES-001 §10.3, §15.6, §16.6: server draft saved on every section completion; stale-device banner on concurrent edit; checkout "bound to the draft revision". PRD `offers`: `title`, `product_url`, `objective`, `deliverable_type`, `audience_problem`, `must_show`, `no_go`, `platforms`, `usage_rights`, `terms`, `slots_total` are NOT NULL without defaults; no `updated_at`, no revision or version column; `POST /offers` creates a draft with a full body.
- **Finding:** A half-complete builder cannot be stored as an `offers` row. Concurrent-edit detection and draft-revision binding need a column the PRD lacks. Where a partial draft lives is not specified.
- **Impact:** Drafts are lost, or the schema changes. `AGENTS.md` §19 forbids inventing columns.
- **Decision owner:** Founder.
- **Blocks:** Offer builder; paywall.

### OQ-16. Platform lists differ across FES, `applications` and `social_accounts`

- **Sources:** FES-001 §14.5 C-2: YouTube, TikTok, Instagram, X, LinkedIn, Newsletter, Other. PRD `social_accounts.platform` CHECK: youtube, tiktok, instagram, x. `deliverable_posts.platform` CHECK: youtube, tiktok, instagram, x, other. `applications.platform`: unconstrained text. `offers.platforms`: unconstrained text array. PRD F-41: newsletter is a channel.
- **Finding:** LinkedIn and Newsletter cannot be stored in `social_accounts`. Three platform vocabularies exist.
- **Impact:** Creator profile save fails for two of seven options.
- **Decision owner:** Founder.
- **Blocks:** Creator onboarding; apply.

### OQ-17. Creator quick profile does not collect required creator columns

- **Sources:** FES-001 §14.5 C-2: main platform and handle, content formats (maximum 3); optional pay preference. PRD `creators`: `handle` (slug, 3 to 30 characters, NOT NULL, UNIQUE), `display_name` NOT NULL; `users.adult_attested_at`; `creators.formats` (no limit).
- **Finding:** The quick profile asks for a social handle but not the Brasspin `creators.handle` slug or `display_name`. No FES screen collects `adult_attested_at`. The FES limit of 3 formats is not in the schema.
- **Impact:** A creator row cannot be created from the specified flow.
- **Decision owner:** Founder.
- **Blocks:** Creator onboarding.

### OQ-18. F-49 pay preference and the `creator_profiles` table

- **Sources:** PRD §10.4.6: if F-49 is approved, `alter table creator_profiles add column pay_preference ...`. No table named `creator_profiles` exists; the table is `creators`. PRD §7.3.1, Appendix J row 7: F-49 is not approved. FES-001 §14.5 C-2: "hide this field until approved".
- **Finding:** The conditional migration names a non-existent table. The FES field is gated on an approval not yet given.
- **Impact:** Low now. The migration would fail if copied as written.
- **Decision owner:** Founder (approval of F-49).
- **Blocks:** Nothing until F-49 is approved.

### OQ-19. Product URL fetch needs an SSRF design that does not exist

- **Resolved (R4, [ADR-005](../adr/ADR-005-no-product-url-fetch.md)).** No product URL fetch at launch; format-only check. Tick T19 is OQ-53.

- **Sources:** FES-001 §14.4 F-2 and §15.5: the server fetches the product URL's title, favicon and OG image, checks it "responds", and the publish check "Product reachable" blocks publish. `AGENTS.md` §6: no server-side fetch of a user-supplied URL without a documented SSRF design (allowlist, timeout, no private ranges, no redirects to private ranges). PRD §10.8: no such design. PRD §10.11 T19 checks destination reachability ("warn only").
- **Finding:** A required FES behaviour is forbidden by the repository rules until a design exists. FES mentions "SSRF protection" without defining it. The FES reachability check blocks publish; PRD T19 only warns.
- **Impact:** Security. This is the one user-URL fetch path in the product.
- **Decision owner:** Founder; QA/Security reviews the design.
- **Blocks:** Founder onboarding; publish gate.

### OQ-20. FES money lint rule versus the settlement module

- **Resolved (R5, [ADR-006](../adr/ADR-006-settlement-lint-exemption.md)).** `src/server/domain/settlement/` is exempt from the cents-arithmetic rule only. QA tests that the folder is integer-only.

- **Sources:** FES-001 §9.5 "Float money": ESLint forbids `parseFloat`, `toFixed` and **arithmetic on identifiers matching `/(cents|amount|price|pay)/i` outside `lib/money.ts`**. `AGENTS.md` §17: CI checks "float money outside `lib/money.ts`". PRD Appendix E settlement reference code does integer arithmetic on `baseCents` and similar identifiers (`Math.floor((terms.baseCents * k) / terms.deliverablesTotal)`) in `/lib/domain/settlement`.
- **Finding:** The FES rule as written would flag the settlement engine. The AGENTS wording targets floats only.
- **Impact:** CI fails on correct code, or the rule is loosened without review. `AGENTS.md` §11 forbids loosening a check to get green.
- **Decision owner:** Founder.
- **Blocks:** CI lint config; settlement port.

### OQ-21. Payout simulator: client import versus `POST /api/v1/simulate`

- **Sources:** FES-001 §15.3: the founder-side `PayoutSimulator` "calls the same pure settlement function as the backend". PRD §10.6.5: `POST /api/v1/simulate` (no auth, pure, no storage, rate-limited). `AGENTS.md` §4.3: one implementation, used by the simulator, the statement and the backend. FES ER-03: `kit` may not import `server`. FES §20.1 JS budgets.
- **Finding:** Two mechanisms are possible: bundling the pure engine into the client, or calling a server endpoint. The documents name both. The first affects bundle size and the layering rule; the second adds latency to a slider.
- **Impact:** Bundle budget, layering, and a public unauthenticated endpoint that needs rate limiting.
- **Decision owner:** Founder.
- **Blocks:** Offer builder (Pay card).

### OQ-22. Zero-applicant extension: "no complete application" versus "0 applications"

- **Sources:** PRD §10.5.1: extend when `listing_ends_at <= now`, **0 applications**, `extension_used = false`. FES-001 §16.6: "Day 30, **no complete application**: automatic extension".
- **Finding:** "Complete application" implies a draft or partial application state that `applications` does not have (its states start at `submitted`). Withdrawn, declined and auto-closed applications are also not addressed by either text.
- **Impact:** A founder with only withdrawn or declined applications is treated inconsistently.
- **Decision owner:** Founder.
- **Blocks:** Tick T13.

### OQ-23. Founding slots: hard-coded 30, public counter, race and constraint

- **Sources:** PRD C-01 `FOUNDING_COHORT_SIZE = 30`; `startups.founding_partner_number int unique` (comment "1..30", no CHECK). FES-001 §14.2 `land.founding` and §16.4 `pw.founding.counter`: "{n} of 30"; §16.6 and §23: `founding_slot_lost_race`. `AGENTS.md` §4.6: no literals where a C-xx exists.
- **Finding:** (a) The FES copy has "30" written in the string, not injected from C-01. (b) No endpoint or contract returns the remaining founding count to the public landing page and the paywall. (c) How the claim is made atomic, and what enforces the 1..30 range, is not specified. (d) PRD says the first listing is free for the first 30 founders; which table records a founder having used their free listing (`is_founding_listing` on `offers` versus `founding_partner_number` on `startups`) is not stated.
- **Impact:** Two founders can take the last slot; the counter can lie; copy can drift from config.
- **Decision owner:** Founder; Backend designs the mechanism.
- **Blocks:** Paywall; publish.

### OQ-24. Checkout return route, polling endpoint and "return signature"

- **Sources:** FES-001 §16.5: return to `/checkout/return?session=...`; TanStack Query polls until the webhook marks the listing paid (90 s timeout); copy depends on "the return signature prove[s] payment"; "second click reopens the same session"; checkout "bound to the draft revision". PRD §10.6: only `POST /offers/{id}/publish` (returns `checkout_url`) and the Polar webhook.
- **Finding:** No route, status endpoint or return-signature mechanism is defined in the PRD. Idempotent checkout reuse is described in the FES; the PRD only has unique `polar_checkout_id`. Draft revision is not stored (OQ-15).
- **Impact:** The paywall cannot be built to the FES without new API surface.
- **Decision owner:** Founder.
- **Blocks:** Paywall.

### OQ-25. FES tooling and docs files absent from the agent docs skeleton

- **Sources:** FES-001 §4.3, §9.4, §9.5: `docs/approved-deps.json` (read by the dependency allowlist script), `docs/exceptions.md` (expiring exceptions, expired ones fail CI), Storybook "or Ladle", Stylelint on `tokens.css`, `depcheck`, `size-limit`, Renovate or Dependabot weekly, a generated component registry. Role prompts (Architect step 3): docs skeleton lists `STATUS.md`, `OPEN_QUESTIONS.md`, `HANDOVER.md`, `adr/`, `components.md`, `runbooks/`. `AGENTS.md` §3 allowlist.
- **Finding:** The Architect owns the package allowlist, but the files FES CI scripts read are not in the skeleton and no owner is named. "Storybook (or Ladle)" is an unmade choice. The FES allowlist (clsx, tailwind-merge, class-variance-authority, `date-fns-tz`, Recharts via shadcn Chart, `web-vitals`, `@tanstack/react-virtual` if added under §9.4 first) is broader than the PRD §10.2 table, which points to FES §4 for some of them.
- **Impact:** CI gates cannot be wired until the files exist and have owners.
- **Decision owner:** Founder (allowlist); Architect (CI wiring).
- **Blocks:** CI pipeline.

### OQ-26. "Performance only" pay mode versus C-16 and the rev-share non-goal

- **Resolved (R6, [ADR-007](../adr/ADR-007-remove-performance-only-pay-mode.md); PRD change control pending).** The mode is removed from V1. The minimum base fee applies to every offer.

- **Sources:** FES-001 §15.3 Section 4: three modes, including **Performance only** (ladder editor only, no base). PRD C-16: `MIN_BASE_CENTS` 2500 "unless rev-share-only". `AGENTS.md` §5 lists "rev-share-only defaults" as a V1 non-goal; PRD Appendix F and `AGENTS.md` §19 prohibit "removing base protection". PRD §10.7 rule 2: base from `baseCents`.
- **Finding:** The FES offers a mode with no base. The PRD allows a base below C-16 "unless rev-share-only" but does not define a rev-share-only offer, and the settlement rules assume a base. The agent rules prohibit removing base protection.
- **Impact:** `validateTerms` cannot be written without knowing whether `baseCents = 0` is valid. Money logic is locked (`AGENTS.md` §18).
- **Decision owner:** Founder.
- **Blocks:** Offer builder; `validateTerms`; settlement tests.

---

# Part 2. Documents and instructions in the repository

### OQ-27. Where ADRs and the open-questions file live

- **Resolved (R7, [ADR-008](../adr/ADR-008-adr-and-open-question-locations.md)).** ADRs are in `docs/adr/` (ADR-001 moved there). Open questions stay in this file. The founder amends `AGENTS.md`.

- **Sources:** Task brief: `docs/architecture/ADR-001-stack.md` and `docs/architecture/open-questions.md`. `AGENTS.md` §2 and §13: ADRs in `docs/adr/`; open questions in `docs/OPEN_QUESTIONS.md`. PRD §1.5: `/docs/adr/`; §1.4: `OPEN_QUESTIONS.md`. Role prompts: Technical Documentation owns `docs/adr/` formatting and `docs/OPEN_QUESTIONS.md` triage.
- **Finding:** This PR follows the task brief. The repository rules name different paths. Neither `docs/adr/` nor `docs/OPEN_QUESTIONS.md` exists yet.
- **Impact:** Two homes for ADRs and open items. Agents that read `docs/OPEN_QUESTIONS.md` first (role prompt preamble) will not see this file.
- **Decision owner:** Founder; Technical Documentation implements.
- **Blocks:** Docs.

### OQ-28. Status of the stack decision (D-01 versus D-32)

- **Sources:** Task brief calls it "PRD D-01". PRD Appendix B: D-01 "Default; founder may override"; D-32 "Default; founder confirms (O-1)". PRD Appendix C: O-1 "Confirm the stack, before D1", default Next.js + TS + Postgres. `AGENTS.md` §3: "option A, decision D-32", Option B "not active unless the founder confirms it (open item O-1)".
- **Finding:** The founder has not confirmed. Both IDs are a default. `AGENTS.md` treats A as the working stack. ADR-001 is therefore **Proposed**, not Approved.
- **Impact:** Anything that describes the stack as approved overstates the record.
- **Decision owner:** Founder.
- **Blocks:** ADR-001 approval.

### OQ-29. Old `BD` / `bd` identifiers versus the `bp_` prefix rule

- **Sources:** `AGENTS.md` header: wire identifiers use `bp_` (`bp_ref`, `bp_verify`, `bp_site_`). PRD §10.6.3: header `X-BD-Signature`. PRD §10.8.2: `window.bd`, `bd.track`, `bd.consent`; install snippet. PRD D-14 records that Brasspin replaced the working name BountyDash.
- **Finding:** Residue of the old name remains in the public script API and a request header, while the same sections use `bp_ref` and `bp_site_`. The brand name is itself pending clearance (D-14, O-4, O-22), which is why wire names were meant to be stable.
- **Impact:** A public, hard-to-change contract (`p.js` global and signing header) is being fixed with the old prefix.
- **Decision owner:** Founder (PRD change control).
- **Blocks:** `p.js`; server-event signing.

### OQ-30. Settlement and money paths in `CODEOWNERS` versus PRD

- **Resolved (R1, ADR-002).** `CODEOWNERS` now lists `/src/server/domain/settlement/`, `/src/lib/money.ts` and `/drizzle/`.

- **Sources:** `.github/CODEOWNERS`: `/src/lib/settlement/`, `/src/lib/money/`, `/drizzle/`. PRD §1.4 item 2: `/lib/settlement`. PRD §10.7 and §10.2: `/lib/domain/settlement`. PRD and FES: `lib/money.ts` (a file, not a directory). PRD §10.4.4: migrations in `/db/migrations`.
- **Finding:** Three different settlement paths (`/lib/settlement`, `/lib/domain/settlement`, `/src/lib/settlement/`). `lib/money.ts` is a file in the PRD and FES; CODEOWNERS covers a `money/` directory. The migrations path differs (OQ-04).
- **Impact:** If code lands at a path CODEOWNERS does not match, founder review is silently not required for money code.
- **Decision owner:** Founder.
- **Blocks:** CODEOWNERS; scaffold.

### OQ-31. Folders with no owner, or two owners

- **Partly resolved (R2, ADR-003).** The `flows/*` server-action bullet is gone: flows no longer contain a server action; Backend owns the `/api/v1` handler each flow calls. The other bullets are open.

- **Sources:** `docs/agents/ROLE_PROMPTS.md` ownership table and role prompts; FES-001 §5, ER-07; `folder-structure.md` §3.
- **Finding:**
  - `src/app/try/[code]/` is owned by Backend (redirect, telemetry) and Frontend (page UI).
  - Each `flows/*` module contains a server action (ER-07). Frontend "does not change schema or APIs"; Backend owns APIs and `/lib/services`.
  - `src/schemas/` (shared Zod): no owner.
  - `src/lib/money.ts`, `result.ts`, `env.ts`: no owner.
  - `/emails` template code: no owner (Growth owns copy).
  - `/ops` operator console: no owner.
  - `config/feature-flags.ts`: no owner for flag values.
  - `claim/[token]` and the claim API: not named.
- **Impact:** Builders either stop (role prompts say stay in ownership and file a handoff) or edit across boundaries.
- **Decision owner:** Architect proposes; Founder approves.
- **Blocks:** Parallel Backend and Frontend work.

### OQ-32. Role prompts require docs that do not exist

- **Partly resolved (R8, [ADR-009](../adr/ADR-009-docs-stubs-chore-pr.md)).** `docs/adr/` now exists. The three stubs are ordered in a separate chore PR, not yet opened (see OQ-55). `docs/components.md` is not covered.

- **Sources:** Role prompts preamble and `CLAUDE.md`: read `docs/STATUS.md`, `docs/OPEN_QUESTIONS.md` and the latest `docs/HANDOVER.md` before work. `AGENTS.md` §2: "if a document is missing, stop and report".
- **Finding:** On `main`, `docs/` contains only `Brasspin_PRD.md`, `FES-001.md` and `agents/ROLE_PROMPTS.md`. `STATUS.md`, `OPEN_QUESTIONS.md`, `HANDOVER.md`, `adr/`, `components.md` and `runbooks/` do not exist. They are Architect step 3 and Technical Documentation step 1.
- **Impact:** Every agent that follows the preamble literally will stop.
- **Decision owner:** Architect and Technical Documentation (already in their start lists).
- **Blocks:** Agent start-up.

### OQ-33. Dependency rules: "latest stable" versus pinned lockfile

- **Sources:** FES-001 ER-01: versions are "latest stable at install time". PRD §10 intro: "Package names and versions must be verified against the registry on Day 1 before install". `AGENTS.md` §3: pin from the lockfile; do not upgrade majors without recording compatibility. FES §4.1: "Next.js 15+". PRD §10.2: "Next.js 15".
- **Finding:** "15+" and "latest stable" allow Next.js 16 or a Tailwind or Zod major the PRD stack table does not name; AGENTS asks for pinned versions. The Day-1 verification has not been done (this PR installs nothing).
- **Impact:** Major-version drift in the first install.
- **Decision owner:** Architect (verification); Founder if a major differs from the PRD.
- **Blocks:** D1 scaffold.

---

# Part 3. Gaps and defects inside the PRD that block the data model

These are not PRD-versus-FES conflicts. They were found while building `data-model.md`.

### OQ-34. Ingest `ref` field and link-code format

- **Sources:** PRD §10.6.3 ingest example: `"ref": "7K3M9QXA"`, and accept example tracking URL `/try/7K3M9QXA` (8-character Crockford code). PRD §10.8.1 and v1.2 (§10.4.5, D-30): per-click opaque `click_token` is passed as `bp_ref`; link codes are readable slugs such as `alex-supademo`.
- **Finding:** The examples still show the base-schema code in a field that v1.2 redefines as a per-click token. Whether `ref` in the event body is the link code or the click token is ambiguous in the examples. `conversion_events` resolves `link_id` from `click_token` and applies IR-03 when the token is missing or unknown.
- **Impact:** The public ingest contract.
- **Decision owner:** Founder (PRD change control).
- **Blocks:** Tracking ingest.

### OQ-35. PRD schema editorial defects

- **Sources:** PRD §10.4.2, §10.4.4, §10.4.6, §10.11.
- **Finding:**
  - The v1.1 delta `alter table creators ... add column languages` repeats a column already in the base `creators` table. The migration would fail.
  - Two sections are numbered 10.4.4 (Migrations and v1.1 schema additions).
  - T16 runs "INV-01..12" but INV-13 also exists (INV-13 is checked at statement issue, so this may be intended).
  - `offer_payments.currency` default is `'USD'`; `purchases.currency` CHECK is `'usd'` (see OQ-40).
- **Impact:** First migration cannot be generated verbatim from the PRD.
- **Decision owner:** Founder (PRD change control).
- **Blocks:** First migration.

### OQ-36. `deals.status` default versus the confirmation step

- **Resolved (R9, [ADR-010](../adr/ADR-010-deal-default-status-and-dispute-exits.md)).** The default becomes `awaiting_confirmation`. Needs a new migration.

- **Sources:** PRD §10.4.2 `deals.status default 'active'`. v1.2 delta (§10.4.5) replaces the CHECK but not the default. PRD §10.5.3: an accepted application becomes `awaiting_confirmation`.
- **Finding:** The column default contradicts the accept transition. A deal created without an explicit status would skip creator confirmation (D-31).
- **Impact:** Money-adjacent: work could start on unconfirmed terms.
- **Decision owner:** Founder.
- **Blocks:** Accept flow.

### OQ-37. Deal and deliverable transitions and tick steps the PRD does not specify

- **Partly resolved (R9, ADR-010).** Only the `disputed` item: it gets explicit exits to resolved states, each writing a signed receipt, using PRD state names. The destinations and actors are an Architect proposal awaiting confirmation (OQ-54). Every other bullet below is still open.

- **Sources:** PRD §10.5.3, §10.5.4, §10.11, C-23, C-53, C-55, C-56, F-45, §10.5.4 "founder-caused delay" rule.
- **Finding:**
  - **No tick step** is listed for: `awaiting_confirmation` to `expired_unconfirmed` after 72 h (C-53); auto-grant of an extension after 48 h (C-55); founder reminders at day 3 and day 6 (C-56); the 48 h draft reminder (C-23); the founder-caused delay extension of due dates. T1 only auto-closes applications.
  - `invited` has an accept endpoint and a `decline-invite` endpoint, but there is no state for a declined or expired invite.
  - `disputed` has no exit. `completed_unacknowledged` has no stated path to `completed` if the creator later acknowledges.
  - `awaiting_confirmation` has no cancel path (cancel is drawn from `active` only).
  - `measuring` to `lapsed` when no deliverable is approved appears in the §10.7.2 decision tree, and `active` to `lapsed` appears in §10.5.3; these overlap.
  - The deliverable diagram shows no transition to `cancelled`, though the status exists.
- **Impact:** Stuck states, and INV-05 (no deal past its deadline by more than 1 hour) cannot be satisfied for the missing timers.
- **Decision owner:** Founder (state machines are locked by `AGENTS.md` §18).
- **Blocks:** State machine implementation.

### OQ-38. Offer states: missing exits and slot reopening

- **Sources:** PRD §10.5.1; §10.5.3 (`expired_unconfirmed`: "slot reopens"; `lapsed`: slot reopen); INV-01.
- **Finding:** `filled` has no exit back to `live` when a slot reopens. `expired` and `closed` are not stated as terminal. The effect of `closed`, `expired` or `paused` on `submitted` applications is not stated. A refund pauses the offer (live to paused); the exit from that pause is the same `resume` as other pauses.
- **Impact:** `slots_filled` and the offer state can disagree (INV-01).
- **Decision owner:** Founder.
- **Blocks:** State machine implementation.

### OQ-39. Statement revision and supersession

- **Further ruling (R29, [ADR-030](../adr/ADR-030-no-revision-after-acknowledgement.md)).** After acknowledgement the founder cannot revise; only a platform integrity correction can (OQ-59).

- **Partly resolved (R14, [ADR-015](../adr/ADR-015-statement-versions-sequential.md); PRD change control pending).** Versions are sequential. A founder revision and an integrity correction each add a version, with no cap. Still open: which deal state applies while a new version awaits acknowledgement; whether a prior "marked paid" carries over; what the receipt points to; whether revision is allowed after `paid_marked`, `completed` or `disputed`.

- **Sources:** PRD US-11 edge case, §10.5.5, `settlements` (`version`, `revision_reason`, `unique (deal_id, version)`), `receipts.settlement_id`.
- **Finding:** v2 "supersedes" v1, but `settlements` is append-only and has no `superseded_at` or `is_current` column. It is not stated: which deal state applies while v2 awaits acknowledgement; whether a prior `founder_marked_paid` carries over; what happens to a receipt that points to v1 (receipts are unique per deal); whether revision is allowed after `paid_marked`, `completed` or `disputed`.
- **Impact:** Ledger integrity and the receipt hash.
- **Decision owner:** Founder.
- **Blocks:** US-11.

### OQ-40. Money columns without CHECK constraints; currency casing

- **Sources:** PRD §10.4.2 and §10.4.4. `AGENTS.md` §7: explicit check constraints.
- **Finding:** Of ten money columns, only `purchases.amount_cents` and `refunded_cents` have a non-negative CHECK. `offer_payments.amount_cents`, `conversion_events.value_cents`, `settlements.*_cents`, `payment_confirmations.amount_cents` and `bonus_unlocks.amount_cents` have none. There is no table CHECK that `total_cents = base_cents + bonus_cents` or `total_cents <= cap` (the latter lives in `terms_snapshot`; INV-02 and INV-03 are nightly checks). `integer` is 32-bit, so values above about 21 million dollars overflow; C-17 caps a deal at $10,000. `offer_payments.currency` is `'USD'` and `purchases.currency` is `'usd'`.
- **Impact:** Negative or inconsistent money values can be stored if only application code guards them.
- **Decision owner:** Founder (data model change); Backend implements.
- **Blocks:** First migration.

### OQ-41. `integrity_flags` cannot reference `bigserial` entities

- **Sources:** PRD `integrity_flags.entity_id uuid not null`; `click_events.id`, `conversion_events.id`, `reliability_events.id`, `audit_log.id` are `bigserial`. PRD §10.1: "integrity_flags attach to any entity". IR-02, IR-04, IR-10 and IR-20 act on clicks and conversions. `reports.entity_id` is also `uuid`. `reliability_events.subject_id` has no FK.
- **Finding:** Flags and reports cannot point at click or conversion rows by key.
- **Impact:** Integrity rules IR-02 and similar cannot record which event they flagged.
- **Decision owner:** Founder.
- **Blocks:** Integrity engine.

### OQ-42. Delete behaviour and account deletion versus retention

- **Sources:** `AGENTS.md` §7: explicit delete behaviour. PRD §10.4.2: no `ON DELETE` clause on any FK; `users.deleted_at`. §10.4.3: records kept "until account deletion + 24 months", ledger rows 7 years. §10.4.2 footer: no update or delete on trust tables.
- **Finding:** No FK states delete behaviour. Account deletion is not specified as soft delete, hard delete or anonymisation, and the append-only grants prevent deleting rows that point at the user.
- **Impact:** Privacy and legal obligations (O-8, counsel review).
- **Decision owner:** Founder with counsel.
- **Blocks:** First migration.

### OQ-43. Storage the PRD needs but does not define

- **Partly resolved (R15, [ADR-016](../adr/ADR-016-rate-limits-append-only-role-idempotency.md)).** The sign-in limiter uses a Postgres counter (`rate_limit_counters`, shape proposed in ADR-016 and `data-model.md`). Still open: limiters for applications, public pages, uploads and ingest; the `Idempotency-Key` store (recommendation in ADR-016: a Postgres table, not added to the data model until confirmed); and every other bullet below.

- **Sources:** PRD §10.6.1, §10.8.1, §10.8.4, §10.11 T2, §10.6.5; `AGENTS.md` §6 and §7; FES ER-10.
- **Finding:** Behaviour with no table or column:
  - `Idempotency-Key` store (replays for 24 h).
  - Rate-limit counters (auth, applications, uploads, tracking; 120 per minute per site) and a store for them, since no cache or Redis is on the allowlist.
  - The daily IP salt ("rotates every 24 hours and is not stored with the hash").
  - Pixel key rotation: the old key keeps working 24 h, but `pixel_sites` has one `secret_enc`; keys are scoped to an environment (`production` or `test`) and `pixel_sites` has no environment column.
  - `PATCH /deliverables/{id}/winner`: no `winner` column on `deliverables`.
  - T2 "not reminded": no reminder flag on `deliverables`.
  - Feature flags (`featured_boost`, platform adapters, Stripe, equity label): no flag storage or evaluation described; FES uses `config/feature-flags.ts`.
  - Operator identity and credential (`/ops`, "separate credential, IP allowlist").
  - A report's resolution (`reports` has only an `open` default).
  - Level and Proof Record derivations (C-49): presumably computed, not stored. Not stated.
- **Impact:** Each is either a new table or column (forbidden to invent, `AGENTS.md` §19), or the behaviour is dropped.
- **Decision owner:** Founder.
- **Blocks:** Backend slices touching tracking, API idempotency, ops.

### OQ-44. Status columns with values but no transitions

- **Sources:** PRD §10.4.2 and §10.4.4. See `data-model.md` §6 for the full list.
- **Finding:** `users.status`, `social_accounts.verification`, `offer_payments.status`, `notifications_outbox.status`, `integrity_flags.status`, `reports.status` (also lacks a CHECK), `stripe_connections.status`, `purchases.status`, `bonus_unlocks.state` and `deadline_extensions.status` have allowed values and, in places, tick behaviour, but no transition table. `AGENTS.md` §4.5 requires named transition functions with an `audit_log` row for state changes. `bonus_unlocks.ladder` has no value for the per-conversion ladder named in D-16.
- **Impact:** Backend cannot write guarded transition functions without inventing guards.
- **Decision owner:** Founder.
- **Blocks:** State machine implementation.

### OQ-45. Overlapping columns on `offers` and `deals`

- **Sources:** PRD `offers.link_mode` and `deals.link_mode`; `offers.coupon_code`, `offers.coupon_text`, `offers.uses_promo_codes` and `deals.promo_code`; `offers.measurement_days` and `deals.measurement_days`.
- **Finding:** The relationship is not stated: which overrides which, and when `deals.link_mode` is copied from the offer. `coupon_code` (base) and `coupon_text` (v1.1) both exist.
- **Impact:** Two sources of truth for the same business fact.
- **Decision owner:** Founder.
- **Blocks:** First migration; accept flow.

### OQ-46. Free rebooks: `offer_id`, slots and invitation

- **Sources:** PRD `deals.offer_id NOT NULL`; `application_id` null for free rebooks; `rebooked_from_deal_id`; INV-01 (`slots_filled` equals non-cancelled deals for the offer); D-07; US-14.
- **Finding:** A rebook deal must point at an offer, but the PRD does not say whether it reuses the original offer, a duplicate (`POST /offers/{id}/duplicate`) or a new offer, nor whether it consumes a slot or a listing. The terms for a rebook are not stated to be frozen from which source.
- **Impact:** INV-01 and the $39 listing rule.
- **Decision owner:** Founder.
- **Blocks:** US-14.

### OQ-47. `settle_after` has two definitions

- **Sources:** PRD §10.4.2 `deals.settle_after` comment: "last post + measurement window". C-52 and §10.7.4: `settle_after` = last window end + `LATE_EVENT_GRACE_HOURS` (48 h).
- **Finding:** The column comment omits the grace period.
- **Impact:** Settlement could run before late events count.
- **Decision owner:** Founder (PRD change control).
- **Blocks:** Tick T8.

### OQ-48. Auth.js adapter shape versus the PRD `users` table

- **Sources:** PRD §10.4.2 header comment: Auth.js adapter tables (`accounts`, `sessions`, `verification_tokens`) "are created by the adapter and are not repeated". PRD `users`: `id uuid`, `email_verified_at`, `is_founder`, `is_creator`, `status`, `deleted_at`. PRD §10.10: database sessions, magic link tokens single-use and hashed, cookies `__Host-` where possible, `SET LOCAL app.user_id` per request.
- **Finding:** The Drizzle Auth.js adapter expects its own `users` columns (for example `emailVerified`, `image`). The mapping to the PRD table is not defined. Auth.js tables are tenant-adjacent (sessions) and need RLS or revoked access. `SET LOCAL` requires a per-request transaction, which interacts with pooled connections (Neon).
- **Impact:** Auth wiring and the RLS defence-in-depth design.
- **Decision owner:** Architect and Backend; Founder only if the PRD must change.
- **Blocks:** Auth.

### OQ-49. Per-table RLS policy set is not specified

- **Sources:** `AGENTS.md` §7: every tenant-owned table needs a reviewed policy set (select, insert, update, delete) and a cross-tenant test. PRD §10.10 gives a visibility matrix and names RLS for `stripe_connections`, `purchases`, `bonus_unlocks` and `deal_feedback` only.
- **Finding:** No document lists which of the 32 tables are tenant-owned, or the policy for each. Examples with a rule but no policy: `click_events` and `conversion_events` (counts per link), `receipts` (private, public, spend hidden), `applications` (founder of the offer, own creator), `evidence_uploads`, `metric_snapshots`.
- **Impact:** The access matrix tests (QA step 3) have nothing to be written against.
- **Decision owner:** Backend drafts; Architect approves; QA/Security reviews.
- **Blocks:** Tenant isolation; access matrix tests.
- **Resolved 8 December 2026:** see OQ-83 (RLS not waived; ADR-042 is the accepted design).

---

# Part 4. Questions raised by the rulings

Recorded 3 December 2026 while writing ADR-002 to ADR-017. Each names the ruling that raised it. Recommendations are the Architect's, not decisions.

### OQ-50. Layout drift on main after R1

- **Sources:** ADR-002. FES-001 §5 and §8.4 versus `origin/main` (a56cde5).
- **Finding:** FES §5 puts `db` and `auth` under `src/server/`; main has `src/db/` and `src/auth/`. FES §8.4 puts copy in `src/content/`; main has `src/components/copy/`. FES §4.1 names `src/lib/cn.ts`; main has `src/components/cn.ts` and `src/lib/utils.ts`.
- **Impact:** Import paths and ESLint boundary rules (ER-03, ER-04) cannot be written against two layouts.
- **Recommendation:** leave `src/db/` and `src/auth/` where they are (moving them is churn with no behaviour gain) and amend FES §5 to match; move copy to `src/content/` and consolidate `cn()` in a Frontend PR.
- **Decision owner:** Founder.
- **Blocks:** ESLint boundary rules.

### OQ-51. Draft offer slug when the title is empty

- **Sources:** ADR-004; `src/server/offers/service.ts` (slug built from `input.title`); `offers.slug` NOT NULL UNIQUE; PRD §10.5.1 ("slug final" at publish).
- **Finding:** R3 lets a draft have no title, so the slug cannot come from it.
- **Impact:** Draft creation cannot assign a slug.
- **Recommendation:** assign a provisional slug at draft creation (startup slug plus a random suffix) and set the final slug from the title at publish.
- **Decision owner:** Architect and Backend; Founder only if the PRD slug rule changes.
- **Blocks:** Offer create.

### OQ-52. Billing-error refund versus "refund pauses the offer"

- **Sources:** ADR-017; PRD EC-23 and US-02 (a refund on Polar pauses the offer).
- **Finding:** R16 allows refunds for billing errors such as a duplicate charge. Pausing the offer is wrong when a valid paid listing remains.
- **Impact:** A founder who was refunded a duplicate would lose a live listing.
- **Recommendation:** pause only when the refunded payment is the one that made the offer live.
- **Decision owner:** Founder.
- **Blocks:** Refund handling in the Polar webhook.

### OQ-53. Tick T19 reachability check under R4

- **Resolved (R27, [ADR-028](../adr/ADR-028-switch-off-reachability-check-t19.md)).** T19 is switched off at launch. The PRD T19 and EC-36 text needs editing.

- **Sources:** ADR-005; PRD §10.11 T19, EC-36.
- **Finding:** T19 fetches a URL derived from the product URL. R4 says no product URL fetch at launch.
- **Impact:** Either a user-URL fetch ships with no SSRF design, or EC-36's alert and "Temporarily unavailable" state are dropped.
- **Recommendation:** switch the T19 fetch off at launch and edit the PRD to match.
- **Decision owner:** Founder; QA/Security reviews.
- **Blocks:** T19.

### OQ-54. `disputed` exits: destinations, actors, windows

- **Resolved in part (R26, [ADR-027](../adr/ADR-027-disputed-exits-confirmed.md)).** Destinations and actors are confirmed as in ADR-010. Windows, the `payment_confirmations.kind` value and the dispute count are still open.

- **Sources:** ADR-010 section 3; PRD §10.5.3; FES-001 §17.4; E-18.
- **Finding:** R9 gives `disputed` exits to resolved states, each writing a signed receipt, but names no destination, actor, guard or window. The Architect proposed `disputed` to `completed` (creator) and `disputed` to `completed_unacknowledged` (founder). `payment_confirmations.kind` has no "resolved" value. Whether the dispute count survives resolution is not stated.
- **Impact:** Backend cannot write the transitions, and QA cannot write the matrix, without these.
- **Decision owner:** Founder.
- **Blocks:** Deal state machine.

### OQ-55. `OPEN_QUESTIONS.md` stub versus the single list

- **Resolved (R28, [ADR-029](../adr/ADR-029-open-questions-pointer-stub.md)).** The stub is a one-line pointer.

- **Sources:** ADR-008 (R7), ADR-009 (R8).
- **Finding:** R7 keeps the list in `docs/architecture/open-questions.md`. R8 asks for a `docs/OPEN_QUESTIONS.md` stub.
- **Impact:** Two lists would drift.
- **Recommendation:** the stub is a one-paragraph pointer to this file.
- **Decision owner:** Founder.
- **Blocks:** The docs chore PR.

### OQ-56. Idempotency-Key scope and same-key behaviour

- **Sources:** ADR-016 section 2.3; PRD §10.6.1.
- **Finding:** "Payment-adjacent" is not defined. The proposal covers publish and the statement POSTs (`mark-paid`, `acknowledge`, `dispute`, `revise`) and leaves `accept` and `rebook` optional. The behaviour for the same key with a different body is not defined.
- **Impact:** Handlers cannot be built consistently.
- **Recommendation:** as in ADR-016; same key with a different body returns `422 validation_error`.
- **Decision owner:** Founder.
- **Blocks:** `/api/v1` handlers for publish and statements.

### OQ-57. Banned-word rule and the Polar request wording (O-18)

- **Sources:** ADR-012; PRD O-18.
- **Finding:** O-18 describes the product to Polar with the banned word in a negated form. R11 bans negated forms in product copy; whether it covers this outbound text is not stated.
- **Impact:** The Polar request is a launch blocker (D-29) and must be accurate.
- **Recommendation:** apply R11 and use "Founders pay creators directly."
- **Decision owner:** Founder.
- **Blocks:** Polar request.

### OQ-58. Seeded-list cap: "about 15" versus 15

- **Sources:** ADR-014; PRD §7.9 item 5 and R25; ruling R13.
- **Finding:** The ruling says "about 15". The PRD rate-limits the script to 15. No C-xx constant holds the number on main.
- **Impact:** The operator script needs a number.
- **Recommendation:** cap at 15, from config.
- **Decision owner:** Founder.
- **Blocks:** F-34 script.

### OQ-59. "Platform integrity correction" after acknowledgement

- **Sources:** ADR-030 (R29); ADR-015 (R14).
- **Finding:** R29 allows a new statement version after acknowledgement only through a platform integrity correction. Nothing says who triggers it (operator, founder request, automatic), how it is audited, or what the creator sees and must re-acknowledge.
- **Impact:** A genuine error after acknowledgement has no defined remedy, or the path gets built ad hoc.
- **Recommendation:** operator-only, with a reason, an audit row, a new signed version and a fresh creator acknowledgement.
- **Decision owner:** Founder.
- **Blocks:** Statement revise endpoint.

### OQ-60. Origin / Sec-Fetch-Site: missing headers and signed endpoints

- **Sources:** ADR-026 (R25); PRD §10.6.1; QA finding F-07.
- **Finding:** R25 checks `Origin` and `Sec-Fetch-Site` on every mutating request. It does not say what happens when both are absent (non-browser clients, old browsers), or whether signed machine endpoints (webhooks, cron, ingest) are exempt.
- **Impact:** Either legitimate machine calls are rejected, or the check is bypassed by omitting headers.
- **Recommendation:** reject a cookie-authenticated mutation with neither header; exempt only endpoints authenticated by a signature or secret, and test both.
- **Decision owner:** Founder; QA/Security reviews.
- **Blocks:** The shared mutation check.

### OQ-61. Signed `returnTo`: payload, expiry, failure behaviour

- **Sources:** ADR-025 (R24); FES-001 sign-in spec.
- **Finding:** R24 requires an allowlist plus an HMAC with a server secret. Not stated: what is signed (path only or path and timestamp), expiry, the secret's name and rotation, and what happens on failure.
- **Impact:** Replay of old links, or breakage when the secret rotates.
- **Recommendation:** sign path and a short expiry; on any failure go to the default landing page.
- **Decision owner:** Founder; Backend proposes.
- **Blocks:** Sign-in redirect.

### OQ-62. Canonical JSON: version tag for stored hashes

- **Sources:** ADR-019 (R18).
- **Finding:** `terms_hash` and receipt hashes are only verifiable while the canonicalisation never changes. No version tag is stored.
- **Impact:** A future change to key order or number formatting makes old hashes unverifiable.
- **Recommendation:** freeze the rules, publish fixed test vectors, and store a `canon_version` alongside any hash.
- **Decision owner:** Founder; Architect and QA review.
- **Blocks:** Accept endpoint, receipts.

### OQ-63. Settlement metrics: Infinity and out-of-range values

- **Sources:** ADR-020 (R19); PRD §10.7.1.
- **Finding:** R19 names negative, fractional and NaN. `Infinity` and integers above the safe range are not named.
- **Impact:** A value outside the named cases could still reach the engine.
- **Recommendation:** accept only safe non-negative integers; reject everything else.
- **Decision owner:** Founder.
- **Blocks:** Settlement engine guard.

## Founder rulings and logged defaults, 7 December 2026

See `docs/architecture/founder-rulings-2026-12-07-b9.md`. Logged defaults: `reference` 1 to 100 characters, required; ingest body 64 KB, 600 per minute per startup; no receipt on silence; no mark-paid correction; RLS built before launch (OQ-49 resolved as "build"); k6 target p95 ≤ 300 ms for invite lookup and statement read (no PRD figure).

## Statement run (T8, T9) defaults, 7 December 2026 (Backend 1)

Logged in `docs/handover/2026-12-07-backend-1-statement-run.md`. Founder: overrule any of these.

- **OQ-S1. Resolved by the `start_measuring` tick step** (8 Dec 2026). PRD 10.5.3 names the trigger: `active --all deliverables terminal--> measuring` (deal event `deliverables_finished`). The PRD 10.7.4 rules and EC-11 give `settle_after` = the last window end. Defaults taken where the PRD is silent are OQ-S10 to OQ-S13.
- **OQ-S10. What "terminal" means.** *Default:* a deliverable status with no way out in the deliverable machine (`approved`, `rejected`, `lapsed`, `cancelled`), derived from the machine, not typed. A deal with no deliverables never moves.
- **OQ-S11. `settle_after` value.** *Default:* the latest of `first_posted_at + measurement_days` over **approved** deliverables (PRD 10.7.4 rule 1, EC-11). The 48-hour grace of C-52 is not stored in `settle_after`; the statement run adds it (the PRD 8.5 text "settle_after = last window end + grace" is read as the due time, which the run already enforces). With no approved deliverable (some `rejected`), `settle_after` = the moment the deal moves, so the run lapses it (PRD 10.7.2) after the grace.
- **OQ-S12. All deliverables `lapsed` or `cancelled`.** PRD 10.5.3 has its own edge (`active --all deliverables lapsed/cancelled--> lapsed`, event `lapse`). *Default:* this step leaves those deals in `active` and does not take that edge; it is a separate step that is not built yet (gap G-DEAL-6). Recommendation: build it next.
- **OQ-S13. Audit and batch.** One `deal.transition` audit row (actor kind `system`, `after.event = deliverables_finished`, `after.settle_after`) per move; the step runs before T8 in the same tick, oldest `accepted_at` first, up to the tick batch size.
- **OQ-S2. Which metric snapshot counts.** *Default:* per post, the latest `metric_snapshots` row taken no later than its deliverable's window end plus the 48-hour grace (C-52). Posts with no snapshot add nothing.
- **OQ-S3. Which conversions count.** *Default:* events of the terms' conversion type, on tracking links of **approved** deliverables only, with `excluded_reason` null, `occurred_at` inside that deliverable's window (start inclusive, end exclusive) and `received_at` no later than window end plus 48 hours. `evidence_class = creator_reported` counts as creator-reported; everything else counts as verified.
- **OQ-S4. Customer and revenue ladders are blocked (founder ruling, 8 December 2026).** No verified or founder-signed source exists yet (Stripe sync is not built), so terms with a `customers` or `revenue` ladder are refused instead of settling at 0: at offer publish, at invite creation and invite accept, and at application accept (HTTP 422 `validation_error`, detail rule `unverified_metric_source`, field `terms.bonus.customers` or `terms.bonus.revenue`, message names the metric and no amount). A deal already accepted is not affected (the replay returns it). The rule is one predicate, `hasVerifiedSource(metric)` in `src/server/domain/settlement/verified-source.ts`; it returns false for customers and revenue until a verified source exists (the signed ingest events, PR #173, are not on main), and unblocking is a change to that function. `paidCustomers` and `netRevenueCents` are still not passed to the statement run, so a deal that somehow holds such a ladder (terms accepted before the block) still settles at 0 there; that pay-0 path is now only defence in depth.
- **OQ-S5. Silence at the review deadline stores the decision.** On T9 with `founder_decision_accept_reported` null, the run writes `false` so the decision is explicit in the data. If the founder had already stored a decision, it is used.
- **OQ-S6. Blocked deals.** INV-13 mismatch, unparseable terms and metrics the engine refuses leave the deal where it is and raise one open `integrity_flags` row (rule `INV-13`, or `US-10` for the other two; severity `high`) plus an audit row `statement.blocked`. The deal is retried on every tick, so fixing the cause (or clearing the flag) lets it issue. No operator email exists yet; the flag is the alert.
- **OQ-S7. Notice templates and keys.** E-14 (founder, on routing) and E-15 (founder and creator, on issue) are queued in `notifications_outbox` with keys `E-14:deal:<id>:v1` and `E-15:deal:<id>:v1:<founder|creator>`; payloads hold ids only (no amounts). The email sender (Backend 2) must map these templates; the E-12 and E-13 mails are not part of this slice.
- **OQ-S8. Constants.** `LATE_EVENT_GRACE_HOURS = 48` (C-52) and `STATEMENT_REVIEW_DAYS = 3` are in `src/config/constants.ts`.
- **OQ-S9. `settlements.canon_version`** is written from the deal's `canon_version`; the engine's `inputs_hash` uses canonical JSON v1, the only version that exists.

## Payment reminder and overdue (T10) defaults, 8 December 2026 (Backend 1)

Logged in `docs/handover/2026-12-08-backend-1-reminders-overdue.md`. Founder: overrule any of these.

- **OQ-R1. Clock and version.** The clock starts at `issued_at` of the deal's latest `settlements` row, and the notice key carries that version (`E-17:deal:<id>:v<n>:<reminder|overdue>`). A revised statement (v2) therefore gets its own reminder and overdue notice, measured from its own issue time. `payment_overdue` reliability events have no unique column, so the event is inserted only from a notice row that was new; a v2 overdue would write a second event for the deal.
- **OQ-R2. Subject of the event.** `payment_overdue` is recorded against the founder (`subject_type = founder`, `subject_id` = the startup owner's user id, as `no_response_7d` already does), with `deal_id` set.
- **OQ-R3. One template.** Both notices use template `E-17` (PRD lists one template for reminder and overdue); the payload carries `stage` (`reminder` or `overdue`) with ids only. The email sender (Backend 2) must map `E-17` and vary the copy on `stage`.
- **OQ-R4. Late tick.** A deal first seen after 14 days gets both the (late) reminder and the overdue notice in the same tick. Constants `PAYMENT_REMINDER_DAYS = 7`, `PAYMENT_OVERDUE_DAYS = 14` (C-12, C-13) are in `src/config/constants.ts`.
- **OQ-R5. Founder only.** Notices go to the founder alone; the PRD names the founder as the E-17 recipient.
### Logged defaults: mark paid (Backend 1, 7 December 2026)

Taken without asking, for the founder to overrule. Route: `POST /api/v1/deals/{id}/statement/mark-paid` (the PRD 10.6.4 path), `Idempotency-Key` required (R15).

- `method` is matched without regard to case and stored as `PayPal`, `Wise`, `bank`, `Stripe` or `other` (the PRD example shows lower case `paypal`).
- `reference` has control characters (Unicode Cc) and invisible format characters (Cf, such as bidi overrides and zero-width spaces) removed, then trimmed, then must be 1 to 100 characters (counted as code points). Markup is kept as given; escaping is the render's job.
- `amount_cents` is an integer from 1 to 2,147,483,647 (the column is a 4-byte integer). Zero is refused: marking nothing paid is not a payment. The amount is recorded as given; a difference from the statement total is stored, not corrected (ruling 2).
- Rate limit: 30 attempts per founder per hour (`MARK_PAID_PER_FOUNDER_PER_HOUR`).
- The confirmation is written against the newest statement version. A deal in `statement_issued` with no statement row is refused with 409.
- A second submit (different key) finds the deal already `paid_marked` and answers 409; nothing is written. The creator of the deal gets 403, anyone else 404.
- The creator notice is E-16, template `payment.marked_paid`, key `E-16:deal:<id>:v<statement version>`. It carries method, amount and statement total, never the reference.
- The write is one SQL statement (CTE) because the production driver (neon-http) has no interactive transactions. If the pool driver (#139) lands, this can become a transaction with no change in behaviour.

## Acknowledge and dispute defaults (backend-1 slice 7, 7 December 2026)

Defaults taken, for the founder to overrule. Built in `src/server/acknowledgement/`.

- **Window clock.** The 7 days (`ACKNOWLEDGEMENT_WINDOW_DAYS`) run from the newest `founder_marked_paid` row of the deal (`payment_confirmations.created_at`). `deals` has no `paid_marked_at` column and none was added. A creator can answer while the deal was marked paid strictly less than 7 days ago; at exactly 7 days the window has elapsed and the tick takes it. The two conditions are exact complements in SQL, so a deal is never both.
- **Late answers.** After 7 days an acknowledge or dispute answers `409 state_conflict`, including in the gap before the tick runs. The ruling-1 proposal (late acknowledge with a receipt) needs PRD change control and is not built.
- **Where the dispute note lives.** `payment_confirmations` has a `reason` column but no note column. `reason` holds the enum value (`not_received`, `wrong_amount`, `other`); the note (at most 300 characters, trimmed, control characters including line breaks removed, counted in code points) is stored in the `deal.dispute` audit row (`after.note`). It is not copied into any email. A `note` column would be cleaner; that is a migration and needs the founder's go-ahead.
- **Notices.** A dispute queues three `E-18` outbox rows (creator, founder, `SUPPORT_EMAIL` = hello@Brasspin.co, ruling 11) in the same statement as the state change. Payload keys: `deal_id`, `settlement_id`, `confirmation_id`, `recipient`. Idempotency key `E-18:deal:<deal>:<confirmation>:<role>`. Acknowledging queues no email; silence (`completed_unacknowledged`) queues no email. The pre-deadline nudge from ruling 1 and the sender for `E-18` are not part of this slice.
- **Rate limit.** `DEAL_PAYMENT_RESPONSE_LIMIT_PER_USER_PER_HOUR` = 20 per signed-in user per action (assumed; the PRD gives no figure).
- **Roles.** The deal's creator answers. The deal's founder gets 403, anyone else 404, so deal ids cannot be probed.
- **Tick.** Step `acknowledgement_window` runs last in the plan, in batches of `TICK_BATCH_SIZE`, oldest first, with `FOR UPDATE SKIP LOCKED`. It writes an `auto_unacknowledged` confirmation row, an audit row (actor `system`) and no receipt. No reliability event is written (the PRD names none for silence).
- **Dispute count.** US-11 says "the dispute count is recorded": a dispute writes one `dispute_raised` reliability event against the founder (`subject_id` = the startup owner's user id, as `no_response_7d` does), in the same statement. Acknowledging and silence write none.

## Decision log, 8 December 2026 (Backend 2)

Recorded from the rulings relayed to Backend 2 on 8 December 2026 and from the code on `main`. Every entry carries one **Origin** label, used exactly: *Founder ruling* (the founder's own words), *Architect default* (the Architect's proposal, founder may overrule), *Backend default* (taken by Backend 2 without a ruling, founder may overrule). Numbers OQ-64 to OQ-82 are already used in ADRs and other documents, so this log starts at OQ-83; check open PRs for a collision before merging.

### OQ-83. Row-level security is not waived (resolves OQ-49)

- **Origin:** Founder ruling 4 of 7 December 2026 ("Not waived. Execute them now."; `docs/architecture/founder-rulings-2026-12-07-b9.md`). The ADR-042 *accepted design* is the Architect's design. The second login role `bp_system` is **approved in principle**; the founder is **confirming** it, so it is not final.
- **Finding:** RLS is built before launch. ADR-042 is the accepted design (`withTenant` wrapper, policy set per tenant table, one policy per command). The `system` path for webhooks, tick, operator and ingest is a separate login `bp_system` with its own connection string and pool (ADR-042 section 3.2).
- **Status:** wrapper only is built; no policy and no system role is built yet.
- **Decision owner:** Founder (confirm `bp_system`).
- **Blocks:** Nothing; the policy PRs proceed on the approved-in-principle design.

### OQ-84. Comp-pass operator endpoint stays a bearer-secret endpoint; comp cap 10

- **Origin:** Backend 2 records this as the founder's position as relayed on 8 December 2026; it is not in a written founder-rulings file, so the founder should confirm the wording. The cap of 10 is stated in the Architect's task file (`docs/agents/tasks/2026-12-07-wave2/backend-2.md`).
- **Finding:** `POST /api/v1/operator/passes` authenticates with `Authorization: Bearer $OPERATOR_SECRET` and fails closed (no secret configured: 500, does nothing). There is **no operator role** and no operator user. The comp cap of 10 counts **every comp pass ever granted** (not only active ones), enforced in code.
- **Note:** the task file says "non-operator gets 403"; with no operator role the endpoint answers 401 for a missing or wrong secret (same body). Logged so QA tests the bearer behaviour.
- **Decision owner:** Founder (confirm).
- **Blocks:** Nothing.

### OQ-85. Outbox retries: PRD T15 followed; PRD scenario conflicts

- **Origin:** PRD T15 is the controlling text. The conflict log entry is Backend 2's. The retry intervals, cap, jitter and priority classes are **Backend defaults**; no ruling sets them.
- **Sources:** PRD section 10.11 T15: "Send via Resend (max 3 attempts, exponential backoff)". PRD line 1373 (email scenario edge case): "outbox retries with backoff for 24 hours, then alerts the operator".
- **CONFLICT:** 3 attempts versus retrying for 24 hours. **T15 is followed** (3 attempts). The 24-hour edge case is not implemented.
- **Backend defaults (founder may overrule):** backoff of 30 minutes after attempt 1, 60 minutes after attempt 2, capped at 6 hours, each with plus or minus 20 percent jitter. Priority classes when the daily cap (100 a day on the Resend free plan) is reached: `invite.send` and E-01 first; E-22 and E-25 last; a deferred row is delayed, never dropped. All as named constants in `src/config/constants.ts`.
- **Decision owner:** Founder (a PRD change if 24 hours is wanted).
- **Blocks:** The outbox sender.

### OQ-86. Ingest limits, content type and counting

- **Origin:** The 600 per minute per startup is **founder ruling 3** (7 December 2026, as recorded in the rulings file under "Defaults logged"; the rulings file words it as a logged default approved with the B9 set). Accepting `text/plain` is a **Backend default**. Counting rules below are PRD text.
- **CONFLICT:** PRD C-30 `PIXEL_RATE_LIMIT_PER_MIN` is 120 per site per minute (and IR-16). **The ruling wins:** 600 per minute per startup. Counter key is the startup, not the site. A 429 carries `Retry-After`; the dropped count is visible to the founder.
- **Backend default:** `POST /api/track/event` also accepts `Content-Type: text/plain` (the body is still the raw JSON that is signed), so a browser beacon that cannot set a JSON type works. The 64 KB cap is read before the HMAC check.
- **Counting (read in PRD 10.7.4 rule 7, 10.8.5 and IR-06):** duplicates count once by `event_id` per site; a purchase dedupes on its event id. Where a `user_ref` is sent, the same `(site, user_ref, event type)` counts once, so customers are counted by **distinct `user_ref`**. PRD 10.8 says nothing different; the Paid-customers metric definition ("Repeat payments do not add customers") agrees.
- **Decision owner:** Founder (PRD C-30 and IR-16 need a change-control edit to show 600).
- **Blocks:** Ingest.

### OQ-87. Invite sign-in-link limits

- **Origin:** **Backend default.** No ruling sets the values; ruling 14 (Architect default 14 in the rulings file) only asks for a rate-limited endpoint that always answers 202.
- **Finding:** `INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR` is 3 and `INVITE_SIGNIN_LINK_PER_IP_PER_HOUR` is 10 (`src/config/constants.ts`). Over either limit the answer is still 202 and nothing is sent. The per-address limit (`SIGNIN_LIMIT_PER_EMAIL_PER_HOUR`) also applies.
- **Decision owner:** Founder: confirm or change the values.
- **Blocks:** Nothing.

### OQ-88. Legacy listing columns and constants are kept

- **Origin:** Kept on the instruction relayed on 8 December 2026 (not in a written rulings file); ADR-035 section "Existing tables" already says `offer_payments` and `startups.founding_partner_number` stay.
- **Finding:** `offers.is_founding_listing`, `offers.listing_starts_at`, `offers.listing_ends_at`, `startups.founding_partner_number`, and the constants `FOUNDING_COHORT_SIZE`, `LISTING_PRICE_CENTS`, `LISTING_DAYS` are **kept, not dropped**, though the free-listing publish path is removed (B-4) and nothing reads the constants. No migration drops them. ADR-013 still holds: they are display fields and never order anything.
- **Decision owner:** Founder (a later drop needs a migration and approval).
- **Blocks:** Nothing.

### OQ-89. Findings being fixed: acceptApplication deal-cap race, ensureCreator race

- **Origin:** Findings (not decisions). They are being fixed; this entry only records them.
- **Finding:** (a) `acceptApplication` can pass the deal cap check for two concurrent accepts and exceed the cap. (b) `ensureCreator` (invite accept) can race when the same user accepts twice at once. The fixes and their regression tests land in their own PRs.
- **Decision owner:** none; Backend.
- **Blocks:** Nothing once fixed.
