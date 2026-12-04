# Architecture decision records

ADRs live here (ADR-008). Open questions live in `docs/architecture/open-questions.md`.

Each ADR records: status, context, decision, alternatives, rationale, consequences, risks, approval. Claims are tagged *approved decision*, *requirement*, *existing implementation*, *proposal*, *unverified assumption* or *open decision* (`AGENTS.md` §2). An Architect proposal is never presented as a founder decision.

## Index

| ADR | Title | Ruling | Status | Changes PRD text |
|---|---|---|---|---|
| [001](ADR-001-stack.md) | Technology stack | O-1 (D-01, D-32) | Proposed; founder has not confirmed | No |
| [002](ADR-002-source-layout.md) | Source layout is `src/` | R1 | Accepted | Wording only |
| [003](ADR-003-mutations-via-rest.md) | Every mutation is REST under `/api/v1` | R2 | Accepted | No (FES changes) |
| [004](ADR-004-offer-title-and-draft-columns.md) | Offer title; nullable draft columns | R3 | Accepted; PRD change control pending | **Yes** |
| [005](ADR-005-no-product-url-fetch.md) | No product URL fetch at launch | R4 | Accepted; one question on T19 | No (FES changes) |
| [006](ADR-006-settlement-lint-exemption.md) | Settlement folder lint exemption | R5 | Accepted | No (FES changes) |
| [007](ADR-007-remove-performance-only-pay-mode.md) | Remove "performance only" pay mode | R6 | Accepted; PRD change control pending | **Yes** |
| [008](ADR-008-adr-and-open-question-locations.md) | ADR and open-question locations | R7 | Accepted | No |
| [009](ADR-009-docs-stubs-chore-pr.md) | Docs stubs in a chore PR | R8 | Accepted; stubs not yet created | No |
| [010](ADR-010-deal-default-status-and-dispute-exits.md) | Deal default status; `disputed` exits | R9 | Accepted; exit details await confirmation | In effect, yes |
| [011](ADR-011-bonus-tier-monotonicity.md) | Bonus tier monotonicity | R10 | Accepted; PRD change control pending | **Yes** |
| [012](ADR-012-banned-word-negated-forms.md) | Banned word includes negated forms | R11 | Accepted | No (FES changes) |
| [013](ADR-013-founding-partner-badge-only.md) | Founding Partner is the badge only | R12 | Accepted | Closes O-15 |
| [014](ADR-014-soft-launch-outreach-limit.md) | Soft-launch outreach limit | R13 | Accepted | No |
| [015](ADR-015-statement-versions-sequential.md) | Sequential statement versions, no cap | R14 | Accepted; PRD change control pending | **Yes** |
| [016](ADR-016-rate-limits-append-only-role-idempotency.md) | Rate limit, append-only role, Idempotency-Key | R15 | Accepted | In effect, partly |
| [017](ADR-017-draft-policy-defaults.md) | Draft refund, support, suspension policy | R16 | Accepted as draft; counsel pending (O-21) | No |

## Founder-owned text that now disagrees with a ruling

The Architect does not edit these. The founder amends them, through PRD §1.5 change control where it applies.

| Document and place | Needed change | ADR |
|---|---|---|
| `AGENTS.md` §3 "Layout", §4.6 | `src/` layout; constants at `src/config/constants.ts`, not `/lib/config.ts` | 002 |
| `AGENTS.md` §2, §13; `CLAUDE.md` lines 13, 32; `docs/agents/ROLE_PROMPTS.md` lines 14, 18, 52, 173, 182 | Open questions are at `docs/architecture/open-questions.md` | 008, 009 |
| `AGENTS.md` §12 | Drop the "server actions p95" budget | 003 |
| `AGENTS.md` §5 banned claims | State that negated forms are banned | 012 |
| PRD §10.2 repo layout, §10.3 | Source paths | 002 |
| PRD §10.4.2 `offers` | Eleven columns nullable while draft; published-complete CHECK | 004 |
| PRD C-16, F-04, Appendix J row 35 | Remove "unless rev-share-only" and the Rev-share-only label | 007 |
| PRD Appendix E `validateTerms`, §7.5.2 | Non-decreasing tier amounts | 011 |
| PRD US-10, US-11, §10.5.5, §10.6.2 | Remove "once" from statement revision | 015 |
| PRD §10.4.2 `deals.status` default, §10.5.3 | Default `awaiting_confirmation`; `disputed` exits | 010 |
| PRD §10.6.1 | `Idempotency-Key` required on the endpoints in ADR-016 | 016 |
| PRD Appendix C O-15, Appendix J row 47 | Badge only | 013 |
| PRD O-18 wording | Decide whether the banned-word rule applies to the Polar request | 012 |
| FES-001 ER-07, ER-14, §10.1 | Mutations are REST, not server actions | 003 |
| FES-001 §14.4 F-2, §15.5 | Remove product URL fetch and the "Product reachable" check | 005 |
| FES-001 §9.5 | Settlement folder exemption | 006 |
| FES-001 §15.3, §14.5 C-2, `ob.err.pay.min` | Remove "Performance only" | 007 |
| FES-001 `land.microcopy`, §18.6 | Remove the banned word; use "Founders pay creators directly." | 012 |
| FES-001 §5 tree | Add domain, migrations, emails, tests placements | 002 |
