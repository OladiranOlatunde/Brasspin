# Founder decision queue

**As of:** 6 December 2026. One row per open question, with the Architect's recommended default. Where a default is safe to build against, Backend and Frontend build against it and change one config line if you decide otherwise. "Blocks" says what waits if you do not decide. Sources are `docs/architecture/open-questions.md` (OQ-57 to OQ-64) and the ADRs named.

## A. Still open

| OQ | Question | Recommended default | Safe to build on the default? | Blocks |
|---|---|---|---|---|
| OQ-57 | Does the banned-word rule (no negated forms, R11) apply to the outbound Polar request (O-18)? | Yes. Write "Founders pay creators directly." | n/a, this is wording | The Polar request. Polar written approval was given 6 Dec for the model; the exact wording of the request still needs this |
| OQ-58 | Seeded-list cap: "about 15" or exactly 15? | Exactly 15, held in config (a new C-number) | Yes | F-34 operator script |
| OQ-59 | Who may issue a "platform integrity correction" after a statement is acknowledged, and what does the creator see? | Operator only, with a reason, an audit row, a new signed version and a fresh creator acknowledgement | Yes for the endpoint design. Do not expose it to founders | Statement revise endpoint; release gate M-06 |
| OQ-61 | What does the signed `returnTo` carry, and what happens on failure? | Sign the path plus a short expiry (10 minutes). On any failure, go to the default landing page. Secret has a name and a rotation note in the runbook | Yes | Sign-in redirect (S-10, may follow launch) |
| OQ-63 | Settlement metrics: Infinity and values beyond the safe range | Accept only safe non-negative integers. Reject everything else with the existing 422 | Yes. QA pins the case | Settlement engine guard (M-04) |
| OQ-64 | What does the `/try/[code]` p95 ≤ 150 ms target measure, and from where? | Time to first byte of the 302, from a US and an EU location, at the region chosen for hosting | Yes | The k6 gate (H-02) |
| OQ-78 | Hosting choice (ADR-033) | Option A: Render paid web service and Postgres, about $13 a month. Vercel Pro is rejected. Prices are dated 5 Dec and not confirmed at checkout | No. Needs your choice | Deploy; H-01 |
| OQ-80 | With the 20-deal cap, the Founding Annual Pass ($199) costs $9.95 per deal at the cap. A full Campaign Pass costs $9.80. The annual pass is never cheaper per deal | (a) keep $199, raise the cap to at least 30 deals ($6.63 per deal). Alternatives: (b) keep 20 deals, lower the price to $149 ($7.45 per deal); (c) keep both and sell on flexibility only | Yes, with `FOUNDING_ANNUAL_MAX_DEALS` 20 and price 19900 as the config values | The pricing page copy and the pass config test |
| OQ-81 | Is the Founding Annual Pass still limited to the first 20 founders? | Yes, keep 20 seats. Config constant | Yes | Pricing page seat counter |
| OQ-82 | Refund terms, seller disclosure, annual renewal, existing-customer migration (replaces OQ-71, OQ-72 in part) | Drafts in the founder's review folder, not in the repository | Not published until approved | Public pricing page; legal pages |
| OQ-66 reading | The 6 Dec ruling said an unaccepted expired invite is "`expired`, not `expired_unconfirmed`". The ADR reads this as: invite row `expired`, deal `cancelled` with reason `invite_expired`, no new deal state | Confirm that reading | Yes | Backend's tick expiry step |

## B. Decided

| OQ | Decision | Where |
|---|---|---|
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
