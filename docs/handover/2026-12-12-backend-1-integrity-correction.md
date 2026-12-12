# US-10 and US-11 · OQ-59 internal correction workflow

**Partial.** On the completed-deal path, `src/server/statements/correction.ts` plans a sequential version using the single settlement engine. `correction.drizzle.ts` locks the deal, reads the latest statement, checks frozen terms and prior inputs, reuses the statement repository's conversion count and writes the version and its signed proof in one transaction. A separate creator action verifies the proof and records an audit entry for the current version. The original receipt, payment confirmations and deal state stay unchanged. No schema changes.

## Security and decisions

- An authenticated operator supplies a reason and the version being corrected. Only server code may supply the principal, signing provider, count and flags. The current public APIs do not call this service. No new public route, key or signing algorithm is configured. Tests generate ephemeral keys.
- The correction reason, signature and cleared codes are in audit data. The summary field read by #187 contains only `integrity_correction`. Architect review is needed for the ADR-015 storage difference. See OQ-59 in `docs/architecture/open-questions.md`.
- US-10 describes re-including held conversions once cleared. The implementation requires all deal flags cleared and a higher verified count. It preserves original deliverables and the founder's original review decision. It does not implement reductions, other metric changes, or corrections of payment information. The current data cannot prove a one-to-one mapping from cleared deal flags to recounted events. Confirm that association with the counted-event owner before enabling production use.
- The separate creator acknowledgement is a version-specific audit entry. It does not call the payment acknowledgement action. Duplicate creator answers are idempotent. A stale version fails the current-version check.

## Evidence

`DATABASE_URL=postgres://postgres@127.0.0.1:55432/correction_test pnpm exec vitest run src/server/statements` passed 34 tests in 3 files, including 10 new cases.

| Acceptance | Observed cases |
|---|---|
| US-10, US-11, R14 sequential recomputation and preservation | 1 planner case |
| OQ-59 signature binds version, reason, deal and calculated amounts | 1 planner case |
| R29 and OQ-59 operator only | 2 principal cases |
| OQ-59 require reason, reject unexpected adjustments and actor overrides | 4 input cases |
| INV-13 and US-10 reject corrupt history, invalid metrics and uncleared flags | 1 planner case |
| OQ-39 and OQ-59 versioned creator answer, party isolation, signature failure, stale and repeated calls, original payment and receipt preserved | 1 real Postgres case in `repository.db.test.ts` |

**Blocked for release.** Wire a server-owned signing and verification provider with key rotation, authenticated operator and creator callers, and reviewed event evidence. The service takes authenticated identities separately from input. Never pass caller-supplied role claims. End-to-end HTTP authentication, replay protection and production signing have not been exercised. No CI observed here.
