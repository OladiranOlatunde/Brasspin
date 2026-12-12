# .env.example pass-checkout variables and drift test (PR pending)

**Lane:** backend · **Date:** 2026-12-08 · **Branch:** backend2/env-example-pass · **Base:** main

## What changed and why
Wave 2 task 0.2. `.env.example` omitted `PASS_CHECKOUT_ENABLED`, `PASS_SELLER_NAME` and `PASS_REFUND_URL`, which `readCheckoutGate` in `src/config/feature-flags.ts` reads. They are added with comments (flag must be exactly "true"; seller name 1 to 120 characters; refund address is https or a site path). Placeholders are `false` and blank, so a copied file keeps checkout closed and nothing resembles a secret.

A new test, `src/config/env-example.test.ts`, scans non-test source in `src/` and `scripts/` plus the root tool configs for `process.env.X`, `process.env["X"]`, `source.X` and `env.X`, and fails when `.env.example` omits a variable read. The allowlist of allowed-absent variables is explicit and empty: NODE_ENV and CI are already listed, and no VERCEL_* variable is read today. A listed-but-unread variable only prints a warning.

## Files
- `.env.example`
- `src/config/env-example.test.ts`
- `docs/handover/2026-12-08-backend-env-example-pass.md`

## What I ran and saw
- Test green with the three lines present: 4 of 4 passed.
- Red proof: removed `PASS_REFUND_URL=`; the test failed with "Add these to .env.example with a comment: PASS_REFUND_URL (read in src/config/feature-flags.ts)"; line restored.
- No other missing variables were found.
- Full lint, typecheck and test counts: see the PR report.

## Open issues and risks
The scan is text-based, so a variable read through a differently named object (not `process.env`, `source` or `env`) would be missed. BASE_URL and TRY_CODE (k6 staging test, not in the repo) trigger the warn-only message.

## Decisions needed
None.

## Next steps
Founder fills `PASS_SELLER_NAME` and `PASS_REFUND_URL` per environment when opening checkout.
