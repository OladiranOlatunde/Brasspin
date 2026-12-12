# Support runbook

**Status:** draft proposal. Written against PRD v1.3 (§10.14, §10.16, §11.3 to §11.5, §8.7) and FES-001 v1.1 (§3, §19).
**Audience:** the operator (PRD persona P4, who is the founder at launch). If someone else operates, "escalate to the founder" below means exactly that.
**Companion:** `disputes.md` for anything where two parties disagree about money or a result. `launch-day-checklist.md` for 15 December.

## Read this first: what is and is not verified

- **Nothing named here is verified to exist.** `docs/STATUS.md` is not on `main`, and the product is mid-build (PRD §15.1). The operator console `/ops` (F-23) is a P1 item, not a core one. Before you rely on a step, open the product and confirm the screen or action exists. If it doesn't, do not improvise: see "When the tool you need isn't there".
- **Claim tags** follow AGENTS.md section 2: *requirement* means the PRD specifies it; *open decision* means no rule exists yet.
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure, privacy or legal line. It is draft until counsel reviews it.
- `{{brand}}` is `BRAND.name` from `src/config/brand.ts`. `{support_contact}` is not defined in the PRD (open item 1).

## What support is for

PRD §10.16: one inbox, an auto-reply with links to the FAQ, and the operator handles **only** disputes of record, integrity flags, and legal or abuse reports. The target is under 30 minutes a week at launch scale. That is an assumption (A8), not a measurement. If a normal deal needs the operator, the product has failed (PRD P4).

So most messages get a short answer that points to what the product already does. The operator does not chase, match, negotiate, mediate or pay.

## Case steps, owners and verification

1. **Founder/operator owns intake.** Record the received time, verified account, offer/deal ID, request category and any correlation ID in the support case system. Do not ask for credentials, bank details or a full payment card. **Command:** none; the support inbox/case system is not selected yet. **Verify:** retain the case ID and confirm the requester received an acknowledgement. Until an inbox is selected and tested, support intake is a launch blocker.
2. **Founder/operator owns triage.** Match the message to one row in the table below, set the stated severity, and use only data visible to the affected party. **Command:** no production CLI is defined. **Verify:** case note names the relevant product screen, record ID and next owner; if the screen is missing, mark `blocked` and stop.
3. **Backend owns system-state investigation; QA owns reproduction.** Escalate record errors with record ID, correlation ID, expected behavior, actual behavior and timestamps. For settlement math, QA may reproduce with `pnpm test -- src/server/domain/settlement/settlement.test.ts`. **Verify:** save the failing or passing test output; a passing pure test does not establish production data was repaired.
4. **Founder owns the customer reply.** Use the relevant template after verifying its facts. **Command:** send from the approved support inbox once the address is chosen. **Verify:** save the sent-message ID in the case and confirm there are no exclamation marks or unreviewed counsel claims.

**Current system gate:** `/ops`, health, webhook, tick, receipt, report and email-outbox operator routes are not present on main. Run `git ls-tree -r --name-only origin/main src/app/api src/server | rg '/(ops|health|webhook|tick|receipt|report|email)'` from a checkout of main to re-check after a release. Empty output means those paths were not found; it does not authorize a direct database action. **Owner:** Backend. **Verify:** the exact route and audit test exist on the release commit before any operator procedure relies on them.

## Hard rules

1. **Never hold, move or promise creator money** (PRD K3). Do not offer to pay, advance, refund or "make good" any deal money. **[COUNSEL O-21]**
2. **Never mediate.** Say what the record shows. Do not say who is right. The Terms must say {{brand}} is not a party and does not mediate (PRD §11.5). **[COUNSEL O-9]**
3. **Never change state by hand.** No direct edits to a deal, offer, statement or receipt. State changes go through the named transition functions, each writing an audit row (AGENTS.md §4.5; PRD §10.5). Settlements, payment confirmations and audit rows are append-only.
4. **Use `/ops` for every operator action**, so each one is written to `audit_log` with `actor_kind = 'operator'` (PRD §10.10).
5. **Never ask for or accept a password, token, key or card number.** Founder Stripe keys are read-only and stored encrypted (PRD §10.12). Do not ask a user to paste one into email.
6. **Don't confirm whether an address has an account.** Sign-in errors never enumerate accounts (PRD US-01 edge case, US-03).
7. **Share only what the other party can already see.** Parties see the same statement and event log. Do not forward private terms, evidence or amounts to anyone else, and do not name who filed a report.
8. **No promises about timing.** The PRD sets no support response time. The 24-hour founder response target (C-56) is a recommendation for founders, not a service level for support.
9. **Plain, kind, short.** Sentence case, no exclamation marks near money, no banned words (FES-001 §3, §19.4).

## Triage

Severity labels come from PRD §10.14: **P1** page now (payments broken, tick stale, data loss); **P2** same day (high integrity flag, dispute spike); **P3** weekly review. The PRD names those examples only. Where the Sev. column assigns a label to a case it doesn't name, that label is a proposal.

| Message is about | Check | What the product already does | Operator action | Sev. |
|---|---|---|---|---|
| Sign-in link didn't arrive or expired | Outbox status for the address; spam folder; whether the address was suppressed after a bounce | Link works once for 15 minutes (C-24). Resend is allowed after 30 seconds. Limits: 5 per hour per email, 20 per hour per IP | Reply with template S-1. If many users report it, treat as email deliverability (R11) and tell the founder | P3. P1 if widespread |
| Paid for a listing but it isn't live | `webhook_events` for the checkout; offer status `pending_payment` | Webhook activates the offer. A reconciliation job checks pending offers every 15 minutes (T14, US-02). INV-07 alerts on events unprocessed for more than 15 minutes | Template S-2. If still not live after reconciliation, escalate to the founder and Backend with the offer ID | P1 if payments are broken |
| Asked for a refund (the old $39 listing; passes now follow `docs/legal-drafts/refunds.md`: billing errors, or 14 days if the pass is unused) | Whether the listing was refunded through the payment provider | A refund or chargeback sets the offer to `paused` and raises an operator alert (US-02, EC-23) | **No refund rule exists.** Do not promise one. Escalate to the founder (open item 2). The zero-applicant extension is not a refund | P3 |
| "Nobody applied" | Listing age; applications count | Extension once for 30 days on a paid listing with no complete applications at day 30 (US-15, C-04) | Template S-3. No operator action | P3 |
| Creator: founder hasn't replied | Application age | Reminders to the founder at day 3 and day 6. At day 7 the application auto-closes with a notice (T1, C-05) | Template S-4. No operator action | P3 |
| Founder: creator hasn't confirmed terms or posted | Deal state and due date | Unconfirmed terms expire after 72 hours and the spot reopens (C-53). Late deliverable: 3-day grace, lapse at 7 days past due (C-08, C-09) | Template S-5. No operator action | P3 |
| Creator: founder hasn't paid | Statement age; `payment_confirmations` | Reminder at 7 days after the statement, "payment overdue" at 14 days on the founder's Pay Record (C-12, C-13) | Template S-6. Do not chase the founder. If there is a dispute, go to `disputes.md` | P3 |
| "The amount looks wrong" | Statement version, lines, inputs hash, event log | Both sides see the same itemised statement and event log. Founder may revise once with a reason | Explain how it was calculated. If the inputs look wrong or a recompute differs, treat as a possible settlement bug: P2, escalate to Backend and QA with the deal ID. Do not edit anything (R6) | P2 |
| Numbers look low | Event log; link-page counts; IR flags | Counts are a lower bound. Some browsers limit tracking (PRD §10.8.3). Events can be excluded: bots, tests, self-referral, unknown ref | Template S-7. If a Stripe sync stopped (IR-22) or the pixel went silent (IR-13), tell the founder | P3 |
| Report this page / report an offer | `reports` row; page content | The report button exists on every link page (F-22) | Review against the prohibited list (PRD §11.5). Unpublish illegal or prohibited content in `/ops` (EC-28). Record the reason | P2 if illegal |
| Creator says a receipt is wrong or wants it removed | Receipt visibility | The creator can unpublish at any time. The underlying record stays for audit (US-12) | Founder objections: operator may unpublish only for factual errors. Fraud: void in `/ops`. Voids are reversible for 24 hours (EC-30) | P3 |
| Handle already claimed by another account | Verification records | First verified claim wins; the second sees "Already claimed. Contact support" (US-04, EC-41) | Operator alert is raised. Check which account verified first. Do not transfer a handle by hand: no rule covers it (open item 4) | P3 |
| Seeded founder: don't contact me / bounced | Claim token and email status | Seeded email has a one-click opt-out. A bounced draft expires after 14 days (EC-40, C-44) | Record the opt-out. Do not contact again | P3 |
| Data access, correction, export or deletion | Settings; account state | Self-serve export and delete in Settings. Manual runbook for the rest, within 30 days (PRD §11.4, EC-29) | See "Data requests" below. **[COUNSEL O-21]** | P3 |
| Cannot delete account | Active deals | Blocked until deals are completed or cancelled (EC-07, EC-08) | Template S-8. Do not force deletion | P3 |

## Data requests

PRD §11.4 and EC-29: rights of access, correction, export and deletion via Settings, with a manual runbook within 30 days for anything not self-serve. **[COUNSEL O-21]** The privacy wording and the retention periods are draft until counsel reviews them (O-8).

1. **Confirm identity before sharing anything.** Ask the requester to sign in with the account email, or reply from it. Do not send personal data to an address that has not been verified. (Verification method beyond that is an open decision: item 5.)
2. **Log the request** with the date received. The 30-day clock starts then.
3. **Use the self-serve path first.** Direct the requester to the export or delete function in Settings (S-19).
4. **Retention limits apply.** Records tied to settlements, confirmations, receipts and audit are retained 7 years for accounting and legal reasons (PRD §10.4.3, "confirm with advisor"). Offers, applications and deals are kept until account deletion plus 24 months where tied to settlements. Click and conversion events: 24 months, then aggregated. Raw IP addresses are never stored. Tell the requester what is kept and why. **[COUNSEL O-21]**
5. **Deletion with active deals** is blocked until the deals end (EC-07, EC-08).
6. **Record the outcome** in the audit log through `/ops`.

## Reply templates

Short, sentence case, no promises about timing. Fill `{...}` by hand. Money and payment lines carry **[COUNSEL O-21]**. All stay draft until counsel reviews them.

**S-1. Sign-in link**
> Hi {first_name}, sign-in links work once and expire after 15 minutes. Enter your email on the sign-in page to get a new one, and check your spam folder. If it still doesn't arrive, reply and tell me which email provider you use.

**S-2. Paid but not live**
> Hi {first_name}, thanks for flagging this. Listings go live when the payment is confirmed to us, which is usually quick. We also re-check unconfirmed payments every 15 minutes. I'm looking at your offer now and will reply with what I find. Your offer is saved.

**S-3. Nobody applied**
> Hi {first_name}, I can't promise applications. Two things are in your control: share your offer link, and check the pay and terms read clearly. On a paid listing, if no complete application arrives in 30 days, we extend it once for 30 days at no charge. That's an extension, not a refund.

**S-4. Founder hasn't replied (to a creator)**
> Hi {first_name}, founders get reminders at day 3 and day 6. If there's no reply after 7 days, your application closes automatically and you're told. You can apply to other offers in the meantime.

**S-5. Creator hasn't confirmed or posted (to a founder)**
> Hi {first_name}, creators have 72 hours to confirm the terms, and then the spot reopens. After a due date there's a 3-day grace period, and a deal lapses 7 days past due if nothing happens. You don't need to chase: the dates are in the deal.

**S-6. Founder hasn't paid (to a creator)** **[COUNSEL O-21]**
> Hi {first_name}, the founder gets a reminder 7 days after the statement and the deal is marked overdue on their record at 14 days. {{brand}} doesn't hold or move the money, so I can't pay or collect it. If the founder marked it paid and you haven't received it, choose "There's a problem" on the statement within 7 days so it's recorded.

**S-7. Numbers look low**
> Hi {first_name}, link page counts are a lower bound, and some browsers limit tracking, so real results can be higher. The event log on your deal lists what was counted and why anything wasn't. If you tell me which number looks off, I'll check what the log shows.

**S-8. Can't delete account**
> Hi {first_name}, an account can't be deleted while it has active deals. Once they're completed or cancelled, the delete option in Settings will work. I can tell you which deals are still open.

## Alerts you may receive

PRD §10.14. Every alert should state severity, component, correlation ID, affected record, timestamp, the safe next action, and whether a retry is safe. If an alert doesn't, that is a defect: tell Backend.

| Alert source | Meaning | Sev. |
|---|---|---|
| Tick stale (no success for more than 15 minutes) | The 5-minute job is not running | P1 |
| Payment webhook lag, reconciliation mismatch (INV-06, INV-07) | A paid listing may not be live | P1 |
| Terms-hash mismatch (INV-13) | A statement was blocked | P1/P2 |
| Invariant failures (INV-01 to INV-12), stuck states (INV-05) | Data or state is inconsistent | P2 |
| High integrity flag (for example IR-10) | Conversions held for review | P2 |
| Dispute spike | See `disputes.md` | P2 |
| Outbox queued over 1 hour (INV-08) | Emails are not sending | P2 |
| Stripe sync failing (IR-22) | A founder's verified data stopped | P3 |

## Weekly routine (target: under 30 minutes)

Source: PRD §10.14, K4, A8. The weekly operator email arrives Monday 08:00 UTC and carries the north star, funnel, disputes, flags and stuck states.

- [ ] Read the weekly email. Note anything that looks off.
- [ ] Open integrity flags with status `open` and clear or confirm each.
- [ ] Review open reports.
- [ ] Look for stuck states (INV-05) and any deal in `disputed`.
- [ ] Check unprocessed webhook events and queued emails.
- [ ] Check the seeded draft list for bounces and opt-outs.
- [ ] Record what you did and how long it took. If it ran over 30 minutes, write down why: that is evidence the product needs more automation (A8).

## When the tool you need isn't there

If `/ops` or an action named above doesn't exist yet, or fails: do not edit the database, do not run a direct `UPDATE`, and do not tell the user it's done. Tell the user the truth ("I'm looking into this"), write down the record ID, and hand it to the Backend lane with the correlation ID. Production schema is never changed by hand (AGENTS.md §7).

## Open items for the founder

1. **Support contact.** PRD §10.16 says "one inbox" and names none. `{support_contact}` stays a placeholder.
2. **Listing refund policy.** None exists. The PRD covers the zero-applicant extension, the automatic pause on a provider refund, and "no refunds of deal money" (K3), but not whether a founder can ask for the $39 back. *(Superseded 7 Dec 2026: the $39 listing is replaced by passes; the pass refund rule is `docs/legal-drafts/refunds.md`, awaiting founder approval.)*
3. **Response expectations.** No support response time is defined. Decide whether to publish one. This runbook promises none.
4. **Handle disputes.** What evidence decides a contested handle beyond "first verified claim wins".
5. **Identity check for data requests** beyond signing in with the account email.
6. **Suspension and appeal.** The operator can suspend a user (F-23). The PRD says any future restriction needs "a transparent, appealable policy and human review" (§7.11) but defines neither. Until it does, suspend only for illegal or abusive content, record the reason in `/ops`, and tell the founder.
7. **Counsel (O-9, O-21)** on every marked line and on the Terms and Privacy these templates rely on.

## Sources

| Topic | Source | Status |
|---|---|---|
| One inbox, operator scope, 30 minutes a week | PRD §10.16, K4, A8 | requirement / assumption |
| Operator console and audit | PRD §10.10, F-23, EC-30 | requirement (F-23 is P1) |
| Severities and alert contents | PRD §10.14, §10.14.1 | requirement |
| Magic link, limits | PRD C-24, §11.3, US-01 | requirement |
| Listing payment, reconciliation, refund pause | PRD US-02, T14, EC-23 | requirement |
| Zero-applicant extension | PRD §3.8, US-15, C-04 | requirement |
| Reminders, auto-close, lapse | PRD US-05, US-13, T1, T4, C-05, C-08, C-09, C-53 | requirement |
| Payment reminders and overdue | PRD US-11, C-12, C-13 | requirement |
| Receipts: unpublish, void, 24 hours | PRD US-12, EC-30 | requirement |
| Data rights and retention | PRD §11.4, §10.4.3, EC-29, EC-07, EC-08 | requirement; retention periods unconfirmed (O-8) |
| No holding or moving creator money | PRD K3 | approved decision |
| No automatic suspension | PRD D-12 | approved decision |
