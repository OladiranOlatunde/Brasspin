# ADR-014: Soft-launch outreach is limited to the seeded list

| | |
|---|---|
| **Status** | **Accepted.** Founder ruling R13, 3 December 2026. |
| **Date** | 3 December 2026 |
| **Author** | Principal Software Architect (records the ruling; did not make it) |
| **Ruling (verbatim)** | "R13: soft-launch outreach is limited to the seeded list of about 15 founders." |
| **Resolves** | No OQ entry. Confirms PRD §7.9 and R25 |
| **Changes PRD text?** | No. This matches PRD §7.9 item 5 ("the only permitted manual outreach in V1") |

## 1. Context

*Requirement.* PRD §7.9 (F-34): an operator script takes a CSV of about 15 target founders, creates draft offers with claim tokens, and sends one email each. Claim tokens expire after C-44 days. Risk R25 is that seeded outreach is treated as spam; its mitigations are one email, a clear reason, one-click opt-out, and 15 targets. PRD §15: soft launch on Tuesday 15 December to the prepared list, first 10 founders invited.

## 2. Decision

*Approved decision.* Outreach for the soft launch goes only to the seeded list, through the F-34 flow. No other outreach: no cold email, no direct messages, no community or social posting aimed at recruiting founders.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Wider soft launch | Founder limited it. Raises R25 spam risk |

## 4. Rationale

Founder ruling; no rationale was supplied. Architect's reading: it keeps the launch inside the one outreach path the PRD already designs controls for.

## 5. Consequences

- *Assumption, unverified.* "About 15" does not change the PRD cap. The script is limited to 15 targets (§7.9 item 5). No C-xx constant holds that number on main. If the script enforces it, the value comes from config. Founder to confirm that 15 is the cap.
- The seeded list itself is not in the repository. Its existence is unverified.
- This ruling covers soft-launch outreach. The public announcement stays behind the PRD §14.3 gate (at least 10 genuine Founding Partner offers live, pixel path verified on a live external domain, checkout approved). It is neither allowed nor ruled out here.
- Content checks `docs/launch/outreach-variants.md` for variants that address anyone outside the seeded list.
- The email must say why the person received it and offer one-click "don't contact me" (PRD §7.9 item 4). Target contact data is stored as hashes only (`claim_tokens.target_email_hash`).

## 6. Risks

| Risk | Note |
|---|---|
| Spam complaints above 2% (PRD R25 trigger) | Operator watches complaints; stop sending if hit |
| Founders forward their claim link | Token alone is not enough; email verification is required (§7.9 item 3) |

## 7. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Ruled (R13) | 3 Dec 2026 |
| Principal Software Architect | Recorded | 3 Dec 2026 |
