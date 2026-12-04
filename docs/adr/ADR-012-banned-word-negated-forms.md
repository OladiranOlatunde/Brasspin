# ADR-012: The banned word stays banned, negated forms included

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R11, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R11: keep the ban on the word "escrow". Do not use negated forms either. Use "Founders pay creators directly."" |
| **Resolves** | The conflict inside FES-001 between §19.4 (never-say list) and `land.microcopy` / §18.6 (which use the word). Not an OQ entry |
| **Changes PRD text?** | No behaviour change. FES-001 `land.microcopy` and §18.6 need amendment |

This document is outside the CI scope named below and quotes the banned word only to define the rule.

## 1. Context

*Requirement.* `AGENTS.md` §5 bans "escrow" in code, copy and design. FES-001 §19.4 says a CI check fails on a match, yet FES `land.microcopy` reads "No commission. No escrow. No creator fees." `docs/launch/landing-page-copy.md` Note 1 proposed a replacement and asked the founder to decide.

*Existing implementation (verified).* `tests/invariants/k3-terminology.test.ts` scans `src/` for `escrow|wallet|payout`, any case, including comments. Its header records this conflict and follows the ban. It does not scan `docs/`.

## 2. Decision

*Approved decision.*

1. The ban covers product copy, UI, `content` files, emails, code and comments in `src/`.
2. **Negated forms are banned equally.** "No …", "not an …", "without …", "zero …" followed by the word are all out.
3. The approved line is **"Founders pay creators directly."**
4. The behaviour prohibition is unchanged: Brasspin never holds, moves or escrows creator money (PRD K3, `AGENTS.md` §5).

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Keep the FES string and exempt it from the CI grep | Founder chose to keep the ban |
| Allow negated forms only | Founder ruled they are banned too |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: copy should state what happens (founders pay creators directly), not name the thing it is not.

## 5. Consequences

- `land.microcopy` becomes a line that includes "Founders pay creators directly." The rest of the line ("No commission", "No creator fees") is for Content and the founder. `landing-page-copy.md` Note 1 proposed "No commission in V1. No creator fees. You pay creators directly." That wording uses "You", not the ruled sentence, so it needs a re-draft. Content owns it; this PR does not edit it.
- FES-001 `land.microcopy`, §18.6 and any other string carrying the word need amendment (founder).
- The CI grep in FES §19.4 must cover negated forms. A single-word match already does.
- Scope gap: neither the invariants test nor a `content` grep covers `docs/`. Internal documents (PRD, `AGENTS.md`, ADRs) must name the prohibition and are left alone.

## 6. Risks

| Risk | Note |
|---|---|
| Outbound text to a payment provider | PRD O-18 describes the product to Polar with the word in a negated form. It is not product copy. **Question for the founder:** apply R11 there too? Recommendation: yes, and say "Founders pay creators directly" |
| Copy in emails or help pages carries the word | Content lane sweep. Only `landing-page-copy.md` matched in `docs/` outside the PRD, FES and agent rules |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R11) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
| QA / Security | Pending review | |
