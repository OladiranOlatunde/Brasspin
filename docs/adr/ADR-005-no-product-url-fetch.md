# ADR-005: No product URL fetch at launch; format-only check

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R4, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R4 (OQ-19): no product URL fetch at launch. Format-only check." |
| **Resolves** | OQ-19 |
| **Changes PRD text?** | No for the product URL fetch (the PRD defines none). **Question below** on tick T19. FES-001 §14.4 F-2 and §15.5 need amendment. |

## 1. Context

*Requirement.* `AGENTS.md` §6 forbids a server-side fetch of a user-supplied URL without a documented SSRF design (allowlist, timeout, no private ranges, no redirects to private ranges). FES-001 §14.4 F-2 and §15.5 require the server to fetch the product URL's title, favicon and OG image, and make "Product reachable" a blocking publish check. No SSRF design exists (OQ-19).

## 2. Decision

*Approved decision.* At launch the server does not fetch the product URL. The only check is on the format of the string.

*Proposal (Architect, for Backend to confirm).* The format check parses with the WHATWG `URL` class and requires: an absolute URL, `https` scheme only, a hostname, no userinfo, no IP-literal host, and a maximum length from config. No network call is made.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Fetch with an SSRF design (allowlist, timeout, private-range blocks) | Needs a design and QA/Security review before launch. Founder deferred it |
| Fetch behind a feature flag | Same design is still required |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: this was the one user-URL fetch path in the product, so removing it removes the largest SSRF surface from the launch.

## 5. Consequences

- Removed from FES-001: title, favicon and OG image auto-fill (§14.4 F-2) and the "Product reachable" publish check (§15.5). The founder types the startup name. Logo is a manual upload only (upload kinds remain OQ-06).
- A dead or hostile URL can be published. Existing controls still apply: the redirect uses only the stored, validated destination, every link page has "Report this page" (EC-35), and the operator can unpublish (EC-28).
- Reopening this needs an SSRF design and a QA/Security review first.

## 6. Risks

| Risk | Note |
|---|---|
| Founders publish broken links; creators' traffic is wasted | Founder sees the product URL in the preview. Detect through reports |
| A founder points the destination at a hostile site | Reports, operator unpublish. Not prevented |

## 7. Not decided by this ruling

**Question for the founder (one):** PRD tick **T19** ("Wrapper health: destination reachability checks, warn only") also fetches a URL derived from the product URL, and EC-36 relies on it ("founder is alerted by T19"). Does R4 also switch off that check at launch? **Recommendation: yes.** It is the same kind of fetch and the same missing design. If yes, EC-36's alert and the "Temporarily unavailable" button state are dropped at launch, and the PRD needs a matching edit. Until answered, nobody builds T19's fetch.

## 8. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R4) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
