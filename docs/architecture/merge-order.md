# Merge order and pre-merge checklist

**As of:** 12 December 2026. `main` at `b7491e3`; `checks`, `db` and `secret-scan` all success on that commit ([run 49004852169](https://github.com/OladiranOlatunde/Brasspin/actions/runs/49004852169), read from the GitHub check-runs API). Only the founder merges. Agents never merge or approve. The 7 December stack (#106 to #131) and everything before it is merged and is no longer listed.

## The rule that has failed three times

**Check the base is `main` before every merge.** A PR whose base is another branch merges into that branch, not into `main`. The work is then not on `main` and CI did not run on it. This happened to #88, #91 and #92.

How to check: open the PR and read "into `<base>`" under the title, or run `gh api repos/OladiranOlatunde/Brasspin/pulls/<n> --jq .base.ref`. If it is not `main` and the PR is not the bottom of a stack you are merging in order, stop.

For a stack, merge the bottom PR into `main` first. GitHub then retargets the next PR to `main` only when the branch is deleted on merge. If a PR still shows a non-`main` base after its parent merged, change the base to `main` in the PR page, wait for CI, then merge.

## Pre-merge checklist (every PR)

1. Base is `main` (see above).
2. Mergeable state is `clean` (no conflict). If not, the author merges `main` into the branch. No rebase, no force-push.
3. `checks`, `db` and `secret-scan` are all green **on the latest commit** of the PR (not an earlier one).
4. The PR description names the requirement IDs and states what was run (`AGENTS.md` §16).
5. No change to the PRD, FES-001 or `AGENTS.md` unless you authorised it.
6. A PR that changes a state machine, money, the data model or a migration has an accepted ADR. Migration numbers are linear: the next free number must match the PR's file name.
7. After merging, confirm `main` CI is green before merging the next PR.

## Order (open PRs, 12 December 2026)

Every PR below has base `main` (GitHub API, 12 Dec). CI column is what I saw finish on the PR head: S = success. After **each** merge, check `main`'s three jobs before the next one.

| # | PR | What | Draft | CI (checks / db / secret-scan) | Merge state | Before it merges |
|---|---|---|---|---|---|---|
| 1 | #184 | Creator invite emailed sign-in link (Frontend) | no | S / S / S | clean | none |
| 2 | #190 | QA: payment handshake over HTTP, 60 real-Postgres tests | no | S / S / S | clean | none |
| 3 | #192 | Reject non-canonical sealed invite responses (A6) | yes | S / S / S | clean | not in the founder's list; small, hardening; Architect has not reviewed the diff |
| 4 | #193 | QA: retire resolved state-machine pins (tests only) | yes | S / S / S | unknown | merge `main`; tests only |
| 5 | #189 | Frontend axe and keyboard specs, 390 and 1280 px | no | S / S / S | unknown | merge `main`; QA reads the first real run |
| 6 | #172 | Email outbox sender (Resend, daily cap, retries, token blanking) | yes | S / S / S | unknown | its copy of migration 0012 is identical to `main`'s, so `git merge main` adds nothing; Resend Free is 100 emails a day (vendor page, 5 Dec, unverified) |
| 7 | #176 | Tick: `active` to `measuring`, sets `settle_after` | yes | S / S / S | clean | **critical path**: without it no deal reaches the statement run |
| 8 | #177 | Tick: `active` to `lapsed` | yes | S / S / S | clean | after #176. Both edit `src/server/tick/service.ts`, `runtime.ts` and the step-count line in `src/server/tick/repository.db.test.ts`: the second merger **must** merge `main` and fix the count |
| 9 | #175 | Tick T10: payment reminder (7 d) and overdue (14 d) | yes | S / S / S | clean | same three tick files; merge `main`, fix the step count; email sender (#172) should be on `main` first so E-17 can be sent |
| 10 | #178 | Receipts on acknowledgement and creator-resolved dispute | yes | S / S / S | **dirty** | author merges `main` (conflict); then change control (b) goes to the founder |
| 11 | #182 | Block customer and revenue ladders until a verified source exists | yes | S / S / S | clean | cites a founder ruling of 8 Dec that is not yet in the rulings file |
| 12 | #187 | `GET /deals/{id}/statement`, API docs for the handshake | yes | S / S / S | clean | change control (d); `receipt.md` page waits on #178 |
| 13 | #191 | Prepare operator-only integrity corrections and separate creator acknowledgement (R29, ADR-030) | yes | S / S / S | clean | **not reviewed by the Architect**; money logic; needs a conformity review and OQ-59 answered before it is merged |
| 14 | #173 | Event ingest: signed and browser `POST /api/track/event` | no | S / S / S | unknown | merge `main`; QA writes the ingest tests (signature, replay, skew, duplicate, 64 KB, 600/min, origin) before or with it; unblocks S-02, S-03, S-07, P-10, K-07 |
| 15 | #174 | `p.js` pixel script route and install check | yes | S / S / S | unknown | after #173 |
| 16 | #185 | RLS group 1 step A1: `bp_system`, helpers, migration 0013 | yes | **F / F** / S | **dirty** | author merges `main` (journal conflict); add a rollback note; **A2 (policies, service moves, migration 0014) must exist as a PR before RLS is called built** |

Why this order: the small green PRs first (they carry no schema or tick risk); the email sender before the reminder step; `start_measuring` before `deal_lapse` and the reminder because the money loop cannot start without it; receipts after the tick steps so QA can run a real acknowledge-to-receipt path; ingest and pixel after QA's ingest tests exist; RLS last because A1 changes no behaviour and A2 is where the risk is. **I changed the founder's list** by adding #192, #193 and #191 (they were not on it); I removed #170, #188, #181 and #183 because they merged (`git log` on `main`: `1416dd1`, `efb9d88`, `99d258f`, `b7491e3`).

## Not to merge: close or decide

| PR | State | Recommendation |
|---|---|---|
| #180 | **closed 12 Dec by the Architect** (comment on the PR) | Was: **close.** It fixes "main red at 3e8ea47". `main` is green at `b7491e3`, and the same fix was already closed once as #179. `tests/db/invite-abuse.db.test.ts` on `main` already passes `sealResponse` (line 90). |
| #118 | **closed 12 Dec by the Architect** (comment on the PR) | Was: **close.** Release gate refresh of 5 December; superseded by #135 (merged) and by `go-no-go-2026-12-14.md`. |
| #48 | open, ready, green; merge-tree shows 2 conflicts with `main` | **Close, founder to confirm.** F-01 is superseded (service checks on `main`, #182); F-03 would add a nonce CSP and `Cache-Control: private, no-store` to every page (the second would stop caching of public pages); `main` already has CSP report-only and `frame-ancestors`; F-05 is a process-local limiter, replaced by the Postgres limiter. The one item it names that is still open (suspended sessions, row S-08) is tracked in the go/no-go. |
| #66 | open, ready, clean | **Ops to decide.** #65, #67, #68 and #69 are closed unmerged; #66 (`gpt/k6`) is still open. QA's k6 script is on `main` (`tests/k6/invite-and-statement.js`, #143). |
| #186 | closed unmerged | Frontend's reword of the sample statement line: #149 is merged and the copy gate on `main` has no "best" entry. Nothing left to do. |

## Migration review gate (Architect, before merge)

For each PR that adds a file under `drizzle/`: the number is the next free one on `main`; the SQL is additive or has a rollback note; the schema file matches; constraints named in the ADR exist (for example one pending invite cap, one active annual pass per startup); the `db` job ran it on a clean database.
