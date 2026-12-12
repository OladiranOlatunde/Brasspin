# Founder decision queue

**As of:** 12 December 2026 (OQ-66, 78, 80, 81, E-23 ruled; the rest below are still open; section A2 was added on 12 December). One row per open question, with the Architect's recommended default. Where a default is safe to build against, Backend and Frontend build against it and change one config line if you decide otherwise. "Blocks" says what waits if you do not decide. Sources are `docs/architecture/open-questions.md` (OQ-57 to OQ-64) and the ADRs named.

## A. Still open

| OQ | Question | Recommended default | Safe to build on the default? | Blocks |
|---|---|---|---|---|
| OQ-57 | Does the banned-word rule (no negated forms, R11) apply to the outbound Polar request (O-18)? | Yes. Write "Founders pay creators directly." | n/a, this is wording | The Polar request. Polar written approval was given 6 Dec for the model; the exact wording of the request still needs this |
| OQ-58 | Seeded-list cap: "about 15" or exactly 15? | Exactly 15, held in config (a new C-number) | Yes | F-34 operator script |
| OQ-59 | Who may issue a "platform integrity correction" after a statement is acknowledged, and what does the creator see? | Operator only, with a reason, an audit row, a new signed version and a fresh creator acknowledgement | Yes for the endpoint design. Do not expose it to founders | Statement revise endpoint; release gate M-06 |
| OQ-61 | What does the signed `returnTo` carry, and what happens on failure? | Sign the path plus a short expiry (10 minutes). On any failure, go to the default landing page. Secret has a name and a rotation note in the runbook | Yes | Sign-in redirect (S-10, may follow launch) |
| OQ-63 | Settlement metrics: Infinity and values beyond the safe range | Accept only safe non-negative integers. Reject everything else with the existing 422 | Yes. QA pins the case | Settlement engine guard (M-04) |
| OQ-64 | What does the `/try/[code]` p95 ≤ 150 ms target measure, and from where? | Time to first byte of the 302, from a US and an EU location, at the region chosen for hosting | Yes | The k6 gate (H-02) |
| OQ-82 | Refund terms, seller disclosure, annual renewal, existing-customer migration (replaces OQ-71, OQ-72 in part) | Drafts in the founder's review folder, not in the repository | Not published until approved | Public pricing page; legal pages |

## A2. Added 12 December 2026 (for the 14 December review)

| # | Decision needed | Recommended default | Safe to build on the default? | Blocks |
|---|---|---|---|---|
| F-1 | **RLS table groups and any dated written waiver.** Ruling 4 (7 Dec) said not waived. Which table groups must have policies before the soft launch (ADR-042: group 1 `deal_invites`, `passes`, `deals`, then groups (a) to (d), section 5), and by what date? Is a dated, written waiver acceptable for any group, and which? Also: accept the split of group 1 into A1 (#185: role and helpers, no behaviour change) and A2 (policies, service moves, migration 0014)? | Group 1 before launch, as A1 then A2; groups (a) to (d) before the announcement, each with a written dated waiver if later. Do not call RLS built until A2 merges | Yes for A1; A2 has no PR yet | Gate D-06; schedule |
| F-2 | **Polar written wording (OQ-57).** Does the banned-word rule apply to the outbound Polar request? Polar's written approval of the model is not in the repository. | Yes; write "Founders pay creators directly." Put Polar's written reply in `docs/legal-drafts/` | n/a (wording) | Gate L-01 |
| F-3 | **Legal review.** No counsel (founder decision 10). The drafts in `docs/legal-drafts/` are adapted from Basecamp's policies; address, tax handling and the Polar merchant-of-record question are unfilled or unverified. Who reads and approves, and is publishing without counsel accepted in writing? | Founder reads and approves; record the acceptance and the date; keep the pass checkout in sandbox until then | Not published until approved | Gate L-02 to L-06; real money |
| F-4 | **Flat-fee fallback if ingest slips.** Soft-launch minimum item 4: either event ingest (#173, #174) or the founder's written decision that launch offers are flat-fee with no conversion bonus. | Decide on 13 Dec: if #173 and QA's ingest tests are not green on `main` by the review, launch flat-fee and say so in writing | Yes | Gate P-10, S-02, S-03, K-07 |
| F-5 | **Is #48 still wanted?** Open since 3 Dec, conflicts with `main`; its findings are superseded or implemented differently (see `merge-order.md`). | Close it | n/a | Nothing; clears the board |
| F-6 | **Change control, five items (a) to (e)** in `prd-v1.5-change-control-draft.md` (addendum of 12 Dec): keep built paths `/acknowledge` and `/dispute`; no receipt on founder-resolved disputes and on silence; no pre-payment statement acknowledgement; statement read without inputs and payment blocks; dispute note as its own column (a migration). Stand-in decisions are marked; overrule any. | As drafted. (e) needs an ADR and a migration, so decide it last | Yes for (a) to (d) | PRD v1.5 text; #178, #187 merge notes |
| F-7 | **Record the 8 December ruling that blocks customer and revenue ladders** (OQ-S4, #182). It is cited in code and in `open-questions.md` but not in the rulings file. | Add one line to `founder-rulings-2026-12-07-b9.md` after you confirm the wording | Yes | #182 merge note |
| F-8 | **Defaults in the new tick steps** (OQ-S10 to OQ-S16, OQ-R1 to OQ-R5): terminal means the machine's terminal statuses; `settle_after` excludes the 48 h grace; deals with no deliverables never move; overdue notice goes to the founder only (US-11 says both parties). | Accept as logged | Yes | #175, #176, #177 |
| F-9 | **Slot reopen when a deal lapses** (PRD T4 says "maybe"). Not built in #176 or #177. | Do not build for the soft launch (one slot per offer in practice) | Yes | Nothing at launch |
| F-10 | **ADR-040 text changes** to `AGENTS.md`, `CLAUDE.md`, `ROLE_PROMPTS.md`. The one-file-per-PR directory is already in use. ADR-034 and ADR-037 are still marked Proposed (ruling 7 Dec: ADR-034 stays wrapper links). | Approve all three; the Architect then sets their status lines | Yes | Process hygiene |
| F-11 | **Operator integrity corrections (OQ-59, #191).** Who may issue one after acknowledgement, and what does the creator see? | Operator only, with a reason, an audit row, a new signed version and a fresh acknowledgement | Yes for the design | Gate M-06; #191 merge |

## B. Decided

| OQ | Decision | Where |
|---|---|---|
| OQ-66 | Expired invite is `expired`; no deal exists until accept; no slot held while pending | ADR-038 |
| OQ-78 | Hosting: Option A, Render paid web service and Postgres, with gates | ADR-033 |
| OQ-80 | Founding Annual Pass: $199, **30 deals**, decided before the first sale | ADR-039 |
| OQ-81 | 20 founder seats, real count, no timers | ADR-039 |
| E-23 | Subject becomes "Bonus reached: $X (provisional)". The PRD line changes through change control (PRD not edited here) | `prd-v1.5-change-control-draft.md` |
| Legal | Refunds: billing errors plus 14 days if unused; no uptime clause; no auto-renew, no second-year price promise. Drafts in `docs/legal-drafts/`, counsel review before real money | founder 7 Dec |
| OQ-56 | Idempotency-Key required on publish, statement POSTs and accept; scope user + route + key; same key with a different body gives 422; in-flight gives 409; 24 h TTL | #111 (merged) |
| OQ-60 | Reject a cookie-authenticated mutation that has neither `Origin` nor `Sec-Fetch-Site`; exempt only signature or secret endpoints | #111 (merged) |
| OQ-62 | Freeze canonical JSON, publish test vectors, store `canon_version` | #111 (merged) |
| OQ-65 | Invitee email required and locked; the token does not sign in | ADR-038 |
| OQ-66 | See A (reading to confirm) | ADR-038 |
| OQ-67 | No pay variation per invited creator in V1 | ADR-038 |
| OQ-68 | 256-bit token, 7-day lifetime, at most 10 pending invites per offer | ADR-038 |
| OQ-69 | A rebook accept also passes through `awaiting_confirmation` | ADR-038 |
| OQ-70, 73, 74 | No clock on Campaign Pass; badge goes to annual holders; one launch is one offer | ADR-035 |
| OQ-75, 76, 77 | Close submitted applications when applications are switched off; "board off, applications on" supported; Backend owns `src/config/**` | ADR-036 |
| Cap | Founding Annual Pass is capped at 20 deals | ADR-039 |
| D-29 | Polar written approval given 6 Dec 2026 | founder |

## C. Corrections made on 6 December

- The 5 December summary of invite limits gave a 128-bit token and 14 days. Both are withdrawn. ADR-038 keeps 256 bits and the founder-given 7 days.
- ADR numbering: invite-first was ADR-034, which clashes with the wrapper-links ADR already on main. It is now ADR-038. The Backend branch `backend/invite-first` still says ADR-034 in its text and needs a one-line fix.
- Open question numbers: OQ-78 is hosting (ADR-033), so the pass questions are OQ-80 and OQ-81.
