# Creator invite: emailed sign-in link (POST /api/v1/invites/{token}/signin-link)

**Lane:** frontend · **Date:** 2026-12-08 · **Branch:** frontend/invite-signin-link · **Base:** main

## What changed and why
Task 3 of the wave 2 Frontend brief. Backend 2's endpoint (#167, ruling 14) answers 202 for every token and every outcome. The signed-out screen on `/invite/[token]` now has a button, "Email me a sign-in link", in place of the plain link to `/sign-in`. A 202 moves the screen to a new `sign_in_sent` state ("Check your email") with a "Send it again" button.

- Contract used: `POST /api/v1/invites/{token}/signin-link`, empty JSON body, no Idempotency-Key (the endpoint takes none). Only 202 is read as yes. Any other status, or no network, shows "We couldn't send the link..." and stays on the screen. The screen never says whether an email was sent, and never says anything about the token.
- The sent screen names the masked address only when the preview already carried it (the visitor saw it before pressing). The wording is conditional ("If you can sign in with ..., a link is on its way"), so it does not confirm that the address can sign in.
- The not-open answer is untouched: an unknown or expired token still gets the one closed screen from the page load, so the button never appears for it.
- `wrong_account` still links to `/sign-in` (Switch account); a signed-in visitor has no use for an emailed link.

## Files
- `src/components/invites/invite-types.ts` (`sign_in_sent` view state, `SignInLinkResult`, `requestSignInLink` on `AcceptActions`)
- `src/components/invites/invite-api.ts`, `accept-view.tsx`, `mock-invites.ts` (state `sign-in-sent`, sample action)
- `src/components/copy/invites.ts` (keys `invite.signin.*`, all tagged `// unworded`)
- `e2e/helpers/sample-pages.ts` (`/preview/invite/sign-in-sent`)
- Tests: `invite-api.test.ts`, `accept.render.test.tsx`, `src/components/a11y-keyboard.test.tsx`; `sample-pages-sync.test.ts` covers the new audit entry.

## What I ran and saw
- `pnpm vitest run src/components/invites src/components/a11y-keyboard.test.tsx tests/a11y`: 15 files, 280 passed, 1 expected fail.
- Full `pnpm lint`, `pnpm typecheck`, `pnpm test` results are in the PR description.
- NOT RUN: a real send (needs Auth.js, Resend keys and a running app). Level reached: unit/component tests against the contract in the handover of #167 (AGENTS.md section 14 "tested", not "verified end to end").

## Open issues and risks
- Copy: `invite.signin.*` is unworded; Content to word it. The 202 gives no delivery signal, so the sent text cannot promise an email.
- The per-token limit (3 an hour) is silent by design; "Send it again" can seem to do nothing after it.

## Decisions needed
- Content: wording for the six `invite.signin.*` strings.

## Next steps
- QA: confirm with a real Resend sandbox send once keys exist; run the audit on `/preview/invite/sign-in-sent`.
