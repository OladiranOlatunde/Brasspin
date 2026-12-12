# Handover: B-1 finding 4, the YouTube live check keeps to its share of the tick budget

Date: 7 December 2026. Role: Backend Engineer. PR base: `main`.

## Problem (Codex review of #124)
`runLiveChecks` looped over up to `TICK_BATCH_SIZE` (200) posts, each call allowed 5 seconds by the YouTube client. The tick checks its 55-second budget only between whole steps, so a YouTube outage (every call timing out) could use the whole budget inside this one step and keep invite expiry, terms expiry and offer maintenance from running, tick after tick.

## Change
- `YOUTUBE_LIVE_CHECK_MAX_MS = 25_000` in `src/config/constants.ts`: the step's own share of the budget, measured from the step's start.
- `runLiveChecks` takes an optional `shouldStop`, asked before each post. The tick passes a check that is true once the step has used its share or the whole 55 s is spent.
- Carry to the next tick needs no new state: a post is due until a record exists for it, and the loop stops before recording the posts it did not reach. They are still due next tick.
- Worst case after the change: 25 s plus one 5 s call, about 30 s, leaving the rest of the 55 s to the later steps.

## Tests (fake clock)
`src/server/tick/service.test.ts`, describe "youtube_live_check keeps to its share of the budget": 200 due posts, every call costs 5 s and fails. (1) 5 calls, count 5, no step skipped, tick complete. (2) Three ticks check posts p0 to p14 in order, none twice, none lost. (3) Starting at 50 s of 55 s, one call and then stop. `src/server/youtube/youtube.test.ts`: stops on `shouldStop`; no stop check means no change. All four fail against the old code (checked).

## Not done
No consecutive-failure breaker (stop early after N errors in a row). The budget bounds the damage; a breaker would also save API quota during an outage. Say if you want it.

## Decisions needed
None. The 25 s share is my choice; it is one constant.
