# ADR-025: Sign-in returnTo is an allowlist plus an HMAC signature

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R24, 4 December 2026. |
| **Date** | 4 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R24: sign-in returnTo is an allowlist plus an HMAC signature using a server secret." |
| **Resolves** | Frontend question in PR #43: FES asks for a signed returnTo; Frontend did an allowlist only |
| **Changes PRD text?** | No. FES-001 §14.5 and the sign-in screen spec are unchanged. |

## 1. Context

*Requirement.* FES asks for a signed `returnTo`. *Existing implementation.* Frontend (PR #43) validates `returnTo` against an allowlist only, because signing needs a server secret and Frontend may not touch server code. *Requirement.* AGENTS.md §6: no open redirects.

## 2. Decision

*Approved decision.* The return path is accepted only if it matches the allowlist and carries a valid HMAC signature computed with a server secret. Backend owns the signing and verification; Frontend only passes the signed value through.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Allowlist only | a forged path inside the allowlist still redirects a user. |

## 4. Rationale

Founder ruling; no rationale was supplied.

## 5. Consequences

- Backend adds the signer and verifier and a server-only secret in `src/config/env.ts` (name chosen by Backend).
- The payload, expiry and failure behaviour are not in the ruling (open: OQ-61).
- Frontend's allowlist stays as the second check.

## 6. Risks

A missing or rotated secret breaks sign-in redirects. Mitigation: fail to the default landing page, never to an arbitrary URL.

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R24) | 4 December 2026 |
| Principal Software Architect | Recorded | 4 December 2026 |
| QA / Security | Pending review | |
