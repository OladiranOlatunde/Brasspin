# Threat model — design only
PRD 10.8/10.10, AGENTS 6, QA [#38](https://github.com/OladiranOlatunde/Brasspin/pull/38).

| Boundary | Threat | Proposed mitigation and test |
|---|---|---|
| Pixel ingest | Forgery and replay | Untrusted browser events; validate site/domain, deduplicate, rate limit. Signed server events require HMAC and timestamp. Test invalid signatures and duplicates. |
| User URL | SSRF F-04/F-06 | No fetch at launch (ADR-005/028). Reject malformed URLs and IP literals. Future fetch requires DNS/private range checks, redirect revalidation, egress restrictions and timeouts. Test rebinding. |
| Tracking link | Bots, self-referral, destination substitution | Stored validated destination only; no cookies or third-party requests before play; salted hashes and abuse flags. Test prefetch and tampering. |
| Session | Suspended account F-02, CSRF F-07, tenant leaks | Recheck status, central authorization, RLS, secure cookies, approved Origin policy and signed returnTo. Test real DB isolation and revoked sessions. |
| Commercial source | F-01 | Fail closed until verified source and machine guard; test no slot consumption. |

Needs another lane: Backend controls, QA runtime tests, founder decisions OQ-60/61. F-03 and F-05 owned elsewhere. No live verification claimed.
