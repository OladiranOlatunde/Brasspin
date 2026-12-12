# PRD v1.5 change-control draft: invite-first deals

**Status:** **Draft for founder review. Not approved. The PRD is not edited by this document.** PRD §1.5 requires an ADR, a version and Appendix B update, and founder approval before any PRD text changes.
**Date:** 5 December 2026. **Author:** Principal Software Architect.
**Basis:** founder decision of 5 December 2026, item 1 ("Invite-first deals (BYOC) are a front door... Do not replace the rest of the product."). ADR: `docs/adr/ADR-038-invite-first-deals.md` (Proposed).
**Line numbers** refer to `docs/Brasspin_PRD.md` on `origin/main` at 49f409c (version 1.4). They will move if other PRD edits land first; re-check before applying.

Scope of this draft: invite-first deals only. The other 5 December decisions have their own ADRs and their own line lists: the feature flags (ADR-036) and the two passes (ADR-035). A v1.5 change log should cite all three ADRs once the founder approves them. The decision that auto-verification of a live post works only for YouTube (founder decision 3) has no ADR assigned yet and is not drafted here.

## 1. Change-log rows for §1.5.1 (proposed)

| Change | ADR | PRD location | Change |
|---|---|---|---|
| Invite-first deals | ADR-038 | §3.4; US-05; US-14; new US-16; F-47; new F-50; §10.4.2 `deals`; §10.5.3; §10.6.2; §10.11; INV-01, INV-05; Appendix C and B | A founder can invite a creator to an offer. The invite creates a deal in `invited`. The creator accepts through a single-use token, then confirms within 72 hours as in R22. No application step. Applications stay in the product and are hidden by a flag (ADR-036) |

## 2. Edits to existing lines

| # | PRD line | Current text (abridged) | Proposed text |
|---|---|---|---|
| 1 | 12 | `Version | 1.4 (founder change control of 4 December 2026 ...` | Version 1.5, with the date of approval and a reference to §1.5.1 |
| 2 | 134 to 149 | §1.5.1 change log for version 1.4 | Add a version 1.5 block and the row in section 1 above |
| 3 | 309 | "The loop is: publish → apply → accept → deliver → measure → settle → confirm → rebook." | "The loop is: publish → apply or invite → accept → deliver → measure → settle → confirm → rebook." |
| 4 | 1304 to 1311 (US-14, "Free rebook") | "Given a deal with creator X is "completed" / When I click "Rebook X" / Then a new draft deal is created ... And the creator receives an invitation they can accept or decline" | Keep. Add: "The invitation uses the same `invited` state and the same confirmation step as an invite sent to a creator who has no account (US-16)." |
| 5 | 1318 to 1320 (US-14, "Creator declines a rebook") | "the deal is "cancelled" with reason "declined" and no reliability event is logged" | Keep. Add: "The same rule applies to any invited creator who declines." |
| 6 | 1405 (F-47) | "After the founder accepts, the deal waits in `awaiting_confirmation`; the creator sees the frozen terms ..." | "After the founder accepts an application, or after an invited creator accepts an invitation, the deal waits in `awaiting_confirmation`; ..." (rest unchanged) |
| 7 | 2426 | `application_id uuid unique references applications(id), -- null for free rebooks` | `... -- null for free rebooks and invite-first deals` |
| 8 | 2429 | `creator_id uuid not null references creators(id),` | `creator_id uuid references creators(id), -- null only while status = 'invited'`. Add: `check (status = 'invited' or creator_id is not null)` |
| 9 | 2423 to 2442 (new tables, after the `deals` block) | none | Add `deal_invites` and `invite_suppressions` (columns in ADR-038 §2.9 and `data-model.md` §14) |
| 10 | 2897 | `(invited) --creator accepts--> active          (free rebooks only)` | Replace with the six lines in section 3 below |
| 11 | 2980 to 2981 (§10.6.2) | `POST /deals/{id}/rebook` ... `POST /deals/{id}/accept-invite` · `/decline-invite` | Keep, noting "for creators who already have an account (rebooks)". Add the invite endpoints in section 4 below |
| 12 | 3254 (INV-01) | "`offers.slots_filled` equals count of non-cancelled deals for the offer" | "`offers.slots_filled` equals the count of deals for the offer that hold a slot: every status except `cancelled`, `expired_unconfirmed` and `lapsed`" (aligns with OQ-38) |
| 13 | 3258 (INV-05) | "No deal sits in a state past its deadline by more than 1 hour" | Unchanged text. Note that `invited` now has a deadline (7 days from the latest send) |
| 14 | 3314 (after T20) | last tick row | Add a row for invite expiry (section 5). Number to be assigned after PR #108 (tick) merges |
| 15 | 2250 (after C-56) | last constant row | Add the constants in section 6 |
| 16 | 3788 (after D-49) | last decision row | Add decision D-50 (section 7). D-51 and D-52 are reserved for the flags and the passes |
| 17 | 1820 (after E-29) | last email row | Add the emails in section 8 |
| 18 | 2051 to 2053 (S table) | last screen rows | Add the screens in section 9 |
| 19 | 1405 (feature table that holds F-47) | F-47 row | Add F-50 as a row in the same table (section 10). F-48 (booking link, line 1470) "reuses ... the invite flow" and stays out of scope |
| 20 | 1376 to 1378 (end of US-15, before "# 7. Features and functionality") | end of §6 | Add US-16 (section 11) |
| 21 | 762 (US-05 description) | "As a founder, I see applicants side by side and accept one or more. ..." | Add one sentence: "A founder can also invite a creator directly (US-16); an invited creator's acceptance leads to the same confirmation step." No Gherkin change |

## 3. Replacement for line 2897 (§10.5.3 deal state machine)

```
(founder sends invite) --> invited              (invite-first; slot taken; terms frozen; creator_id null)
invited --creator accepts (token + signed in as the invited address)--> awaiting_confirmation
invited --creator declines--> cancelled         (reason declined; no reliability event; slot released)
invited --founder revokes, or offer closed--> cancelled   (slot released)
invited --7 days from latest send--> expired_unconfirmed  (slot released; no reliability event)
(invited, known creator, rebook) --creator accepts--> awaiting_confirmation
```

The existing line `awaiting_confirmation --creator confirms within 72 h (C-53)--> active` (line 2895) is unchanged. The existing line `(invited) --creator accepts--> active (free rebooks only)` is removed: a rebook invite now also passes through `awaiting_confirmation`. *Question for the founder, tagged as an open decision:* ADR-038 makes this change for rebooks too, so that one confirmation rule (R22) applies to every deal. If rebooks should keep going straight to `active`, line 2897 stays for the rebook path only.

## 4. New endpoint rows for §10.6.2

| Area | Method + path | Who | Purpose |
|---|---|---|---|
| Invites | `POST /offers/{id}/invites` | Founder, owner | Create invite, deal and slot hold; send email. `Idempotency-Key` required |
| | `GET /offers/{id}/invites` | Founder, owner | List invites and their status |
| | `POST /deals/{id}/invite/resend` · `/revoke` | Founder | New token and email; cancel. `Idempotency-Key` required |
| | `GET /invites/{token}` | Token holder | Read-only invite view; no cookies |
| | `POST /invites/{token}/accept` | Signed-in creator | Bind creator, move to `awaiting_confirmation`. `Idempotency-Key` required |
| | `POST /invites/{token}/decline` · `/stop` | Token holder | Decline; suppress the address. `Idempotency-Key` required |

§10.6.1 text to add: "Invite tokens are 256-bit random values, stored only as a SHA-256 hash, valid 7 days from the latest send, and consumed at accept."

## 5. New tick row (after T20)

| Step | When | Action |
|---|---|---|
| T-invite (number open) | Every tick | `invited` deals whose invite has `expires_at <= now` and no `consumed_at`: move to `expired_unconfirmed`, release the slot, clear `invitee_email`, write `audit_log`, send the founder one notice |

Safe to re-run; selects with `FOR UPDATE SKIP LOCKED` like the other steps.

## 6. New constants (after C-56)

| ID | Name | Value | Note |
|---|---|---|---|
| C-57 | `INVITE_TTL_DAYS` | 7 | Founder-given. From the latest send |
| C-58 | `INVITE_MAX_SENDS` | 3 (proposal) | Founder to set |
| C-59 | `INVITE_RESEND_COOLDOWN_MINUTES` | 60 (proposal) | Founder to set |
| C-60 | `INVITES_PER_FOUNDER_PER_DAY` | 20 (proposal) | Mirrors the 20 applications per user per day in §11.3 |
| C-61 | `INVITES_PER_ADDRESS_PER_DAY` | 3 (proposal) | Across all founders |

The numbers C-57 to C-61 are placeholders. ADR-035 and ADR-036 also propose constants; assign numbers when the three are approved together.

## 7. New decision row (after D-49)

| D-50 | Invite-first deals are a front door: a founder can invite a creator to an offer; no application step; the rest of the product is unchanged (ADR-038) | **Locked** once approved. Today: founder decision of 5 Dec 2026, design Proposed |

## 8. New emails (after E-29)

| ID | Name | To | Subject (proposal) | Primary action |
|---|---|---|---|---|
| E-30 | Invitation | Invited creator | "{Founder} invited you to work together" | Open invitation |
| E-31 | Invitation reminder (resend) | Invited creator | Same subject | Open invitation |
| E-32 | Invitation accepted | Founder | "{Creator} accepted. They have 72 hours to confirm." | View deal |
| E-33 | Invitation declined or expired | Founder | "{Creator} can't take this one" / "Your invitation expired" | Send another |

Rules: E-30 and E-31 say why the person got the email and carry "I don't know this person" and "Stop emails". Copy lives in the content layer and avoids the banned claims (FES-001 §19.4, ADR-012).

## 9. New screens (after S-39)

| ID | Screen | Who | Primary action |
|---|---|---|---|
| S-41 | Invite page `/invite/[token]` | Token holder | "Accept invitation" |
| S-42 | Accept form (display name, 18 or older) | Creator without a profile | "Accept and continue" |
| S-43 | Founder's invite panel on the offer | Founder | "Send invitation" |

S-41 is mobile first. It shows the founder's product, the brief, the pay terms, the dates, the rights and the terms fingerprint, read-only.

## 10. New feature row (same table as F-47)

| **F-50** | **Invite-first deals** | A founder who already knows a creator can start a deal in minutes, with no application step | A founder sends a single-use invitation for a live offer. The invite holds one slot and freezes the terms. The creator opens the link on a phone, accepts, signs in with a magic link if needed, and confirms the same terms within 72 hours (F-47). Decline, revoke and expiry release the slot with no reliability event. | US-16 passes | P0 · M · founder decision 5 Dec 2026 |

## 11. New user story (after US-15): draft Gherkin

```gherkin
US-16 - Invite a creator I already know

Scenario: Founder sends an invitation
  Given I have a live offer with a free slot
  When I enter a creator's email and press "Send invitation"
  Then a deal is created in "invited" with a frozen copy of the terms and a terms hash
  And slots_filled increases by 1
  And the creator is emailed a link that works for 7 days

Scenario: Creator opens the link without an account
  Given I received an invitation
  When I open the link on my phone
  Then I see the product, the brief, the pay terms, the dates and the rights
  And I do not need an account to read them or to decline

Scenario: Creator accepts and signs in
  When I press "Accept invitation"
  And I am not signed in
  Then a sign-in link is sent to the invited address only
  And after I open it I am returned to the invitation
  And I enter my display name and confirm I am 18 or older
  And the deal becomes "awaiting_confirmation" with a 72-hour confirm_by time
  And the invitation link cannot be used again

Scenario: A different address cannot accept
  Given the invitation was sent to a@example.com
  When I sign in as b@example.com and open the link
  Then I see that the invitation was sent to a***@example.com
  And I cannot accept it

Scenario: Creator confirms the same terms
  Given the deal is "awaiting_confirmation"
  When I press "Confirm these terms" within 72 hours
  Then the deal becomes "active", tracking links are created and the Creator Kit is generated

Scenario: Creator declines
  When I press "Decline"
  Then the deal is "cancelled" with reason "declined", the slot reopens
  And no reliability event is recorded

Scenario: Invitation expires
  Given 7 days pass since the latest send and nobody accepted
  Then the deal becomes "expired_unconfirmed" and the slot reopens
  And no reliability event is recorded

Scenario: Founder revokes or resends
  When I revoke, the deal is "cancelled", the slot reopens and the old link stops working
  When I resend, a new link is sent, the old link stops working and the 7 days restart

Scenario: Offer is paused
  Given a creator has an open invitation and I pause the offer
  When the creator presses "Accept invitation"
  Then they see "This offer is paused" and nothing changes

Scenario: Offer is full
  Given slots_total is 1 and one invitation is open
  When I try to send a second invitation
  Then I see "All spots are filled" and nothing changes
  And the first creator can still accept

Scenario: Someone who does not know the founder
  When the recipient presses "I don't know this person"
  Then the address is suppressed for every founder and the link stops working

Scenario: Applications are off
  Given APPLICATIONS_ENABLED is off
  Then invitations still work end to end
```

Edge cases: a typo in the address (the creator never gets the email; the founder revokes and sends again); a creator who already has an account is signed in and skips the form; the founder sees the invitee address they typed and, after accept, the creator's display name.

## 12. Out of scope of this draft

- Whether pay may differ per invited creator (OQ-67). The proposal is no.
- The two passes and what counts as a deal against them (ADR-035).
- The two feature flags and what they hide (ADR-036).
- Founder decision 3 (YouTube is the only platform with automatic live-post verification; the UI says so). It changes PRD §7.10 and F-40 wording and needs its own ADR.

## 13. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| Principal Software Architect | Drafted | 5 Dec 2026 |

## Addendum, 7 December 2026: E-23 subject

| PRD line | Current text | Proposed text | Why |
|---|---|---|---|
| 1814 (E-23) | "A bonus unlocked: $X (provisional)" with the meter | "Bonus reached: $X (provisional)" with the meter | FES-001 §19.4 bans "unlock(ed)" in product copy. The founder ruled on 7 December 2026 to reword the email. The PRD is **not** edited here; this row is the instruction for the change-control pass. The template in `src/server/emails/templates.ts` changes with PR #64 |


## Addendum, 12 December 2026: payment handshake as built (five items)

**Status:** draft for the founder; the PRD, FES-001 and `AGENTS.md` are **not** edited. Each row is an instruction for the change-control pass that follows approval. Evidence for "as built" is the merged code on `main` `b7491e3` (routes list under `src/app/api/v1/deals/`) and the open PRs named; line numbers refer to `docs/Brasspin_PRD.md` on `main` and will move.

### (a) Paths and response shapes of acknowledge, dispute and mark-paid (§10.6.2, §10.6.3)

| PRD text | As built | Proposed PRD text | Decision |
|---|---|---|---|
| §10.6.2: `POST /deals/{id}/statement/acknowledge` · `/dispute` | `POST /api/v1/deals/{id}/acknowledge` and `POST /api/v1/deals/{id}/dispute` (route files `src/app/api/v1/deals/[dealId]/acknowledge/route.ts`, `.../dispute/route.ts`). `mark-paid` stays at `/deals/{id}/statement/mark-paid`. | Change the two paths to `/deals/{id}/acknowledge` and `/deals/{id}/dispute`. Keep `mark-paid` and `revise` under `/statement/`. | **Keep the built paths** (Architect stand-in; founder may overrule). Moving them costs routes, tests, screens and API docs for no behaviour gain. |
| §10.6.3: acknowledge → `200 { "deal_status": "completed", "receipt_id": "..." }` | `200 { "deal_id", "status" }` (`Answered` in `src/server/acknowledgement/service.ts`). The receipt is read with `GET /api/v1/deals/{id}/receipt` (#178, open). | `200 { "deal_id", "status" }`; the receipt id is returned by `GET /deals/{id}/receipt`. | Keep as built. If the founder wants `receipt_id` in the answer, it is one field once #178 merges. |
| §10.6.3: dispute body `{ "reason", "note": "≤ 300 chars" }` | Same fields, `strict` (unknown fields refused), `reason` in `not_received`, `wrong_amount`, `other`; the note is cleaned of control characters and capped by `DISPUTE_NOTE_MAX_CHARS`. Response `200 { "deal_id", "status" }`. | State the cap as the constant name; state that unknown fields are refused. | Keep. |
| §10.6.3: mark-paid body `{ "method": "paypal", ... }` | `method` is one of `PayPal`, `Wise`, `bank`, `Stripe`, `other`, matched case-insensitively; `reference` 1 to 100 characters after trimming and removing control and invisible characters; `amount_cents` an integer from 1 to 2,147,483,647. Response `201` with `deal_id`, `status`, `confirmation_id`, `settlement_version`, `method`, `amount_cents`, `statement_total_cents`, `marked_at`. | Replace the example with the allowed list and the limits. The amount is recorded as given (founder ruling 2). | Keep. |
| §10.6.1 R15: `Idempotency-Key` required on `/revise` too | There is **no `revise` route** on `main`. | Mark `/statement/revise` as not built, with the operator-only correction path (OQ-59, #191 open). | Open: Backend. |

### (b) No receipt on founder-resolved disputes and on silence (§10.5.3, R9, R26)

| PRD line | Current text | Proposed text | Why |
|---|---|---|---|
| §10.5.3, `disputed --founder resolves--> completed_unacknowledged` | "(R9, R26; writes an audit row and a signed receipt)" | "(R9, R26; writes an audit row; no receipt)" | Founder ruling 1 (7 Dec) covers silence; the stand-in decision of 12 Dec extends it to the founder-resolved exit: a receipt proves the creator received the payment, and this exit has no creator confirmation. #178 is built that way. |
| §10.5.3, `paid_marked --7 days--> completed_unacknowledged` | no receipt stated | add "(no receipt)" | Same ruling. The creator gets an in-app and email nudge before the window closes (ruling 1). |
| R9 and R26 rows in the rulings table (line 140) | "...each with an audit row and a signed receipt" | "...the creator-resolves exit with an audit row and a signed receipt; the founder-resolves exit with an audit row only" | Keep the rulings table in step. |
| US-11 and US-12 Gherkin | receipt after acknowledgement and resolution | add one scenario: "Given a deal is completed_unacknowledged When I open the deal Then there is no receipt". | Test it. |
| Proposal, not built (ruling 1) | n/a | Let the creator acknowledge late and then receive the receipt. | Needs its own decision; not in this draft. |

### (c) No pre-payment acknowledgement of a statement (§10.5.5, §10.6.2)

§10.5.5 reads "founder marks paid → creator acknowledges | disputes | silence", and the endpoint row says `/statement/acknowledge` without saying when. The built system has **one** creator acknowledgement: it exists only after `paid_marked`, and it means "I received it" (US-11: "When I click 'I received it'"). There is no way to acknowledge a statement that has not been marked paid, and the statement view's "Acknowledge statement" button is removed (Architect stand-in decision, 12 Dec). On `main` the screen copy still implies a pre-payment step: `ph.statement.status.awaiting` ("Awaiting creator acknowledgement") and `ph.statement.new_version` ("...acknowledge it when it matches your records") in `src/components/copy/payment-handshake.ts` (lines 26 and 33). Frontend rewords those to the "I received it" meaning; that is a UI-copy change under FES-001, not an edit here.

Proposed text for §10.5.5, replacing the revise sentence's ending "creator must acknowledge it": "A revised version supersedes the previous one. Acknowledgement happens only after the founder marks a version paid; it confirms receipt of the money, never agreement with a statement." State R14 (no cap on versions) unchanged. If the founder wants a separate "I accept this statement" step before payment, that is a new state and new endpoint and needs its own story; it is **not** in this draft.

### (d) `GET /deals/{id}/statement` without the `inputs` and `payment` blocks (§10.6.3)

PRD 10.6.3 shows a single statement with an `inputs` block (deliverables, views, conversions) and a `payment` block. As built in #187 (open, green): `200 { deal_id, status, currency: "USD", versions: [ { version, issued_at, terms_hash, inputs_hash, lines[], base_cents, bonus_cents, total_cents, excluded_would_add_cents, revision_reason } ] }`, oldest first, `versions: []` before the first statement; parties only; one uniform 404 for a stranger, an unknown id and a malformed id; `Cache-Control: private, no-store`.

Proposed text: replace the example with that shape and say that payment state is the deal `status` plus the mark-paid record, and that the verification detail is on the results screens. Reason for dropping `inputs`: it would expose creator-reported metrics and verification detail to both parties through one endpoint before the founder-review step has run; it can be added later without breaking clients. Reason for dropping `payment`: the mark-paid method, reference and amount are founder-entered text and are not returned by a statement read (founder ruling 2: amount recorded as given, shown on the mark-paid screen). Decision (Architect stand-in): **no inputs or payment blocks in the statement read.** The founder may ask for them.

### (e) The dispute note as its own column (§10.4.2)

As built, the dispute reason lives in `payment_confirmations.reason` (enum value) and the free-text note travels in `audit_log.after.note` (`src/server/acknowledgement/repository.drizzle.ts`, read in QA's `tests/db/payment-handshake-http.db.test.ts`). The PRD's schema has no note column and the US-11 edge cases say the Pay Record shows "only counts, never free text".

Proposed: add a nullable `payment_confirmations.note text` with a length check equal to `DISPUTE_NOTE_MAX_CHARS`, written only on `creator_disputed` rows, never copied into the audit payload or an email, never shown on the Pay Record. Reason: an audit log is not the place to keep user text that may need to be shown to the founder on the dispute screen, deleted on request, or excluded from exports. This is a **new migration** (next free number) and a data-model change; it needs the founder's approval and an ADR before Backend builds it. Until then the note stays in `audit_log.after.note` (current behaviour).

### Approval record for this addendum

| Role | Decision | Date |
|---|---|---|
| Founder | Pending | |
| Principal Software Architect | Drafted; stand-in decisions marked above | 12 Dec 2026 |
