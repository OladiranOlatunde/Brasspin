# Conformity review before merge, 12 December 2026

**Author:** Principal Software Architect. **Status:** review for the founder. I merge and approve nothing; only the founder merges.
**Read at:** `main` = `b7491e3` (checks, db and secret-scan all success, [run 49004852169](https://github.com/OladiranOlatunde/Brasspin/actions/runs/49004852169)). PR heads and CI read from the GitHub API on 12 December 2026.
**Method:** I read each diff against its merge-base, the PRD sections named below (10.5.3, 10.5.5, 10.6.2, 10.7.2, 10.7.4, the tick table T1 to T18), and the founder rulings of 7 December (`founder-rulings-2026-12-07-b9.md`). I did not run the code; test results below are what each PR's CI shows and what its handover claims. Verdicts: **CONFORMS** (no change needed), **CONFORMS with conditions** (merge after the named condition), **DOES NOT CONFORM** (do not merge as is). The founder had been told no conformity review had been done; this is that review.

## Verdicts

| PR | What | CI on head (seen) | Verdict | Conditions before merge |
|---|---|---|---|---|
| #175 | Tick T10: payment reminder at 7 days, `payment_overdue` at 14 days | all three success | **CONFORMS** | None blocking. Email sender (#172) must map template `E-17` and vary on `payload.stage` (OQ-R3). |
| #176 | Tick step `start_measuring`: `active` → `measuring`, sets `settle_after` | all three success | **CONFORMS with conditions** | Merge **before or with** #177 and say so in the PR; confirm OQ-S10 to OQ-S13 (founder or Architect default stands, see below). |
| #177 | Tick step `deal_lapse`: `active` → `lapsed` | all three success | **CONFORMS with conditions** | Slot reopen on lapse is not built (T4 text says "maybe deal lapsed / slot reopen"); log it as an open item. Merge after #176 (disjoint deals, OQ-S16). |
| #178 | Receipts on acknowledgement and on creator-resolved dispute; `GET /deals/{id}/receipt` | all three success; **merge state `dirty`** | **CONFORMS with conditions** | Author merges `main` into the branch (conflict). Conforms to the founder ruling and to the stand-in decisions, **not to PRD 10.5.3 R9/R26** (founder-resolved dispute writes no receipt): change control item (b). |
| #182 | Block customer and revenue ladders (no verified source) at publish, invite create, invite accept, application accept | all three success | **CONFORMS with conditions** | Founder ruling of 8 December is cited in the code and in OQ-S4, but I have not seen it in a repository file; add it to the rulings record (below). |
| #185 | RLS group 1, step A1: role `bp_system`, helpers, `withSystem`, migration **0013** | **`checks` and `db` failure**, secret-scan success; merge state `dirty` | **CONFORMS with conditions** (design); **not mergeable yet** | Author merges `main` (conflict in `drizzle/meta/_journal.json`; the red test is the "no gaps" migration test, fixed once 0012 from main is present). Add an explicit rollback note. Accept the A1/A2 split (decision below). Do not count RLS as done until A2. |
| #170 | Migration 0012 `outbox_failure_class` | merged (`1416dd1`); main green | **CONFORMS** (reviewed after merge) | None. Number 0012 matches the file; additive; see section "Migrations". |

## #175: payment reminder and overdue

- **PRD:** T10 "`statement_issued` older than 7 / 14 days unpaid: Reminders E-17; `payment_overdue` event at 14 d"; C-12 = 7, C-13 = 14; US-11 "7 days after the statement with no mark paid: both parties get a reminder; at 14 days marked payment overdue on the founder's Pay Record".
- **Matches:** constants 7 and 14 in `src/config/constants.ts`; clock starts at the latest `settlements.issued_at`; one SQL statement locks due deals `SKIP LOCKED`, inserts the notice keyed `E-17:deal:<id>:v<n>:<stage>`, inserts the `payment_overdue` reliability event only from a notice that was new, and one audit row; a repeat or an overlapping tick writes nothing; the deal's status never changes; `payment_overdue` is an event, never a suspension; `reliability_events.kind` already allows `payment_overdue` (drizzle/0001).
- **Differences, none blocking:** (1) US-11 says **both parties** get the reminder; the code notifies the **founder only** (OQ-R5: PRD names the founder for E-17). The Gherkin and the E-17 row disagree; I take the table (founder) as the narrower and safer reading and list it for the next change-control pass. (2) The overdue notice reuses template E-17; the PRD lists one template for both. (3) A revised statement (v2) restarts the clock and writes a second `payment_overdue` event (OQ-R1); acceptable, logged.

## #176: active to measuring

- **PRD:** 10.5.3 "`active --all deliverables terminal--> measuring`"; 10.7.4 rule 1 (window starts at the first post, ends at start + `measurement_days`), rule 5 (no extension); EC-11 (`settle_after` = last window end); C-52 grace is added by the statement run.
- **Matches:** terminal statuses are derived from the deliverable machine, not typed; `settle_after` is the latest `first_posted_at + measurement_days` over **approved** deliverables; with nothing approved it equals the move time, so the run lapses the deal (10.7.2 "any deliverable approved? no → lapsed, no statement"); one statement with `FOR UPDATE SKIP LOCKED`, status and terminal guards, audit row from the moved row; no migration.
- **Conditions:** (1) It leaves all-lapsed/cancelled deals in `active` and relies on #177. Until #177 merges those deals stay `active`; say so in the merge note. (2) OQ-S11 reads "settle_after excludes the 48 h grace" (the run adds it). The PRD text can be read either way; the code and the merged statement run agree, so I accept it. (3) A deal moves up to 5 minutes after its last deliverable becomes terminal (next tick): acceptable.
- **Why it matters:** with #176 not on `main`, no deal ever reaches `measuring`, so the statement run (#155, on main) never fires. This PR is on the critical path of the money loop.

## #177: active to lapsed

- **PRD:** 10.5.3 "`active --all deliverables lapsed/cancelled--> lapsed`"; T4 "maybe deal `lapsed` / slot reopen".
- **Matches:** the guard is derived from the machines; a deal with no deliverables never moves (the PRD says "all"; an empty set is not a lapse); a deal holding any approved, rejected or in-progress deliverable is untouched; one audit row; no notice (the PRD names none); disjoint from #176 (OQ-S16).
- **Condition:** T4 mentions a slot reopening when a deal lapses. Nothing here (or in #176) reopens a slot. Log as an open item for the founder; it matters only for offers with `slots_total > 1` and the board on.

## #178: receipts

- **PRD:** 10.5.3 "paid_marked --creator acknowledges--> completed (receipt created)"; "disputed --creator resolves--> completed (R9, R26; audit row and a signed receipt)"; "disputed --founder resolves--> completed_unacknowledged (R9, R26; audit row and a signed receipt)"; US-12 privacy flags; INV on receipts (one per deal).
- **Founder ruling 1 (7 Dec):** no receipt on silence. **Architect stand-in decision (12 Dec):** no receipt on a founder-resolved dispute either.
- **Matches the ruling and the decision:** receipt written in the same SQL statement that moves the deal (CTE), for acknowledgement and for creator-resolved disputes only; none on silence, none on a dispute, none on a founder-resolved dispute (`db` tests in `receipts.db.test.ts`); unique `deal_id`, `on conflict do nothing`; payload holds ids, `terms_hash`, statement total in integer cents, dates and method, never the mark-paid reference, email or handle (builder picks fields one by one, property-tested); a guard stops the deal moving if the newest marked-paid row is for a different statement; read path is parties-only, uniform 404, `private, no-store`.
- **Does not conform to the PRD text** for the founder-resolves exit (receipt required). Recorded in change control item (b); the PRD is not edited.
- **Gaps (not defects of this PR):** public `/r/[id]` data route, `PATCH /receipts/{id}/visibility`, the HTTP route for resolving a dispute (service only), E-19 "Receipt ready" email, and `receipt_id` in the acknowledge response (PRD 10.6.3 shows `{ "deal_status", "receipt_id" }`; built shape is `{ deal_id, status }`). All listed in change control item (a) or as Backend work; none blocks this merge.
- **Condition:** merge `main` into the branch (conflict).

## #182: block unverified ladders

- **PRD:** US-01 edge case and 10.5.1 guard: customer and revenue ladders need a verified source; 4317 release gate "cannot publish without a verified source".
- **Matches:** one predicate (`hasVerifiedSource` in `src/server/domain/settlement/verified-source.ts`) returns false for `customers` and `revenue`; the block applies at publish, invite creation, invite accept (after the replay branch, so an accepted deal is untouched, and before creator profile creation) and application accept; the answer is 422 `validation_error` with a stable rule `unverified_metric_source` that names the metric and no amount; conversions keep their existing "pixel verified" guard; unblocking is one edit when signed ingest events (#173) are a source.
- **Stricter than the PRD:** the PRD allows these ladders once Stripe or server events are connected. This PR blocks them even if `commercial_source` is set, because no such source exists yet. That is the point of the ruling. The effect on the product (no customer or revenue bonuses at the soft launch) should be on the founder's list: it is.
- **Condition:** the ruling date (8 December) and its wording are cited in code and in `open-questions.md` OQ-S4 but are not in `founder-rulings-2026-12-07-b9.md`. I add one line to the decision queue so the record names it; the founder confirms.
- `pay 0` path in the statement run remains as defence in depth; fine.

## #185: RLS group 1, step A1 (migration 0013)

- **ADR-042 (accepted design):** separate non-inheriting login role for system callers; helpers `app_user_id()`, `app_startup_id()`, `app_creator_id()`; policies per table in the same PR as the service moves.
- **Matches:** `bp_system` is `NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, created inside an `IF NOT EXISTS` guard, no password, **no membership either way** with `bp_app` (tests assert both `SET ROLE` directions fail with 42501); grants are `SELECT, INSERT, UPDATE` on `deal_invites, passes, deals` only, never delete or truncate; helpers are `SECURITY DEFINER STABLE` with a pinned `search_path`, a malformed `app.user_id` reads as nobody, `REVOKE ... FROM PUBLIC`, `EXECUTE` to `bp_app` only; no RLS is enabled and no policy exists, so no query changes behaviour (a catalog test asserts it).
- **Deviation from ADR-042 text:** the ADR asks for policies and service moves in the same PR; the author splits (A1 now, A2 next) because group 1 touches about ten repositories including the money chain. I accept the split as the only reviewable shape, **on condition that A2 is a named PR in the merge order and that RLS is not reported as built until A2 merges**. This is a schedule risk the founder already named (ruling "Risks I am putting on record").
- **Migration review (section "Migrations")**: additive, non-destructive; **rollback plan is missing in the review note** and must be added: `DROP FUNCTION public.app_creator_id(), public.app_startup_id(), public.app_user_id(); REVOKE ALL ON deal_invites, passes, deals FROM bp_system; REVOKE USAGE ON SCHEMA public FROM bp_system; DROP ROLE bp_system;` (safe only before A2; none of these objects is referenced by data).
- **Housekeeping:** the PR edits `docs/adr/ADR-042` (the status line). ADRs are the Architect's; I accept this edit as accurate and I will own later edits.
- **Not mergeable now:** conflict in `drizzle/meta/_journal.json` and a red test that exists only because 0012 is not in its base.

## #170: migration 0012 (merged)

Reviewed after merge. `drizzle/0012_outbox_failure_class.sql` adds one nullable column with a check, two partial indexes; no data change, no new table, no grant change. File number matches (0012; 0011 is main's ingest migration, #169). Review note: `review-migration-0012-outbox-failure-class.md` (read; its claim about the stale `0010` snapshot is plausible and harmless). On main: `ls drizzle` shows 0000 to 0012.

## Migrations

| Number | File | Where | Non-destructive | Reversible plan | Only this PR's migration in its diff |
|---|---|---|---|---|---|
| 0011 | `0011_ingest_rate_and_secret_rotation.sql` | main (#169) | yes (reviewed in `review-migration-0011-ingest.md`) | in that note | n/a (merged) |
| 0012 | `0012_outbox_failure_class.sql` | main (#170); #172 still carries an identical copy | yes: one nullable column, one check, two partial indexes | `DROP INDEX ... ; ALTER TABLE ... DROP CONSTRAINT ..., DROP COLUMN failure_class` | #172's tree diff against `main` shows **no** `drizzle/` change (identical file), so merging `main` into #172 leaves no duplicate. Confirmed with `git diff origin/main pr172 -- drizzle` (empty). |
| 0013 | `0013_rls_system_role_helpers.sql` | #185 (open, dirty) | yes (additive; no table touched) | **add to the note** (see #185 above) | yes: `drizzle/` diff holds only 0013, its snapshot and the journal line |
| **0014** | next free | none in an open PR | | | I read all 20 open PRs: no other PR adds a file under `drizzle/` except #172 (a copy of 0012) and #185 |

Rules applied: number is next free on `main` when the PR merges; the file name number equals the journal entry; snapshot `prevId` chains to the previous snapshot; `db` job ran it on a clean database (green on every PR above except #185, red only on the numbering test). If #185 merges first, A2 takes 0014. Whoever merges second must renumber; Backend, not the Architect, regenerates the snapshot.
