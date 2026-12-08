# Invite sign-in link, POST /api/v1/invites/{token}/signin-link (ruling 14)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/invite-signin-link · **Base:** main

## What changed and why
Task 0.3 of the wave 2 Backend 2 brief. A creator who holds an invite link and is not signed in can ask for an Auth.js email sign-in link. It goes to the address locked on the invite row only, and lands back on `/invite/{token}` after sign-in, so the invite can then be accepted (ADR-038 step 2).

- Always `202 {"status":"accepted"}` with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, for valid, unknown, malformed, expired, revoked, declined, accepted, suppressed, rate-limited and send-failed. The only other answer is 403 for a request not from the app (Origin check), which does not depend on the token.
- Same work for every token before the response: Origin check, per-address counter, per-token counter, one lookup by token hash (a malformed token is looked up too). The email is sent after the response (`after()` from `next/server`), so its time does not tell an open invite from any other. A send failure is logged by name and code only.
- Counters (Postgres limiter, constants in `src/config/constants.ts`): `INVITE_SIGNIN_LINK_PER_TOKEN_PER_HOUR = 3`, `INVITE_SIGNIN_LINK_PER_IP_PER_HOUR = 10` (proposal values, not set by the founder). Over either limit the answer is the same 202 and nothing is sent. The Auth.js sign-in limit per address (5 an hour) also applies, because the send goes through the guarded Auth.js POST handler.
- Mechanism: no second token system. `src/auth/email-signin.ts` calls the existing Auth.js route handlers in process (CSRF token, then POST to `/api/v1/auth/signin/resend`), so the adapter stores the one-time hashed token, the Resend provider sends, and the suspended-account check runs. The requests are built on `APP_ORIGIN`, so the host in the email never comes from a request header.
- Callback: the invite path is built from the token alone and signed as an ADR-025 return path (`signReturnTo`); nothing from the request body, query or headers reaches it. `invite` was added to `RETURN_TO_SECTIONS`.
- Route audit class: `origin+token`, like decline and stop. No Idempotency-Key: there is no user to scope the key to, the endpoint changes no state beyond a counter and one email, and the two counters bound repeats. A required key would also break a plain resend button for an anonymous visitor.
- The raw token is not logged and not in any response body. The route path carries it (same as the other token routes).

## Files
- `src/app/api/v1/invites/[token]/signin-link/route.ts` (new)
- `src/server/invites/handlers.ts` (`signinLink`, two new deps), `service.ts` (`signinTarget`), `runtime.ts` (wiring)
- `src/auth/email-signin.ts` (new), `src/auth/email-signin.test.ts` (new)
- `src/server/auth/return-to.ts` (`invite` section), `return-to.test.ts`
- `src/config/constants.ts`
- Tests: `src/server/invites/signin-link.db.test.ts` (new), `src/server/http/mutating-routes.test.ts` (route audit), `handlers.test.ts` and `idempotency.db.test.ts` (new deps in the setup only)

## What I ran and saw
- `pnpm lint`: clean. `pnpm typecheck`: clean.
- `pnpm test` with DATABASE_URL set: 170 files passed, 1 skipped; 6065 tests passed, 9 expected fail, 116 todo.
- `signin-link.db.test.ts`: 11 passed against real Postgres.
- NOT RUN: a real Auth.js plus Resend send (needs a Resend key and a running app); `next-auth` cannot be imported under vitest here, so `requestEmailSignIn` is tested against fake route handlers, and the real handlers are not exercised by a test. Not verified end to end.

## Open issues and risks
- The IP counter trusts `x-forwarded-for` as the existing sign-in limiter does.
- A token holder can use up the per-token allowance for one hour (3 sends). Accepted: the holder is the intended user.
- The frontend keeps its own copy of the return-path allowlist (`src/components/flows/auth/return-to.ts`); it does not need `invite` because it is not used for this call.
- Requires `AUTH_ENABLED` and a return-to secret in the environment; when missing, nothing is sent and the failure is logged (still 202).

## Decisions needed
- Founder: the two limit values (3 per token, 10 per address per hour).

## Next steps
- Frontend wires the invite screen to the endpoint (contract in the PR body).
- Verify with a real Resend sandbox send once the keys exist.
