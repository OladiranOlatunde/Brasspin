# Release gate: 15 December 2026 soft launch

**Status:** Proposed (Architect). First written 4 December 2026. **State cells refreshed 5 December 2026** against `origin/main` at **fd538cb** (CI on that commit: success) and the open pull requests as listed by `gh pr list` that evening. An earlier refresh that day used `5b58728`; main then took 27 commits (PRs #56, #63, #93, #94 and #97 merged at about 21:15Z) and every cell those PRs touch was re-checked here.
**Sources:** PRD Appendix I (launch readiness), PRD §14.3 (Gate A, launch-announcement gate), founder rulings R1 to R31 (ADR-002 to ADR-032), founder decisions of 5 December 2026 (ADR-033 to ADR-036, all Proposed), QA review findings F-01 to F-05.

This is a checklist, not a plan. A row is ticked only when the evidence column names something that exists. Nothing here changes scope, money logic or any locked decision.

## How to read it

- **Owner** is the lane accountable for getting the item to done: Founder, Backend, Frontend, QA, Architect, Content, Designer. It is not who merges (the founder merges everything).
- **State** uses only these values, taken from the repository on 5 December 2026:
  - **On main**: code or doc exists on `origin/main`.
  - **PR open**: exists on an open PR whose base is `main`, not on main yet.
  - **Stacked only**: exists on a branch that is not an ancestor of `main`. This includes a PR that shows "merged" but whose base was another branch (see section 1). It is **not** on main.
  - **No code**: nothing found on main or in any open branch checked.
  - **Founder**: a decision, approval or external action only the founder can take.
  - **Unverified**: code exists but the check was never run, or the claim could not be confirmed from the repository.
- **Blocker** means the soft launch cannot go ahead with the row unticked. "May follow" is only used where PRD Appendix I says so.
- Evidence is the file or PR. If a claim is not backed by one, the state is *No code* or *Unverified*, never *On main*.
- "CI red" below means the `checks` job (lint, typecheck, unit tests, build) or the `db` job (real Postgres tests) failed on that PR when read.

## 1. Where the code actually is (read this first)

Evidence from `origin/main` (fd538cb), `git merge-base --is-ancestor`, and `gh pr list`, 5 December 2026.

| Area | On `origin/main` |
|---|---|
| API routes | `auth/[...nextauth]`, `offers` (create, list), `offers/[offerRef]` (read), `offers/[offerRef]/publish`, `offers/[offerRef]/applications` (apply), `applications/[id]/accept`, `applications/[id]/decline`, `startups/me` |
| Settlement | `src/server/domain/settlement/*` (pure, tested), `validateTerms` with non-decreasing tier amounts (R10), metric guards (R19) |
| Tracking | `/try/[code]`, `/try/[code]/go`, the wrapper page and the 302 to `/try/{code}/link` for wrapper links (R20, PRs #76 and #90) |
| Database | Migrations 0000 to 0005 (core schema, Auth.js tables, R3/R9/R15, role grants, angle index); real-Postgres tests in the CI `db` job (PR #85) |
| Security | Origin and Sec-Fetch-Site checks and signed `returnTo` (PR #81), Postgres sign-in rate limit (PR #78), security headers and money lint selectors (PR #34) |
| Frontend | Statement and pre-acknowledgement revision screens (#93) with `src/lib/money.ts` exact-cents helpers and tests; dispute exits and receipt preview (#94); the a11y heading fixes and their tests (#97). All on sample data: no results, statement or receipt API is called |
| Ops and docs | `.env.example` (#63, from the environment contract); PRD v1.4, ADR-001 to ADR-033, data model, folder structure, `docs/HANDOVER.md`, `docs/OPEN_QUESTIONS.md` pointer |
| **Not found on main** | `Idempotency-Key` handling, `canon_version`, deal confirm (F-47), deliverables routes, tick and cron, event ingest and HMAC, Polar, outbox sending, receipts route, admin, board and application feature flags, invites, passes, sitemap/robots/manifest, alerts, `docs/STATUS.md` |

### The stacked-merge trap, again (backend)

This is the same failure as PR #46 and PRs #21 and #28 before it, and it is live now.

- **PR #91** (Idempotency-Key on publish and accept) still shows **MERGED**. Its base was `backend/apply-fields`, and `origin/backend/apply-fields` is **not** an ancestor of `main` (3 commits not on main). `Idempotency-Key` appears in no file under `src/` on main. It is **not on main**.
- **PRs #111 and #115** both say they land idempotency and `canon_version` on main. Their trees are **still identical** (`git diff` between the two branch tips is empty). #111 is green and mergeable; #115 is a draft. Merge one and close the other.
- **PRs #106, #108, #109, #110 and #117** have bases that are branches (`backend/canon-version`, `backend/confirm-terms`, `backend/tick`, `backend/deliverables`, `backend/extension-requests`). Merging them in order lands code on those branches, **not on main**. #108 currently reports **CONFLICTING** with `backend/confirm-terms`; the rest are mergeable. The tip, `backend/extension-requests`, has 7 commits not on main, and `backend/youtube-live-check` has 8. PR #92 is no longer open. GitHub retargets a stacked PR to `main` only when its base branch is deleted after the merge; whether that happens here is unverified.
- **What to do:** merge #111 (or #115) to main; retarget the next PR (#106) to `main`; merge; repeat down the stack, one at a time, checking `git merge-base --is-ancestor <branch> origin/main` after each. Resolve #108's conflict first, or it blocks the rest. Without this, confirm, tick, deliverables and the YouTube check are not on main on 15 December.

### What the open frontend, design and QA PRs are

The frontend sample-data PRs turned green while main took these merges: #95, #98 and #100 to #105 now pass `checks` and `db`; #96 and #99 conflict with main. #93, #94 and #97 are merged (see the table above). The founder noted that lint was never run locally, so green CI is the only evidence. None of the remaining PRs touches the server, so none adds backend behaviour.

Two PRs opened after the first refresh carry the 5 December decisions into their lanes and need reading alongside ADR-034 and ADR-035: **#119** (`designer/pricing-and-invite`, Designer/Content, draft) and **#122** (`qa/design-review`, QA, draft, a founder-decision queue A to F). Neither is reviewed here.

With 10 days to 15 December, the realistic risk is still not polish. It is that the deal lifecycle, event ingest and settlement wiring are not on `main`, and that **with the board and the application queue off by default (ADR-036), the only way to start a deal is invite-first (ADR-034), which has no code yet.**

## 2. Gates restated

| Gate | Date | Condition | Owner |
|---|---|---|---|
| Gate A | 29 Dec 2026 | ≥15 founders, ≥10 offers, ≥25 applications (PRD §14.3). With applications off by default, the founder must restate this gate (open: not decided) | Founder |
| Soft launch | 15 Dec 2026 | Every **Blocker** row below ticked, no unresolved critical security issue | Founder (call), Architect (this list) |
| Launch announcement | after soft launch | ≥10 genuine Founding Partner offers live; pixel path verified on a live external domain | Founder |

The announcement gate is deliberately later than the soft launch. Soft launch means invited users, no public announcement. Founding Partner now means a Founding Annual Pass holder if ADR-035 is approved (OQ-73).

## 3. Product

| # | Item (PRD Appendix I) | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| P-01 | Anonymous offer browsing; paused, filled, expired never shown as open | Frontend | On main (sample data) | `(public)/offers` pages use sample offers; PR #98 wires them to the API (green, open). **Founder decision 2: the board is hidden at launch (ADR-036)** | **No** while the board is off. Yes if the founder turns it on |
| P-02 | Founder registers as individual; email verified before publishing | Backend | Unverified | Auth.js on main. PR #48 (green) adds `src/auth/guard`, `src/middleware.ts`; whether publish requires a verified email was not confirmed | Yes |
| P-03 | Offer builder, templates, Hook & Proof Vault, fit check; authority acknowledgement required to publish | Frontend + Backend | Partial | Offers create and publish on main. Builder UI on main; vault, fit check and the authority acknowledgement not confirmed | Yes (builder, authority ack); vault may follow |
| P-04 | Multi-slot offers; atomic slot locking proven by two simultaneous accepts | Backend + QA | **On main** | Race test in `src/server/applications/repository.db.test.ts`; CI `db` job green on #85 and on main | Yes (met) |
| P-05 | Apply, accept, terms confirmation, 72 h expiry | Backend | Partial | Apply, accept, decline on main (#72). **Confirm and 72 h expiry: Stacked only** (#106, #108). **Invite-first path: No code** (ADR-034, PR #112) | Yes |
| P-06 | Deliverables, drafts, revisions, extension requests, post logging | Backend | **Stacked only** | Routes in #109, #110; YouTube post check in #117. None on main. Deliverable screens are on main on sample data (#79) | Yes |
| P-07 | Link page works on mobile; outbound click gets its own click token; direct mode | Frontend + Backend | **On main** | `/try/[code]`, `/go`, wrapper page, wrapper redirect (R20) | Yes (met, p95 unmeasured: H-02) |
| P-08 | Escalators non-stacking, capped, base protected; UGC has no ladders | Backend | **On main** (pure logic) | Settlement engine and `validateTerms` including R10 | Yes (met) |
| P-09 | Conversion, customer, revenue ladders cannot publish without a verified source | Backend | Unverified | QA F-01. PR #48 changes `offers/service.ts` and `offer-input.ts`; whether it closes F-01 was not read | Yes |
| P-10 | Measurement window, late-event grace, evidence labels | Backend | On main (pure logic) | Engine only; not wired to ingest | Yes |
| P-11 | Batch proration (6 of 10 → 60% of base) | Backend | On main (pure logic) | Settlement worked examples | Yes |
| P-12 | Results page separates the six levels; event log matches statement | Frontend + Backend | PR open (UI only) | #100 (green, sample data). No results API | Yes |
| P-13 | Payment handshake: founder declaration vs creator confirmation | Backend + Frontend | **On main (UI only)** | Statement and dispute screens from #93 and #94 are merged, on sample data; #101 adds the handshake UI and is green. **No backend route** | Yes |
| P-14 | Rebooking free and private; expired rights not copied | Backend | PR open (UI only) | #103 (green). No backend. The rebook path shares the `invited` state with ADR-034 | May follow |
| P-15 | Digest and tier-unlock emails send once | Backend | PR open (templates only) | #64 templates (draft, green, now mergeable). No outbox sender | May follow (digest); unlock email Yes if escalators ship |

## 4. Money and settlement (§10.7 is the only implementation)

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| M-01 | Settlement invariants INV-01..13 pass; terms-hash mismatch blocks settlement | QA | **On main** | `tests/invariants`, `tests/settlement`, `src/server/domain/settlement/settlement.test.ts`; main CI green. QA PR #86 (green, open) adds R10 and R19 cases | Yes (met) |
| M-02 | All money is integer cents; no float math outside the exempt zones | QA | **On main** | `tests/invariants/float-money.test.ts`; ESLint money selectors in `eslint.config.mjs` (#34) | Yes (met) |
| M-03 | Terms hash computed from canonical JSON; version fixed | Architect + Backend | Founder decided; code Stacked only | R18 (ADR-019) decided. `canon_version` column is in #111 and #115, not on main | Yes |
| M-04 | Infinity / out-of-range metric inputs rejected | Backend | **On main** | R19 (ADR-020): `metrics.ts` rejects non-integer, negative and NaN; `guard.ts` rejects unsafe integers | Yes (met) |
| M-05 | No escrow, wallet, payout or scoring wording or logic (K3) | QA | **On main** | `tests/invariants/k3-terminology.test.ts` | Yes (met) |
| M-06 | Reversals / integrity correction rule decided | Founder | Founder decided; code No code | R29 (ADR-030): no founder revision after acknowledgement; integrity correction only | Yes |

## 5. Data model

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| D-01 | R3 offers nullable-while-draft + `offers_published_complete_check` | Backend | **On main** | `drizzle/0003_rulings_r3_r9_r15.sql` (#77) | Yes (met) |
| D-02 | R9 `deals.status` default `awaiting_confirmation`, disputed exits | Backend | Partial | Default set in 0003. The `disputed` exit transitions are not in `deal.ts` | Yes |
| D-03 | R15 `rate_limit_counters` table | Backend | **On main** | 0003; used by the sign-in limiter (#78) | Yes (met) |
| D-04 | Auth.js tables documented and migrated | Backend | **On main** | `0002_auth_adapter.sql`; data model §4.34 to §4.36 | Yes (met) |
| D-05 | SQL for the migrations and repositories run against Postgres | QA | **On main** | CI `db` job runs `*.db.test.ts` and `tests/db` against real Postgres (#85, #89). Covers what exists; not the stack | Yes (met for main) |
| D-06 | DB roles, grants, row-level security | Backend + Architect | Partial | `0004_app_role_grants.sql` on main. **Row-level security: not enabled** (OQ-49 open) | Yes |
| D-07 | Migrations reviewed as non-destructive and reversible plan | Architect | Founder | Needs founder sign-off per CLAUDE.md §4. Pending migrations: 0006 `idempotency_keys` and 0007 `canon_version` (#111/#115); invites, passes and `deals.creator_id` (ADR-034, ADR-035) not written | Yes |

## 6. Commercial and legal

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| L-01 | Written Polar approval for the exact model (D-29, R28), or approved fallback | Founder | Founder | Not in repo. The product is now two passes, not a $39 listing (ADR-035); the request wording needs updating. OQ-57 | Yes |
| L-02 | Seller-of-record responsibilities written; accountant consulted (O-7) | Founder | Founder | — | Yes |
| L-03 | Founder and creator terms, privacy notice, content rules published (O-9, O-21) | Founder + Content | Founder | Counsel review not evidenced. Refund, support and suspension text is draft (ADR-017) | Yes |
| L-04 | Pixel consent guidance reviewed (O-6); wrapper sets no cookies | Content + QA | Unverified | No cookie test found | Yes |
| L-05 | Sponsorship disclosure clear in brief and kit | Content | No code | — | Yes |
| L-06 | Rights, cancellation, direct-payment responsibility stated plainly | Content | Founder | — | Yes |
| L-07 | Equity-discussion label stays off (O-12) | Backend | Unverified | Confirm flag default is off | Yes |
| L-08 | T19 off (R27) | Backend | Unverified | The tick is Stacked only (#108); confirm there | Yes |

## 7. Security and reliability

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| S-01 | Cross-tenant tests for every route | QA | Partial | Exist for routes on main; each new route needs its own. `tests/db` covers applications (#89) | Yes |
| S-02 | HMAC signature, replay and domain-check tests | Backend + QA | No code | No event ingest route on main | Yes |
| S-03 | Duplicate events do not count twice | Backend | No code | — | Yes |
| S-04 | Unsafe redirect destinations blocked; no server-side fetch of user URLs without the SSRF design | Backend + QA | Partial | QA F-04. Redirect validation on main; QA PR #87 (URL canonicalization cases) is green and open; #48 | Yes |
| S-05 | Security headers: HSTS, nosniff, Referrer-Policy, `frame-ancestors`, report-only CSP | Backend | **On main** (except one) | `next.config.ts` (#34). **`Permissions-Policy` is not on main**: PR #107 (draft, green) | Yes |
| S-06 | CSRF: Origin / Sec-Fetch-Site checks (R25) and Idempotency-Key on mutations | Backend | Split | **CSRF: On main** (#81). **Idempotency-Key: Stacked only** (#91; recovery in #111/#115, green) | Yes |
| S-07 | Rate limiting in production | Backend | Partial | Sign-in: On main (#78, Postgres counter). 20 applications per user per day: #83 (green). Public pages and ingest: #107 (partial, draft) and No code | Yes |
| S-08 | Suspended users cannot keep sessions | Backend | Unverified | QA F-02. #48 changes `src/auth/guard.ts`; not confirmed to close it | Yes |
| S-09 | `commercial_source` verified before publish | Backend | Unverified | Same as P-09 | Yes |
| S-10 | Signed `returnTo` | Backend | **On main** | #81, ADR-025 | May follow (met) |
| S-11 | Receipt privacy tests | QA | No code | Receipt screens are UI only (#94 merged, #102 open, both sample data); no receipts route | Yes |
| S-12 | Admin actions write audit rows | Backend | No code | No admin routes | Yes |
| S-13 | Backups restored in a drill (RPO 24 h, RTO 8 h) | Founder + Backend | Founder | Depends on the host (ADR-033). Render's pricing page lists point-in-time recovery of 3 days on its Hobby workspace; not tested | Yes |
| S-14 | Alerts fire with severity, correlation id and safe next action | Backend | No code | — | Yes |
| S-15 | No unresolved critical security issue | QA | Founder | QA signs at the freeze. Threat model PR #69 is open (draft, green now) | Yes |
| S-16 | Secrets: no server secret in client code; `.env.example` exists and lists every variable | Backend | **On main** (needs the flags) | `.env.example` from #63 is on main. It must add `BOARD_ENABLED` and `APPLICATIONS_ENABLED` (ADR-036); PR #116 does not touch it | Yes |

## 8. Performance, hosting and operations

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| H-01 | Hosting decision (ADR-033, OQ-64, OQ-78). **Vercel Pro is rejected.** ADR-033 now recommends Render paid web service and Postgres at about $13 a month | Founder | Founder | ADR-033 is **on main** (PR #56 merged 5 Dec). All prices dated 5 Dec and unverified; the founder has not chosen | Yes |
| H-02 | `/try/[code]` p95 ≤ 150 ms under a k6 run against the chosen hosting | QA | No code | The k6 script is PR #66 (draft, green). Not run. Nothing measured | Yes |
| H-03 | Cron for expiry and tick runs at the required frequency | Backend | **Stacked only** | `src/app/api/cron/tick/route.ts` and `src/server/tick` are in #108 (draft, **conflicting**) and its stack. The host's cron job (ADR-033) is untested | Yes |
| H-04 | Lighthouse budgets met on board and offer page (LCP ≤ 2.0 s, PRD governs) | Frontend + QA | Unverified | Not run. The board is hidden at launch (ADR-036), so the offer page budget applies to the invite page (ADR-034) instead | Yes |
| H-05 | Accessibility (axe) clean on touched screens | QA | Partial | Playwright and structural audit merged (#74). #97 fixed the pinned heading issues and is **on main**; axe itself is still blocked on a dependency, so no axe run is evidenced | Yes |
| H-06 | CI green on `main` (lint, typecheck, unit, DB job) | QA | **On main** | `checks` and `db` succeeded on fd538cb and on every main merge that day. The open frontend PRs are green too; #96 and #99 conflict | Yes (met) |

## 9. Marketplace (announcement gate and soft-launch content)

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| K-01 | ≥10 genuine Founding Partner offers live | Founder | Founder | Not a code task. Meaning of "Founding Partner" depends on ADR-035 | Announcement gate |
| K-02 | Initial creators recruited | Founder | Founder | The creators are the founders' own (invite-first) | Soft launch |
| K-03 | Seeded drafts and wrapper previews sent to the seeded list (F-34); cap per OQ-58 | Founder + Content | Founder | OQ-58 cap unresolved | Soft launch |
| K-04 | First campaigns complete without routine operator intervention | Backend + Founder | No code | Needs P-05, P-06, P-13, ingest, and invite-first | Soft launch |
| K-05 | North star and supporting metrics instrumented (§14) | Backend | No code | — | Soft launch |
| K-06 | Launch demo is a real complete journey; no instant-payment claim | Founder + Content | Founder | Cannot be real until K-04 | Announcement gate |
| K-07 | Pixel path verified on a live external domain | QA + Founder | No code | Needs S-02 and the pixel script | Announcement gate |

## 10. Process and documentation gates

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| G-01 | PRD v1.4 change control and rulings ADR-018 to ADR-032 merged | Founder | **On main** | PRs #52 and #53 merged | Yes (met) |
| G-02 | Data-model, folder-structure docs merged; hosting ADR | Founder | **On main** | #54, #55 and **#56 (ADR-033)** merged | No |
| G-03 | PR #34 (headers and lint) merged | Founder + Backend | **On main** | Merged. PR #48 (green, mergeable) is the open follow-up on `next.config.ts` and auth guards | Yes (#34 met; #48 open) |
| G-04 | `docs/STATUS.md` matches this list at freeze | Architect | No code | `docs/STATUS.md` does not exist on main. `docs/HANDOVER.md` does | Yes |
| G-05 | R20 wrapper page lane conflict ruled | Founder | Resolved in practice | #76 (Frontend) and #90 (Backend) both merged; `docs/LANES.md` has no ownership line for `src/app/try` | No |
| G-06 | **Backend stack lands on main** (section 1): #111 or #115 first, then #106, #108, #109, #110, #117 retargeted one at a time | Founder + Backend | **Stacked only** | `backend/extension-requests` has 7 commits not on main; `backend/youtube-live-check` has 8. #108 conflicts with its base | **Yes** |
| G-07 | Duplicate PR closed: #111 and #115 are identical | Founder | PR open | #111 is green and mergeable; #115 is a draft. Close one | Yes |
| G-08 | Each open PR drops its own entry in `docs/HANDOVER.md` or it conflicts; one consolidated file | Architect | **PR open** | PR #123 (this refresh's companion) merges the 9 entries on main and 28 from branches | No |

## 11. Rows added for the 5 December decisions

| # | Item | Owner | State | Evidence / what is missing | Blocker |
|---|---|---|---|---|---|
| N-01 | **Invite-first deals** work end to end on a phone (ADR-034). With the board and applications off, this is the only way to start a deal | Backend + Frontend | **No code** | ADR-034 and the PRD v1.5 draft are PR #112 (Proposed). No migration, route or page | **Yes** |
| N-02 | `BOARD_ENABLED` and `APPLICATIONS_ENABLED`, default off (ADR-036) | Backend + Frontend | Partial | Backend half: PR #116 (draft, green): flags, `featureGate`, gates on offers, apply, accept and decline. Frontend half (page guards, nav, marketing button): No code | Yes |
| N-03 | Campaign Pass and Founding Annual Pass: entitlement, Polar products, seat cap, pricing math from config (ADR-035) | Backend + Frontend + Founder | No code | ADR-035 is PR #113 (Proposed). Paywall UI #95 (green) is built for the $39 listing and needs rework; #119 drafts the pricing and invite-first design. Founder to decide whether the soft launch charges | Founder |
| N-04 | Per-deal price math and the three config invariants (ADR-035 §2.3) | Backend + QA | No code | — | With N-03 |
| N-05 | YouTube is the only platform with automatic live-post verification, and the UI says so | Backend + Frontend | Partial | Backend check in #117 (stacked, Stacked only). UI statement: No code. No ADR covers this decision | Yes |
| N-06 | Invite email, sign-in email and invite limits (ADR-034 §4) | Backend + Content | No code | Resend Free is 100 emails a day (vendor page, 5 Dec); check against 15 founders | Yes |

## 12. What this means for 15 December

Counting only rows marked Blocker for the soft launch:

- **Done on main:** settlement engine and invariants (M-01, M-02, M-04, M-05, P-08, P-10, P-11), slot locking (P-04), apply, accept and decline, the link page and wrapper (P-07), the rulings migrations (D-01 to D-04), security headers and CSRF (S-05 except one header, S-06 CSRF half, S-10), CI green (H-06), `.env.example` (S-16) and the statement, dispute and a11y screens (P-13 UI half, H-05 partial). The screens still run on sample data.
- **Built but not on main:** `Idempotency-Key` and `canon_version` (#111, green and mergeable); deal confirm, the tick, deliverables, extension requests and the YouTube check (the stacked backend branches, G-06); feature flags API half (#116, draft); security blockers and auth guards (#48); application rate limit (#83); `Permissions-Policy` (#107).
- **Not started or not found:** invite-first (N-01), passes and Polar (N-03), deliverables and statements wired to the server, payment handshake backend, results backend, event ingest and HMAC, receipts route, admin audit, outbox sending, alerts, row-level security, the frontend half of the flags, `docs/STATUS.md`.
- **Only the founder can unblock:** Polar approval for the passes, legal pages, hosting (ADR-033 is on main but unchosen), backups drill, whether the soft launch charges, OQ-56/57/58/60/61, OQ-65 to OQ-78 as they are raised, ADR-034 to ADR-036 approval.

Architect's read, stated plainly: the full Appendix I list will not be true on 15 December at the current rate. **The single largest gap is that the product's launch path (invite-first, with the board and applications hidden) has no code.** Two honest options for the founder (not decided here):

1. **Narrow the soft launch** to what the PRD already treats as protected Core, and move the rest to the 21 December staged-delivery line the PRD names (§15.1). This needs a PRD change-control entry.
2. **Hold the date** and treat every Blocker row as scope, with the stack landing (G-06) as the first task on Monday.

Either way the first four actions are the same:

1. Land the backend stack on main (G-06, G-07): merge #111, close #115, resolve #108's conflict, then retarget and merge one PR at a time, checking ancestry.
2. Merge the green, mergeable PRs that are already safe to take: #48, #83, #116 (after the flags decision) and #123 (handover). #56 and #63 are already on main.
3. Decide ADR-034, ADR-035 and ADR-036, so Backend can start N-01 and N-03.
4. Choose which of the green frontend PRs to merge or park; none adds server behaviour. Run `pnpm lint` locally on any that merge.

## 13. Freeze procedure

At freeze (proposed: 12 December 2026), the Architect re-runs the evidence checks in section 1, updates every State cell from the repository, and the QA lane signs S-15. Any row still *No code* or *Unverified* with Blocker = Yes is reported to the founder as a launch blocker, not downgraded.
