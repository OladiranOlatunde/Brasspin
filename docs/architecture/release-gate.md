# Release gate: 15 December 2026 soft launch

**Status:** Proposed (Architect). Written 4 December 2026 against `origin/main`.
**Sources:** PRD Appendix I (launch readiness), PRD §14.3 (Gate A, launch-announcement gate), founder rulings R1–R31 (ADR-002..033), QA review findings F-01..F-05, `docs/STATUS.md`.

This is a checklist, not a plan. A row is ticked only when the evidence column names something that exists. Nothing here changes scope, money logic or any locked decision.

## How to read it

- **Owner** is the lane accountable for getting the item to done: Founder, Backend, Frontend, QA, Architect, Content, Designer. It is not who merges (the founder merges everything).
- **State** uses only these values, taken from the repository on 4 December 2026:
  - **On main**: code or doc exists on `origin/main`.
  - **PR open**: exists on an open PR, not on main.
  - **Stacked only**: merged into a non-`main` branch, so it is *not* on main (see §1).
  - **No code**: nothing found on main or in any branch checked.
  - **Founder**: a decision, approval or external action only the founder can take.
  - **Unverified**: code exists but the check was never run (for example SQL never run against Postgres).
- **Blocker** means the soft launch cannot go ahead with the row unticked. "May follow" is only used where PRD Appendix I says so.
- Evidence is the file or PR. If a claim is not backed by one, the state is *No code* or *Unverified*, never *On main*.

## 1. Where the code actually is (read this first)

Evidence from `git ls-tree origin/main` on 4 December 2026:

| Area | On `origin/main` |
|---|---|
| API routes | `auth/[...nextauth]`, `offers`, `offers/[offerRef]`, `offers/[offerRef]/publish`, `startups/me` |
| Settlement engine | `src/server/domain/settlement/*` (pure, tested) |
| Tracking | `/try/[code]` route and `go/` |
| Not found on main | applications, accept, decline, deals, deliverables, webhooks, tick/cron, pixel/events ingest, Polar, Resend, admin, receipts, `.env.example` |

PR #46 (applications, accept, decline) shows **merged**, but its base was `backend/startups-api`, not `main`. `origin/backend/startups-api` is not an ancestor of `origin/main` and differs from it by 166 files, so it is **stacked only** and badly stale. This is the same trap as PRs #21/#28 earlier. Fix: a PR from the top of the stack to `main` after merging `main` into it. Until that happens, "application, accept and decline work" is **not true on main**.

With 11 days to 15 December, the realistic risk is not polish. It is that the deal lifecycle, event ingest and settlement wiring do not exist on `main` yet. §11 sets out how the full scope is delivered.

## 2. Gates restated

| Gate | Date | Condition | Owner |
|---|---|---|---|
| Gate A | 29 Dec 2026 | ≥15 founders, ≥10 offers, ≥25 applications (PRD §14.3) | Founder |
| Soft launch | 15 Dec 2026 (target) | Every **Blocker** row below ticked, no unresolved critical security issue | Founder (call), Architect (this list) |
| Launch announcement | after soft launch | ≥10 genuine Founding Partner offers live; pixel path verified on a live external domain | Founder |

The announcement gate is deliberately later than the soft launch. Soft launch means invited users, no public announcement.

## 3. Product

| # | Item (PRD Appendix I) | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| P-01 | Anonymous offer browsing; paused, filled, expired never shown as open | Frontend | Unverified | Board UI not confirmed on main; no list endpoint found in `api/v1` | Yes |
| P-02 | Founder registers as individual; email verified before publishing | Backend | Stacked only / PR open | Auth.js on main; verification gate not evidenced. PR #48 touches auth | Yes |
| P-03 | Offer builder, templates, Hook & Proof Vault, fit check; authority acknowledgement required to publish | Frontend + Backend | Partial | Offers CRUD and publish on main. Builder UI, vault and fit check not confirmed | Yes (builder, authority ack); vault may follow |
| P-04 | Multi-slot offers; atomic slot locking proven by two simultaneous accepts | Backend + QA | Stacked only | Accept lives in #46's stack. Concurrency test needs real Postgres (`*.db.test.ts`, CI `db` job) | Yes |
| P-05 | Apply, accept, terms confirmation, 72 h expiry | Backend | Stacked only | #46 (apply/accept/decline). Terms confirmation (F-47) and the 72 h expiry job: no code | Yes |
| P-06 | Deliverables, drafts, revisions, extension requests, post logging | Backend | No code | No deliverables routes on main | Yes |
| P-07 | Link page works on mobile; outbound click gets its own click token; direct mode | Frontend + Backend | Partial | `/try/[code]` and `go/` on main. R20 wrapper page not built; lane conflict open (see OQ list) | Yes |
| P-08 | Escalators non-stacking, capped, base protected; UGC has no ladders | Backend | On main (pure logic) | Settlement engine + `validateTerms`. R30 stricter `validateTerms` must be live before any offer publishes | Yes |
| P-09 | Conversion, customer, revenue ladders cannot publish without a verified source | Backend | Unverified | QA F-01: `commercial_source` is unverified at publish | Yes |
| P-10 | Measurement window, late-event grace, evidence labels | Backend | On main (pure logic) | Engine only; not wired to ingest | Yes |
| P-11 | Batch proration (6 of 10 → 60% of base) | Backend | On main (pure logic) | Settlement worked examples | Yes |
| P-12 | Results page separates the six levels; event log matches statement | Frontend + Backend | No code | No results route found | Yes |
| P-13 | Payment handshake: founder declaration vs creator confirmation | Backend + Frontend | No code | No route found | Yes |
| P-14 | Rebooking free and private; expired rights not copied | Backend | No code | — | May follow |
| P-15 | Digest and tier-unlock emails send once | Backend | No code | No Resend integration on main | May follow (digest); unlock email Yes if escalators ship |

## 4. Money and settlement (§10.7 is the only implementation)

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| M-01 | Settlement invariants INV-01..13 pass; terms-hash mismatch blocks settlement | QA | On main | Invariant and settlement tests under `tests/` and `src/server/domain/settlement` | Yes |
| M-02 | All money is integer cents; no float math outside the exempt zones | QA | On main | `tests/invariants/float-money.test.ts`; ESLint selectors are in PR #34 (not yet on main) | Yes |
| M-03 | Terms hash computed from canonical JSON; version fixed | Architect + Backend | No code | OQ-62 approved 4 Dec: freeze rules, fixed test vectors, store `canon_version`. Code not written | Yes |
| M-04 | Infinity / out-of-range metric inputs rejected | Backend | Founder | OQ-63 unresolved | Yes |
| M-05 | No escrow, wallet, payout or scoring wording or logic (K3) | QA | On main | `tests/invariants/k3-terminology.test.ts` | Yes |
| M-06 | Reversals / integrity correction rule decided | Founder | Founder | OQ-59 | Yes |

## 5. Data model

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| D-01 | R3 offers nullable-while-draft + `offers_published_complete_check` | Backend | No code | Pending migration (data-model sync PR #54 §13) | Yes |
| D-02 | R9 `deals.status` default `awaiting_confirmation`, disputed exits | Backend | No code | Pending migration | Yes |
| D-03 | R15 `rate_limit_counters` table | Backend | No code | Pending migration | Yes |
| D-04 | Auth.js tables documented and migrated | Backend | On main / doc in PR #54 | Doc only until #54 merges | Yes |
| D-05 | SQL for #39, #44, #46 actually run against Postgres | QA | Unverified | Never executed. CI `db` job exists (PR #51, merged) but covers only the `*.db.test.ts` that exist | Yes |
| D-06 | DB roles, grants, row-level security | Backend + Architect | No code | None on main | Yes |
| D-07 | Migrations reviewed as non-destructive and reversible plan | Architect | Founder | Needs founder sign-off per CLAUDE.md §4 | Yes |

## 6. Commercial and legal

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| L-01 | Written Polar approval for the exact model (D-29, R28), or approved fallback | Founder | Founder | Not in repo. OQ-57 wording also open | Yes |
| L-02 | Seller-of-record responsibilities written; accountant consulted (O-7) | Founder | Founder | — | Yes |
| L-03 | Founder and creator terms, privacy notice, content rules published (O-9, O-21) | Founder + Content | Founder | Counsel review not evidenced | Yes |
| L-04 | Pixel consent guidance reviewed (O-6); wrapper sets no cookies | Content + QA | Unverified | No cookie test found | Yes |
| L-05 | Sponsorship disclosure clear in brief and kit | Content | No code | — | Yes |
| L-06 | Rights, cancellation, direct-payment responsibility stated plainly | Content | Founder | — | Yes |
| L-07 | Equity-discussion label stays off (O-12) | Backend | Unverified | Confirm flag default is off | Yes |
| L-08 | T19 off (R27) | Backend | Unverified | Confirm flag default is off | Yes |

## 7. Security and reliability

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| S-01 | Cross-tenant tests for every route | QA | Partial | Exist for routes on main; each new route needs its own | Yes |
| S-02 | HMAC signature, replay and domain-check tests | Backend + QA | No code | No event ingest on main | Yes |
| S-03 | Duplicate events do not count twice | Backend | No code | — | Yes |
| S-04 | Unsafe redirect destinations blocked; no server-side fetch of user URLs without the SSRF design | Backend + QA | Partial | QA F-04. `/try` redirect validation on main; confirm coverage | Yes |
| S-05 | Security headers: HSTS, nosniff, Referrer-Policy, `frame-ancestors`, report-only CSP | Backend | PR open | #34. QA F-03: `Permissions-Policy` still open (`it.fails` pin) | Yes |
| S-06 | CSRF: Origin / Sec-Fetch-Site checks (R25) and Idempotency-Key on mutations | Backend | PR open | #48 partial. OQ-60 and OQ-56 approved 4 Dec; shared check and key handling not built | Yes |
| S-07 | Rate limiting in production | Backend | PR open | #48 is in-memory, not production-ready. Needs the `rate_limit_counters` table (D-03) | Yes |
| S-08 | Suspended users cannot keep sessions | Backend | Unverified | QA F-02 | Yes |
| S-09 | `commercial_source` verified before publish | Backend | Unverified | QA F-01 (same as P-09) | Yes |
| S-10 | Signed `returnTo` | Backend | Founder | OQ-61 | May follow |
| S-11 | Receipt privacy tests | QA | No code | No receipts route | Yes |
| S-12 | Admin actions write audit rows | Backend | No code | No admin routes | Yes |
| S-13 | Backups restored in a drill (RPO 24 h, RTO 8 h) | Founder + Backend | Founder | Depends on hosting choice (H-01) | Yes |
| S-14 | Alerts fire with severity, correlation id and safe next action | Backend | No code | — | Yes |
| S-15 | No unresolved critical security issue | QA | Founder | QA to sign off on the list at the freeze | Yes |
| S-16 | Secrets: no server secret in client code; `.env.example` exists and lists every variable | Backend | No code | `.env.example` missing from main | Yes |

## 8. Performance, hosting and operations

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| H-01 | Hosting decision (ADR-033, OQ-64). **Founder rejected Option A (Vercel Pro) on cost; a zero-cost plan is needed.** | Architect + Founder | Founder | Replacement option must be researched and verified against vendor pages. Vercel Hobby is non-commercial per its terms and limits cron to daily, so it is a risk, not an answer. Needs an ADR-033 revision | Yes |
| H-02 | `/try/[code]` p95 ≤ 150 ms under a k6 run against the chosen hosting | QA | No code | Not measured. Neon scale-to-zero cold start is the known risk | Yes |
| H-03 | Cron for expiry and tick runs at the required frequency (Hobby is daily only) | Backend | No code | No tick route on main | Yes |
| H-04 | Lighthouse budgets met on board and offer page (LCP ≤ 2.0 s, PRD governs) | Frontend + QA | Unverified | `pnpm lhci` not run in this review | Yes |
| H-05 | Accessibility (axe) clean on touched screens | QA | Unverified | — | Yes |
| H-06 | CI green on `main` (lint, typecheck, unit, DB job) | QA | On main | Verified after PR #42. Re-check at freeze | Yes |

## 9. Marketplace (announcement gate and soft-launch content)

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| K-01 | ≥10 genuine Founding Partner offers live | Founder | Founder | Not a code task | Announcement gate |
| K-02 | Initial creators recruited; applications relevant | Founder | Founder | — | Soft launch |
| K-03 | Seeded drafts and wrapper previews sent to the 15 targets (F-34); cap per OQ-58 | Founder + Content | Founder | OQ-58 cap unresolved | Soft launch |
| K-04 | First campaigns complete without routine operator intervention | Backend + Founder | No code | Needs P-05, P-06, P-13 and ingest | Soft launch |
| K-05 | North star and supporting metrics instrumented (§14) | Backend | No code | — | Soft launch |
| K-06 | Launch demo is a real complete journey; no instant-payment claim | Founder + Content | Founder | Demo cannot be real until K-04 | Announcement gate |
| K-07 | Pixel path verified on a live external domain | QA + Founder | No code | Needs S-02 and the pixel script | Announcement gate |

## 10. Process and documentation gates

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| G-01 | PRD v1.4 change control merged (PR #53) and rulings ADR-018..032 merged (PR #52) | Founder | PR open | Both open | Yes |
| G-02 | Data-model, folder-structure and hosting docs merged (#54, #55, #56) | Founder | PR open | Docs only; no runtime effect | No |
| G-03 | PR #34 (headers + ESLint) and #48 (auth guards) merged; `next.config.ts` conflict between them resolved by whichever merges second | Founder + Backend | PR open | Both edit `next.config.ts` | Yes |
| G-04 | `docs/STATUS.md` matches this list at freeze | Architect | No code | Update at freeze | Yes |
| G-05 | R20 wrapper page lane conflict ruled: frontend builds the page, but `src/app/try/**` is backend-owned in `docs/LANES.md` | Founder | Founder | One-line lane change or an explicit exception | Yes |

## 11. Plan to deliver the full scope

**Founder ruling (4 December 2026): no feature is cut or deferred.** The whole PRD scope ships. The earlier draft of this section offered a "narrow the soft launch" option; the founder rejected it and it is removed. No row in this document is downgraded to "may follow" on schedule grounds; the "may follow" marks that remain are the ones PRD Appendix I itself already carries.

Where the code is today (evidence in §1):

- **Done on main:** settlement engine and invariants, offers create/publish, `/try` redirect, CI.
- **Built but not on main:** applications API (stacked, stale), headers + lint (#34), auth guards (#48).
- **Not started or not found:** deliverables, payment handshake, results page, event ingest and HMAC, cron, receipts, admin audit, email, alerts, `.env.example`, the three pending migrations, the wrapper page.
- **Only the founder can unblock:** Polar approval, legal pages, hosting, backups drill, OQ-57/58/59/61/63, R20 lane ruling.

Delivery approach: five lanes (Backend, Frontend, QA, Architect, Content) run in parallel against the full row list. The date is set by the last Blocker row, not by cutting rows. The repository evidence says the critical path is Backend, because deals, ingest, cron and migrations all sit on it. So the work is sequenced to remove Backend's dependencies first:

1. Repair the stack: merge `main` into `backend/startups-api`, then PR to `main`. Review the diff to confirm it only adds (Backend, QA, Founder).
2. Land the migrations R3, R9, R15 and run the SQL for #39, #44 and #46 in the CI `db` job (Backend, QA).
3. Land the shared mutation check (Origin/Sec-Fetch-Site, OQ-60), Idempotency-Key (OQ-56) and canonical JSON with `canon_version` (OQ-62). All three are approved; each unblocks several routes (Backend).
4. In parallel, with no Backend dependency: Frontend builds board, builder, wrapper and results screens against the FES-001 states; Content writes terms, privacy, content rules and the Polar request; QA writes cross-tenant, HMAC and k6 tests ahead of the routes; Architect keeps this list and STATUS current.
5. Then deliverables, payment handshake, results, ingest, cron, receipts, admin audit, email, alerts.

Honest risk: this is more work than the 15 December date allows at the current state. Cutting scope is not the answer; the options are a later date for the last blocker rows, or more parallel capacity on the Backend critical path. That is a founder call and is not made here.

## 12. Freeze procedure

At freeze (proposed: 12 December 2026), the Architect re-runs the evidence checks in §1, updates every State cell from the repository, and the QA lane signs S-15. Any row still *No code* or *Unverified* with Blocker = Yes is reported to the founder as a launch blocker, not downgraded.
