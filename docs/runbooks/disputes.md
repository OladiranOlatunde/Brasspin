# Dispute runbook

**Status:** draft proposal. Written against PRD v1.3 (US-10, US-11, US-12, §10.5, §10.9, §11.5, EC-20 to EC-34) and FES-001 v1.1 (§17.4).
**Audience:** the operator (PRD persona P4, who is the founder at launch). If someone else operates, "escalate to the founder" means exactly that.
**Companion:** `support.md` for routine messages. `launch-day-checklist.md` for 15 December.

## Read this first: what is and is not verified

- **Nothing named here is verified to exist.** `docs/STATUS.md` is not on `main` and the product is mid-build. `/ops` (F-23) is a P1 item. Confirm that a screen or action exists before relying on it. If it does not, do not improvise (see "When the tool you need isn't there" in `support.md`).
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure or legal line. It stays draft until counsel reviews it. The Terms must say {{brand}} is not a party to deals, does not promise payment, does not mediate disputes, and that records are informational, not legal proof (PRD §11.5). They are not reviewed yet (O-9).
- `{{brand}}` is `BRAND.name` from `src/config/brand.ts`.

## The principle

{{brand}} **records** a dispute. It does not **decide** one. It does not hold the money, so it has nothing to release or return (PRD K3, US-11: "Brasspin does not mediate or hold funds"). It does not verify that a founder paid: payment is the founder's declaration and the creator's confirmation (PRD §2.9). **[COUNSEL O-21]**

The operator's job is narrower than it sounds:

1. **Keep the record correct.** If the system produced a wrong number, state or label, that is a defect. Fix it through the sanctioned path and tell Backend.
2. **Handle fraud and abuse.** Void a receipt, unpublish content, suspend a user, all through `/ops` with an audit row.
3. **Leave disagreements between the two parties with the two parties.** Say what the record shows. Do not say who is right.

## Operator procedure with owner and verification

1. **Founder/operator — open a case.** Capture the affected deal ID, statement version or receipt ID, reporter, received time, correlation ID and the requested outcome. Keep private evidence in the approved support system; do not copy it into email. **Command:** none; no support case system is selected. **Verify:** a case ID exists before any follow-up.
2. **Founder/operator — classify it.** Compare the complaint to the tables below: disagreement, record error, or fraud/abuse. **Command:** use the party-visible statement/event log if that screen is available. **Verify:** write the classification and the evidence source into the case. If a screen is absent, stop and mark blocked.
3. **Backend + QA — investigate a suspected record defect.** Reproduce only from a fixture or test data. For settlement calculations, run `pnpm test -- src/server/domain/settlement/settlement.test.ts`. **Verify:** attach the test output and inputs hash to the escalation; passing this test does not authorize editing a production statement.
4. **Founder/operator — respond and close only the support case.** State what the shared record shows and whether the matter was handed to Backend. **Command:** send from the approved support inbox after it is selected. **Verify:** sent-message ID is linked to the case; do not mark the product dispute resolved on behalf of either party.

**Production action gate:** the current `origin/main` has no `/ops`, dispute, receipt, webhook or report action route. Recheck from a main checkout with `git ls-tree -r --name-only origin/main src/app/api src/server | rg '/(ops|disput|receipt|webhook|report)'`. Until the relevant route and audit test exist, there is no supported command to void a receipt, alter a dispute state, unpublish a report or repair settlement data. **Owner:** Backend. **Verification:** the action appears in `audit_log` with `actor_kind = 'operator'` and the state transition test passes before an operator uses it. Never substitute a direct SQL update.

| Case | Owner and steps | Command/action | Verification |
|---|---|---|---|
| Founder marked paid; creator says not received | Founder/operator: confirm the message is from the creator account, capture deal ID and statement version, tell both parties the record is informational | No operator mutation. Use the party-visible payment record only if available. | A support case ID exists; if the dispute screen exists, state is `disputed` and both notifications are recorded. No receipt is created. Otherwise stop as blocked. |
| Marked amount differs | Founder/operator: compare the statement total with the founder's declaration; don't edit either | No supported production command is available on main. | Both values remain visible separately; a matching test covers any amount warning before release. |
| Bonus or zero-bonus disagreement | Founder/operator: point to the event log and evidence label. Backend/QA: reproduce any calculation complaint from fixture data | `pnpm test -- src/server/domain/settlement/settlement.test.ts` for the test fixture only. | Test output and inputs hash are attached to the case; no hand calculation or production edit. |
| Creator-reported views disputed | Founder: review evidence only through the founder review UI once available. Backend: persist the decision and deadline | No supported review API on main; do not use the sample UI in PR #79 as a production action. | API record stores accept/exclude with timestamp; statement reflects the decision; otherwise keep launch gate unticked. |
| Refund or chargeback after statement | Founder: check provider record and pause/escalate; Backend owns state transition | No payment-provider integration/route is on main. Do not issue a manual refund or SQL update. | Provider event ID, resulting state and audit event agree; otherwise blocked and sent to Backend. |
| Deliverable approval or deleted post | Founder: record URL, date and issue; use only the deliverable transition when it exists | No deliverable action route on main. | State history shows the allowed transition and note; otherwise do not mark approved/rejected manually. |
| Receipt factual error or removal | Founder/operator: capture receipt ID and reason; Backend performs the sanctioned visibility/void action | No receipt or `/ops` route on main. | Receipt action has an audit row and the public receipt reflects it; until implemented, do not change it. |
| Listing payment refunded or charged back | Founder: capture payment-provider event and offer ID; Backend owns pause transition | No provider webhook or operator command on main. | Offer is paused once and an alert includes the provider event ID; otherwise escalate, do not reactivate manually. |
| Suspected fraud or abuse | Founder: preserve report ID, affected user and evidence reference; Backend handles suspension/removal policy | No report or suspension route on main. Do not delete records or contact the accused from an unapproved address. | Restricted action is audited and appeal path is recorded; if unavailable, preserve the case and wait for Backend. |

## First question: record error or disagreement?

| If the problem is... | It is a... | Go to |
|---|---|---|
| The statement doesn't equal what the terms and counted results imply; a recompute differs; a terms-hash mismatch; lines don't sum to the total | **Record error** (possible settlement bug, R6) | "Record errors" below. P1 or P2 |
| A label is wrong, a number was excluded or counted incorrectly under an integrity rule | **Record error** | "Integrity rules" below |
| The founder says they paid and the creator says they didn't receive it | **Disagreement** | Scenario 1 |
| The creator disagrees with a bonus amount that the statement explains | **Disagreement** | Scenario 3 |
| The founder disagrees with creator-reported numbers or a deliverable | **Disagreement, with built-in rules** | Scenarios 4 and 6 |
| Someone suspects a fake, a stolen identity or a self-paid bonus | **Fraud or abuse** | Scenario 9 |

## What the system does on its own

No operator action is needed for any row below.

| Moment | What happens | Source |
|---|---|---|
| Founder marks a statement paid | Deal moves to `paid_marked`. Creator is emailed. A mismatch between the marked amount and the statement total shows a warning to the creator (IR-14) | US-11 |
| Creator chooses "There's a problem" within 7 days (C-11) | Deal becomes `disputed`. Both parties are emailed (E-18). A `dispute_raised` event is recorded. The reason is stored. No receipt is created. Feedback is disabled. Rebook is not available | US-11, US-12, US-14, E-18 |
| 7 days pass after `paid_marked` with no creator action | Deal becomes `completed_unacknowledged`. It does not count as a confirmed settlement. No penalty to the founder's timeliness | US-11, T11 |
| Founder doesn't mark paid: 7 days after the statement | Both parties get a reminder | US-11, T10, C-12 |
| Founder doesn't mark paid: 14 days after the statement | Marked "payment overdue" on the founder's Pay Record | US-11, C-13 |
| Founder disagrees with the statement | One-time "Revise statement" with a reason. v2 supersedes v1. Both versions stay visible. The creator must acknowledge v2 | US-11, §10.5.5 |
| Conversions flagged by integrity rules | Excluded and listed "under review". v1 issues without them. A corrected v2 may be issued once when cleared | US-10 |
| Creator-reported numbers | Founder has 3 days to accept or exclude (C-10). If nothing is done they are excluded and the statement shows "Would add $X if accepted" | US-09 |
| Deliverable approval | Founder can request one fix. Otherwise it auto-approves at 3 days | EC-20, C-31 |

The public side shows **counts only**, never free text: the founder's Pay Record shows a dispute count and nothing about reasons (PRD US-11 edge case, US-12). Pay Record rates stay private until 3 settlements (C-28).

## What the operator can look at

| Evidence | Where | Note |
|---|---|---|
| Statement versions, lines, inputs, inputs hash | `settlements` | Append-only. Compare `terms_hash` with the deal's frozen terms (INV-13) |
| Payment declaration and response | `payment_confirmations`: kind, method, reference, amount, reason | Founder-reported and creator-confirmed are different evidence classes (PRD §9.3.2) |
| Event log: what counted and why anything was excluded | Per deal, no personal data | Both parties can see it (F-46) |
| Integrity flags | `integrity_flags`: rule, severity, status | Statuses: open, cleared, confirmed |
| Audit trail | `audit_log` | Append-only. Includes operator actions |
| Reports | `reports` | Free text up to 500 characters |

Do not forward private evidence to a party who cannot already see it. Parties see the same statement and event log.

## Record errors

A record error is the one kind of "dispute" the operator must act on.

1. **Stop.** Do not edit the statement, the deal or the receipt. They are append-only or protected by transition functions (AGENTS.md §4.5).
2. **Collect:** deal ID, statement version, correlation ID, who reported it, what they expected and why.
3. **Check:** INV-09 (does the inputs hash recompute?), INV-02 and INV-03 (lines sum to the total; total is within the cap), INV-13 (terms hash matches).
4. **Escalate** to Backend and QA with the above. Severity (proposal; PRD §10.14 defines P1 to P3 in general terms but not for settlement errors): **P1** if a statement may be wrong in a way that affects money for several deals; **P2** if one deal. PRD R6 names "any dispute citing amount" as the early signal of a settlement bug.
5. **Tell the parties the truth:** "We're checking how this was calculated." Don't tell either party the amount is right or wrong until Backend has confirmed.
6. **After the fix**, the sanctioned path is a revised statement. The PRD allows it once per deal. Whether both an integrity correction and a founder revision can occur on one deal is not defined (open item 2).

## Integrity rules

When a number was excluded, held or flagged, the rule explains it. Check the rule before answering a complaint.

| Complaint | Likely rule | What to tell the party |
|---|---|---|
| "My conversions are missing" | IR-03 unknown reference; IR-05 test event; IR-07 self-referral; IR-10 held for a high conversion rate; IR-13 pixel silent; IR-22 Stripe sync lapsed | The event log shows the reason. Held conversions are under review. The statement states the coverage date where data stopped |
| "Views dropped" | IR-09 snapshot lower than the previous one; IR-12 post not public at snapshot | The latest verified value is kept and the post is flagged |
| "The creator's channel isn't theirs" | IR-11 post URL differs from the verified handle | Views stay creator-reported |
| "Link page counts are impossible" | IR-20 | The excess is excluded and flagged |
| "A customer used the code twice" | IR-17 self-redemption; IR-06 duplicates | Repeat payments by the same customer do not count as new customers |

Commercial ladders (customers, revenue) never count creator-reported data (IR-21, D-17). That is a rule, not a flag. Do not override it.

## Scenarios

Each scenario states what the record shows, what to say, and what **not** to do.

### 1. The creator says they didn't receive a payment the founder marked paid

- **State:** `disputed`.
- **Record:** `payment_confirmations` shows the founder's method, reference and amount, and the creator's dispute and reason. {{brand}} cannot see either party's bank (FES-001 §18.7).
- **Say:** the record shows who declared what and when. {{brand}} doesn't hold or move the money and can't confirm a transfer. The parties need to resolve it directly, for example by checking the payment reference with the payment provider. **[COUNSEL O-21]**
- **Do not:** say who is lying, ask for bank details, or tell either party the dispute is closed.
- **System effect:** a `dispute_raised` event counts toward the founder's dispute count. No receipt.

### 2. The founder paid a different amount

- **Record:** the creator sees "Marked paid: $X. Statement total: $Y." (IR-14). For a partial payment, the creator may acknowledge or dispute (US-11). If the founder paid more than the statement, the creator sees the amount and acknowledgement is unchanged (EC-22).
- **Say:** the record shows both numbers. Acknowledging confirms receipt of what was paid. Choosing "There's a problem" records a dispute.
- **Do not:** adjust either number.

### 3. The creator disputes a bonus amount, or a $0 bonus

- **Record:** open the statement and event log (EC-21: dispute or acknowledge, no mediation). Look for a reason the bonus is absent: creator-reported views not accepted ("Would add $X if accepted"), data under review, a pixel that went silent (IR-13, EC-15), a Stripe sync lapse (IR-22, EC-31), or a purchase inside the refund hold (C-37).
- **Say:** which line explains it, in plain words. The engine returns the same result for the same terms and inputs. If the creator believes an input is wrong, the founder can revise once with a reason.
- **Do not:** recalculate by hand or change an input. If the recompute differs, it is a record error.

### 4. The founder says creator-reported numbers are inflated

- **Record:** creator-reported numbers are labelled, and the founder decides whether they count (C-10). If the founder does nothing they are excluded. Verified YouTube views are read from the API; if they differ from the creator's number, the API value is used and the creator's is shown as reported (EC-18).
- **Say:** the founder has the accept or exclude choice. A purchase the founder believes came from a public coupon site may be excluded with a logged reason during founder review (EC-32).
- **Do not:** decide whether a creator's number is true.

### 5. A refund or chargeback happens after the statement

- **Record:** no clawback in V1. The creator saw this before applying (US-10, EC-33). A tier reached and then lost before settlement drops on the meter and is marked provisional (EC-34).
- **Say:** the measurement window and refund hold were set in the terms both sides confirmed. The statement is the final record.
- **Do not:** reverse or reduce a statement. If the founder believes the statement is wrong, they can use the one-time revision.

### 6. Deliverable approval, deleted posts, or a creator breaking a no-go

- **Record:** one fix request per deliverable, then auto-approve at 3 days (EC-20). A deleted post is flagged under IR-12; base already earned stays unless the founder disputes within the statement window (US-06 edge case). There is no automatic check against the no-go list; the founder can reset the hook line, and every link page has "Report this page" (EC-35).
- **Say:** which rule applies and what the founder can do now.
- **Do not:** judge whether the content broke the no-go list. Illegal or prohibited content is different: see scenario 9.

### 7. A published receipt contains a factual error, or someone wants it removed

- **Record:** the creator can unpublish at any time. The founder can contact support. The operator may unpublish only for factual errors (US-12). The underlying record stays for audit.
- **Say:** the receipt hash shows the receipt hasn't changed since it was issued. It doesn't prove every claim behind it (FES-001 `rc.limit`).
- **Do not:** delete or edit the receipt. Unpublish or void through `/ops`.

### 8. A listing fee is refunded or charged back

*Note, 7 Dec 2026: the $39 listing fee is replaced by passes (ADR-035). Pass refunds follow `docs/legal-drafts/refunds.md` once the founder approves it. The text below describes the old listing model.*

- **Record:** the offer is set to `paused`. Applications stay visible to creators who already applied. An operator alert is raised (US-02, EC-23).
- **Do:** check the offer's state and tell the founder it is paused. No deal money is involved.
- **Open:** whether and when a listing refund is granted is not defined (see `support.md`, open item 2).

### 9. Suspected fraud or abuse

Examples: a fake account, a self-paid bonus, a falsely marked payment, illegal or prohibited content, astroturfing (PRD §11.5).

1. Preserve the record. Note the entity IDs and the flags that fired.
2. **Void the receipt** (US-11, EC-30) if one exists and fraud is suspected. The public page then shows only "This receipt was withdrawn". A void is reversible for 24 hours, so a wrong void can be undone.
3. **Unpublish** an offer or link page for illegal or prohibited content (EC-28).
4. **Suspend a user** only for illegal or abusive conduct, record the reason in `/ops`, and tell them. There is no automatic suspension (D-12). The policy and appeal route are not defined (open item 3).
5. Every step writes an audit row with `actor_kind = 'operator'`.

## Pattern watch

A single dispute is a weekly-review item (P3). Escalate to **P2** when:

- A dispute cites an amount that the statement can't explain (possible R6).
- Disputes over `paid_marked` approach the PRD line: dispute rate target under 8% (§14.2). Hypothesis H4 allows up to 10%.
- More than 20% of statements are unpaid at day 14 (R2 early signal).
- Chargebacks or provider refunds on listings appear (R7 area).

These are PRD thresholds, not new ones. Report them to the founder with the count and the deal IDs.

## Wording for parties

Keep it short and kind. Do not add anything not in the PRD. All lines **[COUNSEL O-21]**.

**D-1. First reply to the person who reported a problem**
> Hi {first_name}, thanks for reporting this. I've looked at the record for {offer}. It shows {what the record shows, factual, no judgement}. {{brand}} doesn't mediate or hold the money, so the two of you need to settle this directly. The result will be recorded.

**D-2. When a number is excluded under a rule**
> Hi {first_name}, the event log lists what was counted and why anything wasn't. For this deal, {rule explained in plain words}. If you think an input is wrong, {founder: you can revise the statement once with a reason | creator: tell the founder, who can revise it once}.

**D-3. When a record error is suspected**
> Hi {first_name}, thanks for raising this. I'm checking how this statement was calculated. I'll write again when I know more. Please don't take any payment action based on the amount until then.

The last sentence in D-3 is advice about a payment decision, not a legal position. Counsel should decide whether to keep it.

## When the tool you need isn't there

If `/ops` or a named action doesn't exist or fails: do not edit the database, do not run a direct `UPDATE`, and do not tell the user it's done. Tell them you're looking into it, record the IDs, and hand it to Backend with the correlation ID.

## Open items for the founder

1. **Resolving a dispute in the record.** The PRD's deal state machine (§10.5.3) has `paid_marked → disputed` and no transition out of it. E-18 and FES-001 §17.4 say the system will "record the outcome" and show a "Mark as resolved" button. There is no state, table field or rule behind that. Architect and Backend need a decision (PRD §1.5 change control). Until then this runbook doesn't promise that a dispute can be closed.
2. **Two ways to reach statement v2.** The founder can revise once (US-11). Cleared integrity flags allow a corrected v2 once (US-10). The PRD doesn't say what happens if both occur on one deal.
3. **Suspension and appeal.** The PRD says any restriction needs "a transparent, appealable policy and human review" (§7.11) and defines neither.
4. **"Message {creator}" on the dispute screen.** FES-001 §17.4 shows a message button, but PRD §12.2 lists in-app chat and DMs as non-goals. This runbook assumes email only.
5. **Thresholds for a dispute spike** are not set beyond the PRD targets listed above.
6. **Counsel (O-9, O-21)** on every marked line and on the Terms.

## Sources

| Topic | Source | Status |
|---|---|---|
| Mark paid, acknowledge, dispute, silence, overdue | PRD US-11, C-11, C-12, C-13, T10, T11 | requirement |
| No mediation, no custody | PRD K3, D-02, US-11, §11.5 | approved decision |
| Founder declaration vs creator confirmation | PRD §2.9, §9.3.2 | requirement |
| Statements, revision, exclusions | PRD US-09, US-10, §10.5.5 | requirement |
| Integrity rules and invariants | PRD §10.9 | requirement |
| Receipts: void, unpublish, withdrawn | PRD US-12, EC-30 | requirement |
| Provider refund pauses an offer | PRD US-02, EC-23 | requirement |
| Edge cases EC-18 to EC-22, EC-31 to EC-35 | PRD §8.7 | requirement |
| Audit and operator actions | PRD §10.10, F-23 | requirement (F-23 is P1) |
| Dispute-rate targets | PRD §14.2, H4, R2, R6 | targets, not measurements |
| No automatic suspension | PRD D-12 | approved decision |
