# Merge order and pre-merge checklist

**As of:** 7 December 2026. `main` at `c1cdfb7` (#111 merged: idempotency and `canon_version` are on `main`). Only the founder merges. Agents never merge or approve.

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

## Order

### Step 1: already safe, independent of each other (all base `main`)

| PR | Note |
|---|---|
| #112, #113, #114 | ADR-038 (invite-first, renumbered), ADR-035 and ADR-039 (passes), ADR-036 (flags). Accepted 6 Dec. Merge #112 first: it renumbers away from the ADR-034 clash |
| #118, #123 | Release gate refresh; handover consolidation |
| #120 | Test harness flake fix |
| #127 | Copy gate whole-word match |
| #84, #86, #87 | QA test changes |
| #64, #65, #66, #67, #68, #69, #70 | Ops. Merge after CI is green and the Ops follow-ups in `docs/HANDOVER.md` are done |
| #83 | Apply rate limit |
| #107 | Permissions-Policy and public page limit |
| #119 | Pricing and invite design spec (after the Designer's S1 to S5 fixes) |
| #122 | Design review report |

### Step 2: idempotency and `canon_version` (migrations 0006, 0007)

**Done:** #111 merged. **Close #115**: it has the same tree and nothing new. `backend/canon-version` is now the same content as `main`, so change #106's base to `main`.

### Step 3: the Backend stack, strictly in this order

#106 (base `backend/canon-version`; change the base to `main` first) → #108 → #109 → #110 → #117 → #124 → #125 → #126 → #130 → #131.

Each PR's base is the previous PR's branch. After each merge, change the next PR's base to `main`, wait for CI, then merge. Migration numbers inside the stack must be linear starting at 0008: Architect reviews each before it merges (below).

### Step 4: after #126

#121 (QA flag and pass tests) has base `backend/flags-guard`. Retarget to `main` after #126 merges.

### Step 5: Frontend

#98 (wire API) after #126. The pricing, invite and accept screens are not built yet. **Close #95** (the $39 listing paywall, contradicted by the 5 Dec decision).

### Close, do not merge

#115 (duplicate of #111, which merged), #95 (wrong product), #82 (superseded), #48 and #25 (stale; the founder to confirm).

## Migration review gate (Architect, before merge)

For each PR that adds a file under `drizzle/`: the number is the next free one on `main`; the SQL is additive or has a rollback note; the schema file matches; constraints named in the ADR exist (for example one pending invite cap, one active annual pass per startup); the `db` job ran it on a clean database.
