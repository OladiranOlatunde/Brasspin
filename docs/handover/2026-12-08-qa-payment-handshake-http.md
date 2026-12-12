# QA handover, 8 Dec 2026: payment handshake over HTTP, flaky-test root causes, #98 noindex

Lane: QA. Base: `main` at 28a7dfe.

## Added
`tests/db/payment-handshake-http.db.test.ts` (60 tests, real Postgres, application role, real handlers and idempotency store).
Maps to F-18 US-11, PRD 10.5.3 and 10.6.4:
- Journey: mark paid, replay with the same key, acknowledge once, later moves refused (409); dispute ends the acknowledge path; an amount different from the statement is recorded as given.
- Who may call: no session 401; another origin or no Origin 403; another founder and another creator 404; the wrong party on their own deal 403 (creator marks paid, founder acknowledges or disputes). Each leaves the deal, confirmations, audit rows, outbox rows and reliability events unchanged.
- No existence oracle: a stranger gets the same status, code and message for a real deal and a random id.
- Idempotency: founder B replaying founder A's key gets 404, not A's stored answer. Same key on B's own deal is a fresh request. Same key with another body is 422. A missing key is 422.
- Hostile bodies (15 for mark-paid, 5 for dispute, acknowledge with a body): 422 and nothing written.
- States: mark-paid outside statement_issued, acknowledge or dispute outside paid_marked: refused and unchanged.
Mutation checks: removing the authorisation in `markPaid` fails 5; keying every idempotency request as one user fails the key-isolation test only.

## Root causes of the two flaky tests (reproduced on `main`)
- Invites token "another secret": `openSealedInviteToken` accepted any base64url string that decodes to the same bytes. The old test edited the last two characters to `AA`; when those characters carried only unused bits the bytes did not change and GCM accepted it. 7 of 2000 seals opened after that edit; a last-character swap opened 2000 of 2000. Both sides were wrong: the test assumed any edit breaks the tag, and the product accepted non-canonical encodings. #188 (canonical decode) gives 0 of 3000 for both edits and 3000 of 3000 genuine opens.
- Idempotency "20 simultaneous requests": the test waits 30 ms in the handler, then expects exactly one 200. A caller that starts after the winner finishes gets a legitimate replay 200. 1 failure in 25 runs under 4x load (`[200, 200, 200]`); the handler-called-once assertion before it passed. The test is wrong, the store is right. #188 holds the handler until all callers are placed: 0 failures in 25 under the same load.

## #98 noindex, confirmed on a scratch merge of #98 with `main`
10 independent tests (live and full indexable; ended, 404, 500, 429, a non-offer 200 body, a non-JSON 200 body and a thrown error all noindex; hostile slug stays under `/api/v1/offers/`): 10 passed. Removing the ended check fails the ended test. Not committed: the page is not on `main`, so the file would fail CI. Kept ready to open as a PR once #98 merges.

## Pins
Dark ring: no `it.fails` left in `tests/a11y/pricing-invite-contrast.test.ts` on `main`. "Best" copy: `KNOWN` is empty in the copy gate. Not-open invite headers: pin still in `tests/db/invite-abuse.db.test.ts` until #181 merges.
