# ensureCreator race: could not reproduce, regression test added

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/ensure-creator-upsert · **Base:** main

## What changed and why
The task reported that parallel first accepts of an invite by a user with no creators row return 500 "Could not save your profile". I wrote the failing test first: 8 simultaneous accepts of one token, each on its own connection, by a user with no creators row. It did NOT fail on current main (see below), so no production code was changed. The existing `ensureCreator` (src/server/invites/service.ts) already catches the unique violation raised by the losing insert and re-reads the winner's row; the loser's insert blocks on the winner's uncommitted row and raises only after the winner commits, so the re-read sees it. An upsert would be a speculative change without a red test; I did not make it.

The test stays as a regression guard.

## Files
- src/server/invites/service.db.test.ts (one new test in `accept`)
- docs/handover/2026-12-08-backend-ensure-creator-upsert.md

## What I ran and saw
- Test run 8 racers x 5 runs, then 8/16/32 racers x 3 runs each, then 25 fresh users x 8 racers in one run (with random handle suffixes, and with the first-choice handle already taken by another creator): every run green, zero 500s, one creators row, one deal, one `created: true` and 7 replays.
- An earlier red (8 of 8 `internal_error`) was a test artefact: the fixed test suffix `abcd` and the display name "Bea Creator" collided with committed handles of other test users. Not a race. Production uses a random suffix.
- Sibling helpers: `acceptApplication`/`createApplication` (applications) inserts a creator and social account in one transaction and treats UniqueViolation by retrying (service.ts ~246-254); startups insert is a single statement. No second `ensure*` helper exists. Not proven broken, not changed.

## Open issues and risks
If the 500 was seen in production, the cause is something other than the creators unique row in this code path (candidates: handle-suffix exhaustion after 5 taken handles, or a different route). Need the request id or log line.

## Decisions needed
Founder/lead: supply the production log or repro for the 500, or close the item.

## Next steps
None until a repro exists.
