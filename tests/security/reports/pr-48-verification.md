# QA verification of PR #48 (`fix/security-release-blockers`)

Date: 4 Dec 2026. Verifier: QA lane. Method: PR head `c194ecb` checked out detached, my **original** pins (commit `04115f9`) restored over the author's edited test file, then run. The author flipped the pins in their own PR; that was not trusted. Not merged, not edited.

## Mergeability
PR #48 conflicts with current main in `next.config.ts` and `tests/security/auth-and-offers-review.test.ts` (main now has HSTS with `includeSubDomains`, nosniff, Referrer-Policy, a report-only CSP and an enforced `frame-ancestors`, from #34). It needs a rebase by its author before it can merge.

## Original pins against #48 head
Result: 18 pins flipped (defect fixed), 1 still holds (F-02, see below). Lint, typecheck and the full suite are clean on the PR's own head (3401 passed).

| Finding | Original pin | Verdict | Evidence |
|---|---|---|---|
| F-01 commercial ladder with unverified source | flipped | **Closed, fail-closed** | Publish of a `customers` ladder: 422 `not_verified`, offer stays `draft`, `founding_partner_number` stays null. Cost: **no commercial ladder can be published at all** until a verifier exists. Product decision, see open items. |
| F-02 suspended account session | held (a throw is read as "assertion failed") | **Closed in effect, with caveats** | `session` callback throws for a suspended or deleted user. In `@auth/core` `lib/actions/session.js` a throw is logged and the response body stays empty, so the user is treated as signed out. The session cookie and the database row are **not** cleared. Verified by reading the library source, not by a live flow. |
| F-03 headers | 5 flipped | **Closed, but conflicts with main** | Adds Permissions-Policy, X-Frame-Options and a nonce CSP in middleware. |
| F-04 internal addresses in URLs | 6 flipped | **Closed for literals** | Rejected: `0177.0.0.1`, `127.1`, `[::ffff:127.0.0.1]`, ideographic-dot `127。0。0。1`, percent-encoded IP, `*.localhost`, `*.internal`. **Accepted**: `127.0.0.1.nip.io`, `localtest.me` (names that resolve to loopback). |
| F-05 rate limiting | flipped | **Partly closed** | 30 creates per minute per user; sign-in 5 per email and 30 per IP per 15 min. See open items. |
| F-06 raw URL stored | 5 flipped | **Mostly closed** | Whitespace, control characters, backslash and `https:///` rejected. Residual: percent-encoded host `https://exa%6dple.com/` accepted and stored raw. |

## Still open after #48
1. **F-05 limiter is process-local.** The author's own comment says production needs a shared limiter. On serverless each instance has its own counters, so the limits are per instance.
2. **F-05 sign-in, outside Vercel** every request shares the IP key `"unknown"`: 35 sign-ins for distinct emails gave 30 accepted and 5 refused, so anyone can lock out everyone's sign-in in dev, preview or any non-Vercel host. (On Vercel the key is `x-vercel-forwarded-for`.)
3. **F-05 per-email limit is bypassed by plus-aliases:** `same+0@` to `same+6@` all accepted (7 of 7). Only the per-IP limit stops this. Case and whitespace variants of one address are correctly counted together.
4. **F-05 sign-in with a JSON body is refused with 422** (`request.clone().formData()` throws). Works for form posts only.
5. **F-05 limiter store:** at 10,000 keys a new key is refused, so filling the map blocks new sign-ins on that instance.
6. **F-04 is input hygiene, not an SSRF defence.** Hostnames that resolve to private addresses pass. AGENTS 6 still requires a documented SSRF design (resolve, check, no redirects to private ranges) before the server fetches any user URL.
7. **Performance and CSP risk, unmeasured.** `src/app/layout.tsx` sets `dynamic = "force-dynamic"` and the middleware sets `Cache-Control: private, no-store` on every non-API route, including public offer pages, the marketing page and `/try/[code]` (observed: `private, no-store` on `/try/abc123`). PRD 11.1 and AGENTS 12 budgets (offer pages TTFB p95 400 ms, LCP 2.0 s, redirect p95 150 ms) have no baseline. Needs a measurement and an Architect decision before merge. The enforced `style-src` has no `'unsafe-inline'`, so any inline `style` attribute (Radix, motion) will be blocked. Not verified in a browser.
8. **F-02 revocation:** the session row survives suspension, and every request from a suspended user logs a library error. Suggest explicit revocation on suspend. Product behaviour for the UI (what a suspended user sees) is not specified.
9. **F-01 product decision:** the founder must decide whether commercial ladders ship disabled for launch, or what "verified source" means (Stripe connection, server key) so Backend can build the check.
10. **F-06 residual (low):** store the normalised `href`, not the raw string.
11. **F-07** (PRD asks for the Auth.js CSRF token on mutations, Origin check used instead): no change, founder decision pending.
12. **F-08** (body read before size check when no `Content-Length`): no change.
13. **F-10** no `.env.example` on main.
14. **Remaining pin on main:** `Permissions-Policy` (it only flips when #48 or equivalent lands).

## Closed independently of #48
F-09: `pnpm audit --prod` on main reports no known vulnerabilities (the `postcss` override from #37).

## Replacement PR review (5 Dec 2026)

PR #48 is superseded; do not merge it as the carrier of these findings. Current replacement ownership is:

| Finding | Replacement | Original-pin comparison | Current conclusion |
|---|---|---|---|
| F-01 fail-closed publish | #61 | The original publish pin is still expected to flip: the replacement implements fail-closed behavior (commercial ladders remain blocked until a verifier exists). The added no-slot/no-persistence assertion is still required. | Flip only after running the preserved original pin against #61; that run has not been done in this update. |
| F-02 suspended session | #62 | The original session-rejection pin is expected to flip; the new cookie and database-session-row assertions must prove revocation, beyond the throw-only behavior reviewed in #48. | Flip only after those assertions run against #62; not run in this update. |
| F-03 Permissions-Policy | #81 | The last pin remains `it.fails` while #81 is open; its merge is the stated trigger to turn it into a plain test. | Does not flip yet. |
| F-04 private/internal URL addresses | #58 | #58 changes the validator and converts the decimal, octal and hex address pins to plain tests. The visible diff supports literal-address rejection; DNS-rebinding / names resolving to loopback remain outside this validator's guarantee. | Pin flips claimed by #58 still need the original-pin run; not run in this update. |
| F-05 persistent sign-in rate limit | #78 | #78 replaces the process-local limiter with a Postgres-backed limiter. | The PR is open; no original-pin run performed here. |
| F-06 unsafe URL syntax | #59 | #59 changes the validator and converts malformed URL pins to plain tests. The visible diff covers leading/trailing whitespace, controls, backslashes and missing host syntax. | Pin flips claimed by #59 still need the original-pin run; not run in this update. |
| F-07 Origin / Sec-Fetch-Site | #81 | The original behavior pin remains expected to flip when #81's middleware lands; OQ-60 cases remain separately required. | Does not flip yet. |

The task's replacements #58, #59, #61, #62, #78 and #81 are all still open as of this review. I inspected #58 and #59's diffs but did not execute the original pins against those heads. Therefore no replacement pin is independently marked verified-flipped here. The historical #48 verification above remains evidence about #48 only.

PR #25 (old security review, zero files changed) is no longer needed as a standalone review: its actionable findings are carried by the replacement PRs above and by the existing verification record. It remains for the founder to close; QA will not close it.
