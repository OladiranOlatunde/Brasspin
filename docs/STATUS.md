# Status of what exists

**As of:** 12 December 2026, `main` at `b7491e3`. CI `checks`, `db` and `secret-scan` all `success` on that commit: [run 49004852169](https://github.com/OladiranOlatunde/Brasspin/actions/runs/49004852169) (GitHub check-runs API, read 12 Dec).
**Evidence:** file reads, `git ls-tree`, `ls drizzle`, `grep` and `find` on that commit; the GitHub PR and check-runs APIs. I did not run the app. Nothing here is deployed. Nothing has been run in production. Test counts I quote were produced by the QA role in this session (below) and are named as such; I did not run tests myself.

Levels follow `AGENTS.md` §14: implemented → tested → locally verified → CI verified → reviewed → merged → deployed → production verified. The level shown is the highest one reached. "CI verified" means the three jobs passed on the merge commit, not that every acceptance bullet has a test. The row-by-row launch view is `docs/architecture/go-no-go-2026-12-14.md`. The conformity review of open money and state PRs is `docs/architecture/conformity-review-2026-12-12.md`. The merge order is `docs/architecture/merge-order.md`.

## 1. On `main`

| Area | What is on main | Level | Not on main / not verified |
|---|---|---|---|
| Database | 13 migration files, `0000` to `0012` (`ls drizzle`), including `0011` ingest rate windows and secret rotation (#169) and `0012` outbox `failure_class` (#170). Driver is `pg` (#139, ADR-041 accepted by the founder 7 Dec) | merged, CI verified (`db` job runs the migrations on Postgres) | No row-level security: the `withTenant` wrapper exists (#168) but no policy and no `bp_system` role (migration 0013 is #185, open). Render Postgres does not exist yet |
| Domain logic | Deal and offer state tables, including both `disputed` exits (`src/server/domain/states/deal.ts`, #150), settlement engine, canonical JSON and terms hash, validation, tracking | merged, CI verified | Statement revise (`/statement/revise`) has no route; operator integrity correction is #191 (open) |
| API routes | 39 `route.ts` files under `src/app/api` (`git ls-tree`): offers, applications, startups, auth, deals (confirm, **acknowledge, dispute, statement/mark-paid**), deliverables (draft, approve, changes, fix, resubmit, posts, extension), invites (read, accept, decline, stop, **signin-link**; create, resend, revoke), passes (create, read, seats, operator grant), `/api/webhooks/polar`, `/api/flags`, `/api/cron/tick` | merged, CI verified | No route for statement read (#187), receipts (#178), event ingest (#173), pixel script (#174), resolve-dispute. Polar webhook shape not checked against a real sandbox event (fixture tests only, #171) |
| Money chain | Tick step `statement_run` and `statement_review_deadline` (#155), mark-paid (#156), acknowledge and dispute (#158), disputed exits (#150), `acknowledgement_window` (T11, silence closes as `completed_unacknowledged` with no receipt). Cross-tenant tests for passes and the whole handshake over HTTP are in #145 (merged) and #190 (open) | merged, CI verified | **No tick step moves a deal to `measuring` (#176) or lapses one (#177), so no deal reaches the statement run in production.** No payment reminder or overdue (#175). No receipts (#178) |
| Tick | 13 steps on main (`src/server/tick/service.ts`): `application_auto_close`, `deliverable_approve_on_silence`, `deliverable_reject_on_silence`, `youtube_live_check`, `invite_expiry`, `pass_reconcile`, `extension_auto_grant`, `statement_run`, `statement_review_deadline`, `terms_expiry`, `offer_extension`, `offer_expiry`, `acknowledgement_window`. The live check stops at its share of the 55 s budget (#148, QA test #163) | merged, CI verified | Missing: `start_measuring`, `deal_lapse`, `payment_reminder`, `payment_overdue` (#176, #177, #175 open); outbox sender (#172). A host cron call has not been set up |
| Invites and passes | Invite-first deals end to end in code (token 256 bits, 7 days, sealed outbox payload, cap lock #157, not-open headers #181, flaky-test fixes #188); Campaign and Founding Annual passes (30 deals); public `/invite/[token]` page (#144) | merged, CI verified | Invite and sign-in emails cannot be sent: no outbox sender on main (#172). Creator sign-in-link screen is #184 (open). Polar sandbox products do not exist |
| Flags | `BOARD_ENABLED` and `APPLICATIONS_ENABLED`, default off | merged, CI verified | Board and applications not run in a browser |
| Public pages | `/pricing`, public offer reads through the API (#98), `/r/[id]`, `/c/[handle]`, sign-in, preview screens | merged, CI verified (unit, render, structure) | `/r/[id]` has no receipt data route; nothing run in a browser |
| Frontend screens | Statement, mark paid, acknowledge, dispute, receipt, results (#161, #160, #162), founder invite (#159) on the real routes where routes exist | merged, CI verified | Statement and receipt screens read routes that are not on main (#187, #178). Copy on the statement screen still implies a pre-payment "acknowledge" step (`ph.statement.*` in `src/components/copy/payment-handshake.ts`); change control (c). axe and keyboard specs are #189 (open) |
| Security | Same-origin check, Postgres rate limiter, Idempotency-Key (scope user + route + key), Permissions-Policy and public-page limit, apply limit. QA's HTTP tests assert that another user's idempotency key replays nothing (#190, open) | merged, CI verified | #48 (open, conflicts with main) is recommended for closure; suspended sessions (S-08) unconfirmed |
| Tests | 225 test and spec files under `src`, `tests` and `e2e` (`find`). QA's independent run on `28a7dfe` (a few commits behind `b7491e3`): 214 files, 8747 tests passed, 0 failed, 118 todo, 360 of 360 database tests passed against Postgres 16 | CI verified (the QA run is "locally verified" for that commit only) | Playwright journeys (launch journey is skipped), axe, Lighthouse and k6 have never run |
| CI | `ci.yml`: `checks` (lint, typecheck, test, `pnpm build`), `db`, `secret-scan`; runs for every PR base | merged | |
| Docs | PRD, FES-001, 42 ADRs, architecture docs, `docs/api/` (#187, open), one handover file per PR in `docs/handover/` (46 files on main, ADR-040) | merged | ADR-040 is still **Proposed**: the directory is in use, but the text changes to `AGENTS.md`, `CLAUDE.md` and `ROLE_PROMPTS.md` need the founder |
| Env | `.env.example` lists the stack variables including `PASS_CHECKOUT_ENABLED`, `PASS_SELLER_NAME`, `PASS_REFUND_URL` (#166); `src/config/env-example.test.ts` fails if code reads a variable `.env.example` omits | merged, CI verified | |
| Legal | Drafts in `docs/legal-drafts/` (terms, privacy, refunds, use restrictions, seller disclosure; #147, reviewed in #153) | merged (drafts) | Not published. No counsel (founder decision 10). Brackets for address and tax unfilled |

## 2. Open PRs (18, all base `main`; read 12 Dec, after the Architect closed #180 and #118; this PR is #194 and is not counted)

CI column is `checks / db / secret-scan` as I saw it finish on the PR head: S success, F failure. The order and the conditions are in `merge-order.md`.

| PR | What | Draft | CI | State |
|---|---|---|---|---|
| #193 | QA: retire resolved state-machine pins | yes | S/S/S | unknown |
| #192 | Reject non-canonical sealed invite responses | yes | S/S/S | clean |
| #191 | Operator-only integrity corrections, separate creator acknowledgement | yes | S/S/S | clean; **not reviewed** |
| #190 | QA: payment handshake over HTTP (60 tests) | no | S/S/S | clean |
| #189 | Frontend: axe and keyboard specs | no | S/S/S | unknown |
| #187 | `GET /deals/{id}/statement`, API docs | yes | S/S/S | clean |
| #185 | RLS group 1 step A1, migration 0013 | yes | **F/F**/S | **dirty** |
| #184 | Creator invite sign-in link (Frontend) | no | S/S/S | clean |
| #182 | Block customer and revenue ladders | yes | S/S/S | clean |
| #178 | Receipts | yes | S/S/S | **dirty** |
| #177 | Tick: `active` to `lapsed` | yes | S/S/S | clean |
| #176 | Tick: `active` to `measuring` | yes | S/S/S | clean |
| #175 | Tick T10: reminder and overdue | yes | S/S/S | clean |
| #174 | Pixel script route | yes | S/S/S | unknown |
| #173 | Event ingest | no | S/S/S | unknown |
| #172 | Email outbox sender | yes | S/S/S | unknown |
| #66 | Ops: k6 | no | S/S/S | clean |
| #48 | Security fixes (3 Dec) | no | S/S/S | conflicts with main |

Merged since the 7 December status (selected): #139, #142, #148, #141, #147, #153, #152, #150, #155, #156, #157, #158, #159, #160, #161, #162, #163, #164, #165, #166, #167, #168, #169, #170, #171, #181, #183, #188, #98, #144, #149, #128, #140, #143, #145, #135.
Closed unmerged since then: #65, #67, #68, #69 (Ops), #123, #138, #179, #186, and #180 and #118 (closed by the Architect on 12 Dec with a comment).

## 3. Not built anywhere

- Receipts API and `/r/[id]` data (#178 open); `PATCH /receipts/{id}/visibility`; E-19 email; the HTTP route for resolving a dispute.
- Statement read (#187), statement revise, operator integrity correction (#191).
- Measuring and lapse steps (#176, #177), payment reminder and overdue (#175).
- Event ingest and pixel (#173, #174); outbox sender (#172).
- Row-level security policies and the service moves (A2); the system role (#185 A1).
- Polar sandbox products and a live checkout.
- Published legal pages.
- Slot reopen when a deal lapses (T4 says "maybe"); not in #176 or #177.

## 4. Known gaps and blockers

- **Founder decisions open:** see `docs/architecture/founder-decision-queue.md` section A (RLS table groups and any dated written waiver; Polar written wording, OQ-57; legal review; flat-fee fallback if ingest slips; whether #48 is still wanted; the change-control items (a) to (e); ADR-040 text changes).
- **No deal can reach a statement in production** until #176 (and #177) merge.
- **RLS is not built:** A1 is open and red; A2 (policies, service moves, migration 0014) has no PR.
- Not run anywhere: the launch-journey E2E, axe in a browser, Lighthouse, k6. Agents cannot run `pnpm build`; the CI `checks` job does.
- Real defects pinned as expected failures: `it.fails` in `tests/**` (QA is retiring resolved ones, #193).
