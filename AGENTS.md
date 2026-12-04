# AGENTS.md — Brasspin shared engineering contract

**Applies to:** every coding agent and human working in this repository (Claude Code, Codex, Cursor, others).
**Status:** v1.0, 1 Dec 2026. Written against PRD v1.3 and FES-001 v1.1.
**Companion files:** `CLAUDE.md` (Claude-specific operation), `docs/agents/ROLE_PROMPTS.md` (the seven role prompts).

**Brand name rule.** The product name is **Brasspin** and it lives in one place: `src/config/brand.ts` (`BRAND.name`). Never hard-code the name in components, emails, metadata, copy files or tests; import it. The domain comes from `APP_ORIGIN`. Wire identifiers use the prefix `bp_` (for example `bp_ref`, `bp_verify`, `bp_site_`). The name is pending domain and trademark clearance (PRD D-14, O-4, O-22), so assume it can still change.

This file is an **instruction**, not an enforcement system. Section 17 lists which rules are actually enforced by CI, tests or the database, and which rely on you following them.

---

## 1. What Brasspin is (and is not)

A self-service **reverse-sponsorship marketplace** for indie SaaS, AI and developer-tool founders and niche technical creators. Founders publish structured, priced offers. Creators browse without an account, apply, agree the same frozen terms, deliver, and get paid **directly by the founder**. Brasspin records the evidence, calculates what is owed with a deterministic engine, records the payment handshake, and issues a signed receipt.

The differentiator is the **Proof-to-Pay Ledger**: structured terms and escalators, the Launch Wrapper (`/try/[code]`), verified conversion capture, deterministic settlement, and a signed receipt (`/r/[id]`) with two-sided records.

**It is not** an agency, an escrow service, a wallet, a payment processor, or managed influencer marketing. Never describe or build it as one.

## 2. Source of truth

| Rank | Source | Governs |
|---|---|---|
| 1 | Founder-approved decisions (PRD Appendix B "Locked") | Anything it covers |
| 2 | `docs/Brasspin_PRD.md` (v1.3) | **Behaviour, money, states, data, scope, security** |
| 3 | `docs/FES-001.md` (v1.1) | **Visuals, components, UI copy, PWA behaviour** |
| 4 | Approved ADRs in `docs/adr/` | Decisions made after the PRD |
| 5 | Verified repository behaviour | Evidence of what exists (never overrides 1–4) |
| 6 | Other docs, READMEs, agent suggestions | Context only |

Rules:
- **Verify paths** before relying on them; if a document is missing, stop and report.
- Tag claims in PRs and docs as one of: *approved decision*, *requirement*, *existing implementation*, *proposal*, *unverified assumption*, *open decision*. Never present a proposal as approved.
- **If the repo contradicts the PRD:** do not silently change either. Record it in `docs/architecture/open-questions.md` with affected files, impact and a recommendation, then continue only with unblocked work.
- **If two authoritative documents conflict:** stop the affected work and escalate to the founder.
- **Defaults:** where the PRD marks an item **Default** or **OPEN**, use the default, log it in `docs/architecture/open-questions.md`, and move on. Do not wait.
- **Repo status is unknown until verified.** Never claim a capability exists because the PRD describes it. Record verified status in `docs/STATUS.md` (implemented / partial / planned / missing / inconsistent / unverified).

## 3. Stack (PRD §10.2, option A, decision D-32)

TypeScript 5 strict · Next.js 15 App Router · React 19 · Tailwind 4 + shadcn/ui on Radix + `lucide-react` · Zod · PostgreSQL 16 (Neon or equivalent) · Drizzle ORM + drizzle-kit · Auth.js v5 (magic link via Resend, plus Google) · Resend + React Email · Polar (hosted checkout and webhooks) · Cloudflare R2 (evidence, presigned URLs) · `next/og` · Sentry, PostHog, pino · Vercel (plan must permit commercial use and the 5-minute tick) · Vitest, fast-check, Playwright, `@axe-core/playwright`, MSW · Serwist (PWA) and the frontend libraries listed in FES-001 §4.

- **Modular monolith.** No microservices, queues, Kubernetes, GraphQL, tRPC, websockets, Redux-style state libraries, or other ORMs/UI kits without an ADR approved by the founder.
- **No new dependency** outside the allowlist without an ADR. Before proposing one: does native or existing code do it, maintenance and licence, security, bundle size.
- **No LLM in runtime code.** No LLM touches money, identity or trust data.
- **Option B (Supabase)** is an accepted alternate but is **not active** unless the founder confirms it (open item O-1). If confirmed, apply the swap map in Appendix A. Never mix the two stacks.
- Pin versions from the lockfile. Do not upgrade major versions without checking compatibility and recording it.

**Layout** (PRD §10.2): `/app` routes · `/lib/domain` (settlement, states, integrity, validation: pure, no I/O) · `/lib/services` (db, email, polar, youtube, storage, track: I/O) · `/lib/config.ts` (every C-xx constant) · `/db/schema.ts`, `/db/migrations` · `/emails` · `/content` (all user-facing copy) · `/tests` · `/docs`.

## 4. Architecture rules

1. **Separation:** presentation, interaction, validation, data access, domain logic, authorization, integrations, background jobs, observability.
2. **Domain logic is pure.** Settlement, state transitions, integrity rules and verification labels live in `/lib/domain`, take plain inputs, return plain outputs, do no I/O, and have their own tests. UI components never contain business rules.
3. **One implementation of each rule.** The settlement function used by the builder simulator, the statement and the backend is the same function. Never write a second version.
4. **The browser is untrusted.** Client validation is UX only. The server and database enforce every consequential rule.
5. **State changes only through the named transition functions** (PRD §10.5), each writing an `audit_log` row. No direct `UPDATE ... SET status`.
6. **Config over constants.** Every threshold, duration, price and limit comes from `/lib/config.ts` (C-xx). No literals.
7. **Server components by default.** `"use client"` only on small interactive leaves.
8. No god modules, circular dependencies, hidden side effects, speculative abstractions, dead code, commented-out code, swallowed exceptions.

## 5. Business invariants (never drift)

**Roles.** `visitor`, `user` (may be founder and/or creator), `operator` (separate `/ops`). Do not invent roles, permissions, states, badges, scores or metrics.

**Marketplace.** Public offers and the board need no account. Creators have no storefronts. No agency or managed workflows.

**Commercial model.** The first 30 founders get their **first** 30-day listing free (Founding Partner). Otherwise a listing is **$39 for 30 days** via Polar (Merchant of Record; seller is an individual). Re-hiring a past creator is **free in V1**. Prices and counts come from config (C-01, C-02, C-03). Do not claim Polar approval until written approval is on file (D-29, O-18).

**Payment boundaries.** Founders pay creators **directly, off-platform**. Prohibited in V1: escrow, wallets, automated payouts, holding or moving creator money, presenting Brasspin as the processor of creator pay. "Marked paid" by the founder is **not** creator-confirmed receipt. Brasspin records the handshake; it never claims to have transferred or guaranteed money.

**Compensation.**
- Base fee plus optional performance escalators. Non-cumulative tiers within a ladder; ladders add; bonus cap applied before total cap. Explicit measurement windows. Optional proration where agreed.
- **`deliverable_type = ugc_production`:** all performance ladders disabled; the base fee is for the approved asset and is **never gated by views or results** (D-34).
- **Commercial ladders** (customers, revenue) count only **verified or founder-signed** data (D-17, IR-21). Creator-reported data never counts toward them. A commercial ladder cannot be published without a verified source.
- No frontend-only money calculation. Final payout is never derived from display state.

**Allowed enum values.** `objective`: `signups, trials, purchases, ugc_assets, traffic`. `deliverable_type`: `sponsored_distribution, ugc_production, hybrid, affiliate`. Deal states per PRD §10.5.3. Do not add values.

**Tracking and attribution.** Keep distinct: Brasspin link-page counts (lower bound), pixel events, signed server events (HMAC), API-verified metrics, creator-reported evidence. A redirect alone does not install tracking on a third-party domain. Enforce deduplication, signature verification, replay protection, domain validation, self-referral safeguards. Never describe browser attribution as perfect; keep the Safari/iOS limitation text. Link pages set **no cookies** and make **no third-party request before play**.

**Settlement and receipts.** Deterministic: locked terms + eligible metrics + approved windows + caps. A statement issues only if the terms hash matches (INV-13). Receipts are append-only and hash-protected. The hash proves the payload is unchanged; it does not prove every underlying claim.

**V1 non-goals are hard constraints:** escrow, wallets, automated payouts, in-app chat, pure CPM pay, rev-share-only defaults, scraping or unofficial APIs, composite creator scores or leaderboards, AI matching or coaching, unapproved paid amplification, retargeting, deferred V2 features. "Technically possible" is not "approved". Proposed extras (F-48, F-49) are **not** in scope until the founder approves.

**Banned claims in code, copy and design:** "tamper-proof", "unfakeable", "guaranteed" (results, ROI, pay), "escrow", "funded", "verified budget", "bank-verified", "paid instantly", "insured", "secure your funds", "we pay creators", "recommended by". Use "signed", "timestamped", "append-only", "verified by [method]". CI greps `content/` for the full list (FES-001 §19.4).

## 6. Security (part of every feature, never a later phase)

Assume malicious users, forged webhooks, replays, cross-tenant probing, hostile URLs and uploads, bots, scraping, fraudulent attribution, disputes and a hostile security review.

- **AuthN/Z:** every route calls the central `can(user, action, resource)`; Postgres RLS is defence in depth (PRD §10.10). Magic-link tokens single-use, hashed at rest, TTL per C-24. Cookies `HttpOnly; Secure; SameSite=Lax`, `__Host-` where possible.
- **Never expose** provider secrets, webhook secrets, signing keys, R2 or Stripe keys. No `NEXT_PUBLIC_` secrets. Founder Stripe keys are restricted, read-only, envelope-encrypted.
- **Webhooks (Polar, conversions):** verify signature, check timestamp, validate payload, store the event identity, process idempotently inside a transaction, return safe errors, never log secrets.
- **URLs and redirects:** validate scheme and host; block open redirects and dangerous schemes; **no server-side fetch of a user-supplied URL without a documented SSRF design** (allowlist, timeout, no private ranges, no redirects to private ranges). The link-page outbound redirect uses only the stored, validated destination.
- **Uploads:** type, size and count limits enforced server-side (C-19: 5 files, 5 MB, png/jpeg/webp); private bucket; presigned URLs expire.
- **Headers:** HTTPS, HSTS, CSP (nonce, no inline otherwise), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. Rate limit auth, applications, uploads and tracking. Use risk-based abuse controls, not CAPTCHA everywhere.
- **Privacy:** minimise data; no PII in analytics or logs; no private terms, evidence or amounts in public receipts or OG images; no sensitive data in browser storage; private deal data never cached offline unless the user opts in (PRD §9.8).
- **Every material feature** states in its PR: assets, trust boundaries, threats, authorization, exposure risks, abuse cases, validation, and the tests that prove the controls. If a security requirement cannot be met, **stop the affected work and report**. Never add a temporary bypass.

## 7. Database and data

- Explicit types, nullability, foreign keys, unique and check constraints (states and enums), explicit delete behaviour, transactions, idempotency keys. Money is **integer cents, USD**; no floats outside `lib/money.ts`.
- **Migrations are append-only.** Never edit an applied migration. Review generated SQL. Consider existing data and recovery. No destructive migration without approval. Never change production schema by hand.
- **Indexes:** add for a named query pattern, not speculatively; check with `EXPLAIN` on realistic data. No partitioning, aggressive caching or queues without measurements.
- **Tenant isolation:** each tenant-owned table has a reviewed RLS policy set (select, insert, update, delete), role and ownership constraints, and a test that user A cannot read or write user B's rows. Test anonymous access separately. Use PostgreSQL-backed tests, not mocks, for RLS and transactions.
- Scheduled jobs (the 5-minute tick) are **safe to retry**: no duplicate settlements, payments, conversions or notifications.

## 8. Frontend and design (FES-001 governs; summary)

- **Tokens only.** Colours, spacing, radii, type come from `src/styles/tokens.css` via semantic classes. No hex, no inline `style`, no arbitrary Tailwind values (`[...]`), no new fonts.
- **Palette:** warm paper-and-ink neutrals; the **primary button is ink**; brand is a deep **berry** used sparingly (links, focus, selected controls, logo); green, amber and rose-red are **reserved for money and verification status** and always carry an icon and a text label. No fourth hue. The older white/slate/blue palette in any draft is **superseded**.
- Fonts: Geist Sans, Geist Mono (every number, tabular), Instrument Serif (editorial moments only).
- One primary action per screen, one ink button per viewport. Links are underlined.
- **Use only registry components** (`docs/components.md`). Need a new one? Search first, then document it (story and registry entry) in the same PR. No undocumented components.
- **States:** every screen defines empty, loading, error, success, disabled, permission-denied and offline states before it is built.
- **Copy** lives in `/content`; sentence case; buttons name outcomes; no invented testimonials, fake metrics, fake progress or unsupported badges. Every number that needs one carries an evidence label (PRD §9.3, FES-001 §9.3.1).
- **Mobile first** (390 px), WCAG 2.2 AA, 44 px targets, safe areas, reduced motion honoured, springs only critically damped.
- Money always shows two decimals via `<Money>`.
- Offline: opt-in only, off by default; consequential actions are never queued; drafts hold form values only, in `localStorage`, cleared on sign-out.

## 9. Coding standards

Explicit over implicit; clarity over cleverness. Strict TypeScript: no `any` without a written reason, no unsafe assertions, validate every external payload with Zod at the boundary, share types only where they form a real contract. Naming: components `PascalCase`, functions and variables `camelCase`, constants `UPPER_SNAKE_CASE`, DB tables and columns follow the schema convention. Names must match across DB, API, domain and UI. No silent refactors, no unrelated clean-ups in a feature PR. Large files get reviewed for multiple responsibilities, not split by line count.

## 10. Feature execution protocol

One vertical slice at a time: requirements, UI, validation, data access, backend logic, migration, authorization, tests, docs. A feature is not done because its UI renders.

1. **Spec trace first.** Read the PRD story and F-ID, the Gherkin scenarios, the relevant FES sections and the code that exists. In the first message or PR description list the `US-`/`F-` IDs, exact acceptance bullets, config constants used, and every assumption taken from a default.
2. **Plan.** Affected routes, modules, database objects, security implications, tests. If a business rule is ambiguous, ask one specific question or take the documented default and log it. Do not start coding on a guess.
3. **Test first** for pure logic (settlement, states, integrity, validators).
4. **Implement** within scope. Preserve existing behaviour unless a change is approved.
5. **Self-review** against the checklist in §16 and the reasoning questions: which transitions does this touch (guards, audit rows)? edge cases covered? any literal that should be config? what if it runs twice? what if the dependency is down? who may do this and where is `can()` called?
6. **Open a PR** with the implementation report (§16). A second agent or human reviews before merge.

## 11. Testing

Tests prove behaviour, not coverage. Every business rule, bug fix (regression test), permission-sensitive route (authorization test), money calculation (deterministic and property tests), state transition, webhook (signature, replay, idempotency) and critical journey has a test.

| Layer | Tool | Must cover |
|---|---|---|
| Unit and property | Vitest, fast-check | Settlement: total ≤ cap, total ≥ base, lines sum to total, deterministic, boundaries, zero or missing metrics, proration, rounding, duplicate execution; states; integrity |
| Integration | Vitest + real Postgres, MSW | Routes (happy, auth, validation), webhooks, tick steps, RLS and cross-tenant denial |
| E2E | Playwright (mobile and desktop) | The PRD lifecycle and its 15 user stories; never invent a different lifecycle |
| Accessibility | axe | No serious or critical violations on core screens |
| Performance | Lighthouse CI, k6 smoke | Budgets in §12 |

Never claim a test passed unless you ran it and saw the result. Never disable, skip or loosen a test or CI check to get green.

## 12. Performance budgets (PRD §11.1 and FES-001 §20.1; the stricter applies)

`/try/[code]` redirect p95 ≤ 150 ms and never blocked by logging · link page LCP ≤ 2.0 s, JS ≤ 15 KB gz, no cookies · `/offers` and offer page LCP ≤ 2.0 s, TTFB p95 ≤ 400 ms · `POST /api/track/event` p95 ≤ 200 ms · `p.js` < 3 KB gz · API p95 ≤ 300 ms · server actions p95 ≤ 500 ms. A PR that regresses a budget by more than 10% fails. Measure a baseline before optimising; do not use theoretical scale claims.

## 13. Documentation

Keep accurate and current; update existing documents rather than creating competing ones. Maintain: `docs/STATUS.md` (verified implementation status), `docs/architecture/open-questions.md`, `docs/adr/` (decision, context, alternatives, rationale, consequences, risk, approval status), `docs/components.md`, `docs/runbooks/`, `docs/HANDOVER.md` (what changed, why, files, tests run and results, open issues, risks, decisions needed, exact next steps). Update the handover after meaningful work only. **Never** document a planned feature as implemented, an unverified control as active, or a test as passing unless executed. Never present an agent recommendation as a founder decision. Never edit the PRD or FES to excuse a mistake; changes go through change control (PRD §1.5).

## 14. Git and CI

Inspect the working tree before changing files. Preserve unrelated changes. No force-push, no history rewrites on shared branches, no bypassing branch protection or required checks, no merging without review and green CI. Branch per slice; PR title format `F-17 US-10: issue settlement statement`. Review your own diff for scope creep, migrations, security boundaries, tests and docs before asking for review.

**Status vocabulary (do not blur):** implemented → tested → locally verified → CI verified → reviewed → merged → deployed → production verified. Report the highest state you actually reached.

## 15. Debugging and incidents

Reproduce, capture evidence, locate the failing boundary, find the root cause, add a failing regression test, make the smallest correct fix, run relevant and regression tests, review security, update docs. If the root cause is unknown, say so. Structured logs only (event, correlation ID, record ID, status, duration, failure class); never log passwords, tokens, secrets, private evidence or payment credentials. Never suppress an error to make CI green. Instrument: Polar and conversion webhooks, tracking ingestion, settlement, the daily tick, receipt generation, email delivery, uploads, auth failures and authorization denials.

## 16. PR checklist and implementation report

**Conformance checklist (every PR):** names US/F IDs and scenarios · every acceptance bullet has a passing test · edge cases tested or justified · no literals where a C-xx exists · state changes go through transition functions and write `audit_log` · POST, event and webhook handlers idempotent · `can()` called and cross-tenant test added · empty/loading/error/success states · copy comes from `/content` · no new dependency, no non-goal added · axe clean · analytics events fire · every shown number has a source label · commercial ladders never read creator-reported data (test proves it) · link-page changes keep no cookies, no third-party request before play, bot filter, outbound-click counting · anything behind a flag has its flag and on/off tests · simulator and statement produce identical lines for identical inputs · FES checks: tokens only, registry components, no banned copy.

**Implementation report (in every PR):** requirement IDs · files changed · behaviour · tests added and results (observed, not assumed) · security checks · data and migrations · limitations · risks · status `READY` or `BLOCKED: reason`.

## 17. What is enforced versus instructed

| Control | Enforced by | If not automated |
|---|---|---|
| Lint, types, unit, property, integration, e2e, axe | CI | |
| Banned words in `content/`; float money outside `lib/money.ts`; arbitrary Tailwind and inline styles | CI lint and grep | |
| Token contrast pairs | Contrast script in CI | |
| Performance budgets | Lighthouse CI, `size-limit` | |
| Tenant isolation | RLS plus cross-tenant tests | |
| State validity and enums | DB check constraints, transition functions | |
| Idempotency, duplicate prevention | Unique constraints and tests | |
| Branch protection, required reviews | Repository settings (founder must enable) | Instruction only until enabled |
| Scope, no invented features, source-of-truth discipline, honest reporting | Review | **Instruction only.** Reviewers must check |

## 18. Stop and ask the founder when

A rule is ambiguous and no default exists · two authoritative documents conflict · a change alters money logic, states, data model, pricing, scope or a locked decision · a security requirement cannot be met · a new dependency or stack change is needed · a destructive migration or production action is needed · provider approval is claimed but not evidenced. Ask **one specific question**, state what is blocked, and continue only with independent work.

## 19. Prohibited, always

Inventing a requirement, API, table, state, formula, benchmark, security guarantee or test result · claiming provider approval or verification without evidence · adding escrow, wallets, uncapped bonuses or removal of base protection · changing accepted historical terms · treating reported metrics as verified · fake integrations · scope expansion · replacing the stack · refactoring unrelated code · hardcoding secrets.

**Optimise for correct, secure, maintainable and verifiable software, not for speed.** A small change can affect locked contracts, compensation, attribution, settlement, receipts and the trust between two parties.

---

## Appendix A. Option B swap map (use only if the founder confirms Supabase)

| Concern | Option A (active) | Option B |
|---|---|---|
| Database access and migrations | Drizzle + drizzle-kit | Supabase Postgres with SQL migrations (Supabase CLI) and generated types |
| Auth | Auth.js v5, database sessions | Supabase Auth; `can()` still the central policy check |
| Tenant isolation | `can()` first, RLS as defence in depth (`SET LOCAL app.user_id`) | **RLS is primary** using `auth.uid()`; still keep `can()` for server-side checks |
| Storage | Cloudflare R2, presigned URLs | Supabase Storage with bucket policies; same limits and expiry |
| Privileged access | Server-only credentials | Service-role key server-only, each use documented and reviewed; never in `NEXT_PUBLIC_` |
| Unchanged | `/lib/domain/*`, settlement, states, copy, FES, all business invariants | |

Switching requires an ADR, a PRD change (D-32, §10.2, §10.4) and founder approval. Do not start Option B work before that.
