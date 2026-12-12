# Launch-day checklist

**Status:** draft proposal. Written against PRD v1.3 (§14.3, §15.1, §10.14, §10.16, §11.2, Appendix I, R-register) and FES-001 v1.1 (§16, §19).
**Date:** soft launch is planned for Tuesday 15 December 2026 (PRD §15.1). That is a plan date, not a commitment.
**Companions:** `support.md`, `disputes.md`.

## How to use this file

- **Every box starts unticked.** Nothing here is verified. Tick a box only when you have evidence (a test run, a screenshot, a URL, a saved email) and write the evidence in the PR, handover or a note beside it. Never tick from memory or from the PRD describing the feature (AGENTS.md §2, §13).
- **Owner** names the lane that supplies the evidence: Founder, Architect, Backend, Frontend, QA, Content. Lanes are in `docs/LANES.md`.
- **Two different moments.** Soft launch on 15 December invites the first 10 founders from the prepared list (PRD §15.1). The **public announcement** has its own gate (PRD §14.3, "Launch-announcement gate"), listed in section 3. Passing soft launch does not pass the announcement gate.
- **Unticked items block.** PRD Appendix I says "Tick every item before the public announcement. Unticked items are launch blockers unless marked 'may follow'." The PRD does not say which Appendix I items must also be ticked for the 15 December soft launch to invite its first 10 founders. This file treats all of them as blocking both, which is the cautious reading. Open item 3 asks the founder to relax that where they choose. The one item marked *may follow* below is my addition, not the PRD's.
- **[COUNSEL O-21]** marks a legal, money, payment, tax, disclosure or privacy item that counsel has to review.

## Evidence commands and stop gates

Use these commands from a clean checkout of the exact commit intended for release. The deployment provider is not selected, and several production routes below are absent from `origin/main`; do not replace missing checks with direct database edits.

| Check | Owner | Command or action | Verification |
|---|---|---|---|
| CI for release commit | Architect | `gh run list --workflow CI --branch main --limit 5` then `gh run view <run-id> --json headSha,conclusion,status` | `headSha` equals the release commit, `status` is `completed`, `conclusion` is `success`; confirm the `checks`, `db` and `secret-scan` jobs in the run. |
| Local validation before a release candidate | QA | Run separately: `pnpm lint`; `pnpm typecheck`; `pnpm test` | Each exits 0; record exact commit and test totals. CI build is the build evidence. |
| `/try` redirect and cookie check | QA | With a staging URL and seeded fixture: `BASE_URL="https://staging.example" TRY_CODE="fixture-code" k6 run ops/k6/try-redirect.js` | k6 thresholds pass: redirect, no `Set-Cookie`, no failures, p95 ≤150 ms. Save the complete output and region. Replace example values with approved staging values only. |
| Production health endpoint | Backend + QA | **Blocked:** `src/app/api/health` is not on main. Do not curl an assumed route. | No health response can be used as evidence until Backend adds the route and QA pins its response contract. |
| Tick freshness and five-minute cadence | Backend + Architect | **Blocked:** no tick route or scheduler is on main. | No timestamp or authenticated test exists. Keep the launch box unticked until the scheduled job and observable last-success timestamp exist. |
| Operator actions and audit evidence | Backend + Founder | **Blocked:** no `/ops` route is on main. Do not run SQL mutations. | No operator action can be verified until each action writes and exposes its audit row. |

## 1. Commercial and legal (blockers)

- [ ] Written Polar approval of the exact marketplace model is on file, or an approved fallback (Paddle or another merchant of record) is live. **Founder.** PRD D-29, R28, O-18, Appendix I.
- [ ] Checkout copy says "secure checkout" and does not name Polar unless that approval is recorded. **Content, Frontend.** PRD O-20, FES-001 §16.3.
- [ ] While checkout is in the Polar sandbox: no copy presents a pass as purchasable with real money, and the first invited founders receive a complimentary Campaign Pass recorded by an operator. (Replaces the old "founding-cohort free listings, $39 listing" line, superseded 7 Dec 2026.) **Founder, Content.** PRD R28, ADR-035.
- [ ] Seller-of-record responsibilities are written down (individual seller), and an accountant has been consulted about payouts. **Founder.** PRD K2, O-7, R15.
- [ ] Founder and creator Terms, Privacy notice, content rules and cookie notice are published, and counsel has reviewed them, or they are clearly marked as templates. **Founder.** PRD O-9, S-21. **[COUNSEL O-21]** *(7 Dec 2026: the founder excluded counsel. Drafts adapted from Basecamp's CC BY 4.0 policies are in `docs/legal-drafts/`; they stay marked draft until the founder approves them.)*
- [ ] Disclosure explainers are reviewed by counsel before launch. Until then any disclosure copy is marked draft. **Founder.** PRD O-21, FES-001 §19.2. **[COUNSEL O-21]**
- [ ] The Terms state that {{brand}} is not a party to deals, does not promise payment, does not mediate disputes, and that records are informational. **Founder.** PRD §11.5. **[COUNSEL O-21]**
- [ ] Pixel consent guidance is reviewed and the link page sets no cookies. **Founder, QA.** PRD O-6, Appendix I.
- [ ] The equity-discussion label is off. **Frontend.** PRD D-23, O-12.
- [ ] Name, domain and trademark: the clearance result is recorded, and every public string uses `BRAND.name` and `APP_ORIGIN`. **Founder.** PRD D-14, O-4, O-22, R16.
- [ ] The hosting plan permits commercial use and the 5-minute tick. **Founder, Architect.** PRD O-19.

## 2. Product and reliability (blockers)

Evidence for each of these is the QA release-readiness note, not a developer's statement.

- [ ] Anonymous offer browsing works. Paused, filled and expired offers are not shown as open. **QA.** PRD Appendix I.
- [ ] Publish works: free founding slot and paid checkout. The founding counter shows the real count. Two simultaneous claims for the last slot give one winner. **Backend, QA.** PRD US-02.
- [ ] Application, accept, **terms confirmation** and the 72-hour expiry work. Two simultaneous accepts respect slot limits. **QA.** PRD US-05, C-53.
- [ ] Link page works on mobile; each outbound click gets its own token; direct mode works; no cookies; no third-party request before play. **QA, Frontend.** PRD US-07.
- [ ] Settlement: the 14 reference tests and property tests pass; terms-hash mismatch blocks a statement; UGC-production offers have no ladders; commercial ladders cannot publish without a verified source. **QA, Backend.** PRD §10.15, INV-13, D-34.
- [ ] Payment handshake separates the founder's declaration from the creator's confirmation. **QA.** PRD US-11.
- [ ] Receipts, privacy and visibility tests pass. **QA.** PRD Appendix I.
- [ ] Rebooking is free and private. **QA.** PRD US-14.
- [ ] Lifecycle emails send once each (outbox idempotency). SPF, DKIM and DMARC are set and a magic link reaches major inbox providers. **Backend, QA.** PRD R11, US-15.
- [ ] Cross-tenant tests pass for every route; anonymous access is tested separately. **QA.** PRD §10.10, Appendix I.
- [ ] HMAC signature, replay and domain-check tests pass; duplicate events don't count twice; unsafe redirect destinations are blocked. **QA.** PRD Appendix I.
- [ ] Settlement invariants INV-01 to INV-13 pass. **QA.** PRD Appendix I.
- [ ] Admin actions write audit rows. `/ops` requires the operator credential with MFA and the IP allowlist. **Backend, Architect.** PRD §10.10, §11.3, F-23.
- [ ] **Backups were restored in a drill.** Targets: RPO 24 hours, RTO 8 hours. **Architect.** PRD §10.16, §11.9, Appendix I.
- [ ] Alerts fire with severity, component, correlation ID, affected record, a safe next action and whether a retry is safe. **Architect.** PRD §10.14.1.
- [ ] Uptime monitors are live for `/api/health` and `/try/healthcheck`, alerting the operator's phone; a stale-tick alert fires after 15 minutes. **Architect.** PRD §10.14.
- [ ] The weekly operator email is scheduled (Monday 08:00 UTC). **Backend.** PRD §10.14. *(May follow, as it is not in Appendix I.)*
- [ ] No unresolved critical security issue. Secrets are in the host secret store and none appears in a client bundle. **QA, Architect.** PRD Appendix I, §10.16.
- [ ] Accessibility, contrast and performance gates are green in CI, or each failure has a written exception. **QA.** FES-001 §20, §21; PRD §11.1.
- [ ] Runbooks exist: this file, `support.md`, `disputes.md`, and the PRD §10.16 list (tick stalled, webhook lag, email outage, void a receipt, handle a DSR, rotate secrets, roll back a deploy). **Content, Architect.** PRD §10.16. *The last seven are not yet written.*

## 3. Marketplace and the announcement gate

The three items marked **Announcement gate** are the PRD §14.3 conditions for the public announcement. The PRD does not require them for the 15 December soft launch to the first 10 founders, so they do not hold back the invitations. The other items are Appendix I marketplace items.

- [ ] Seeded drafts and link-page previews are ready for the 15 target founders. **Founder, Backend.** PRD F-34, §7.9, Appendix I.
- [ ] Outreach drafts are reviewed, the recipient list is approved, and each message's `[VERIFY]` lines match what is live. **Founder, Content.** `docs/launch/outreach-variants.md`, if that file has merged.
- [ ] Initial creators are recruited and applications are relevant. **Founder.** PRD Appendix I.
- [ ] The support inbox is live with an auto-reply linking to the FAQ, and `{support_contact}` is set. **Founder.** PRD §10.16.
- [ ] **Announcement gate:** at least 10 genuine Founding Partner offers are live. **Founder.** PRD §14.3, Appendix I.
- [ ] **Announcement gate:** the pixel and server-event path has been verified on a live external domain. **QA.** PRD §14.3.
- [ ] **Announcement gate:** the checkout path is approved (section 1). **Founder.** PRD §14.3.
- [ ] The launch demonstration is a real, complete journey and does not claim instant payment. **Founder.** PRD Appendix I.
- [ ] First campaigns can complete without routine operator intervention. **QA.** PRD Appendix I.

## 4. Copy gate

- [ ] The banned-word check on `content/` and the marketing pages passes. **Content, QA.** FES-001 §19.4, AGENTS.md §17.
- [ ] No copy says or implies that {{brand}} holds, secures, moves or sends creator money. **Content, QA.** PRD K3.
- [ ] Every line marked **[COUNSEL O-21]** is reviewed or removed. **Founder, Content.**
- [ ] Every counter and count on public pages is a live database value. No invented numbers, testimonials, logos or receipts. **Frontend, Content.** FES-001 DR-09.
- [ ] Sponsorship disclosure requirements are clear in the brief and the Creator Kit. **Content.** PRD Appendix I, §11.5. **[COUNSEL O-21]**

## 5. Measurement

- [ ] North-star and supporting metrics are instrumented: the product events in PRD §10.14 and the time-to-value events in F-42. **Backend, Frontend.** PRD §14, F-42.
- [ ] A baseline is recorded for the Gate A check on 29 December: founders signed up, offers live, applications. **Founder.** PRD §14.3. Gate A passes at 15 founders signed up, 10 offers live and 25 applications.
- [ ] No page or email states a result as a promise. **Content.** PRD R30.

## 6. Launch morning (15 December)

- [ ] Release candidate is tagged and deployed; the deploy smoke test on `/api/health` passes. **Architect.** PRD §10.16, D14.
- [ ] The last successful tick is under 15 minutes old. **Architect.**
- [ ] One real sign-in email arrives in a fresh inbox within a minute and the link works once. **QA.** PRD R11.
- [ ] A test of the founding-slot publish path and the paid checkout path (or the fallback in section 1) succeeds in production. **QA.**
- [ ] No open P1 alert and no unresolved critical issue. **Architect.**
- [ ] Support inbox open; operator phone alerts on. **Founder.**
- [ ] Send the first invitations to the first 10 founders only. **Founder.** PRD §15.1.

## 7. During the day

Check at the start of each working block and at the end of the day. Thresholds are PRD numbers, not new ones.

- [ ] New errors in Sentry. **Architect.**
- [ ] Webhook events unprocessed for more than 15 minutes (INV-07). Emails queued for more than 1 hour (INV-08). Tick stale for more than 15 minutes. All three are P1/P2. **Architect.** PRD §10.11, §10.14.
- [ ] Sign-in failures or reports that the magic link isn't arriving (R11). **Founder.**
- [ ] New founders, offers published, applications, and anything stuck. **Founder.**
- [ ] Spam complaints from seeded outreach. **Stop sending if the rate passes 2%** (PRD R25 early signal). **Founder.**
- [ ] Reports and integrity flags (`support.md`). **Founder.**

**Pause the invitations and tell the Architect if** any P1 alert is open, a critical security issue appears, a statement or payment amount looks wrong (`disputes.md`, record errors), or the checkout is taking payment without activating listings. Whether to resume is the founder's decision.

## 8. End of day

- [ ] Record: counts against the Gate A baseline, issues found, what was paused, what was sent. **Founder.**
- [ ] Update `docs/HANDOVER.md` (what changed, tests run and results, open issues, risks, decisions needed) once the owner of that file approves. **Technical Documentation.** AGENTS.md §13.
- [ ] Note operator minutes spent. The PRD target is under 30 minutes a week (A8). **Founder.**

## 9. First week

PRD §15.4: onboard founders by hand (the one allowed manual effort), watch the north star daily, finish Wave 2, fix bugs.

- [ ] Daily: north star, confirmed settlements per week, stuck states, disputes, flags. **Founder.**
- [ ] 21 December: Wave 2 items shipped dark or on, per the cut order. **Backend, Frontend.** PRD §15.1.
- [ ] 29 December: Gate A decision. **Founder.** PRD §14.3.

## Open items for the founder

1. **The seven PRD §10.16 runbooks** (tick stalled, webhook lag, email outage, void a receipt, handle a DSR, rotate secrets, roll back a deploy) are not part of this PR. Architect owns the operational ones.
2. **Who ticks what.** Appendix I has no owners. The owners above are proposals based on `docs/LANES.md`.
3. **Soft-launch scope.** Which Appendix I items must be ticked before the first 10 founders are invited on 15 December, as opposed to before the public announcement. The PRD words Appendix I as "before the public announcement" and does not split them. Paid checkout approval is a launch blocker for paid checkout (D-29); the free founding listing can ship without it (R28). Decide where to draw the line.
4. **Counsel (O-9, O-21).**

## Disputes handled by email (founder ruling, 7 December 2026)

Support and dispute help go through **hello@Brasspin.co**. Brasspin does not hold or move the money and does not decide who owes what; the creator and the founder settle it (PRD §10.5.3). Our job is to make sure both people can see the record.

- [ ] **Ops:** hello@Brasspin.co receives mail, is read every business day, and replies leave from the same address. Send one test message in and one out, and note the date and the result here. *(Not run on 7 December: no mail access from the agent environment.)*
- [ ] **Ops:** SPF and DKIM for the sending domain pass (check with the mail provider's tool or a message header). *(NOT RUN on 7 December: the agent environment could not query DNS.)*
- [ ] **Support, per dispute email:** (1) find the deal by the reference in the email; (2) check the dispute reason (`not_received`, `wrong_amount`, `other`) and note on the deal; (3) check both parties were notified (outbox); (4) reply to both with the facts on the record and the statement; (5) do **not** promise a payment, order one, or mark anything resolved for either party; (6) if a party asks us to do so, say the platform cannot, and point them to their own resolve button.
- [ ] **Support:** reply within the time the founder publishes (`docs/legal-drafts/dispute-handling.md` says 2 business days; the founder must confirm they can keep it).
- [ ] **Support:** a dispute that sits for more than 14 days is noted for the founder, with both people's last message, but the platform still does not decide it.

## Sources

| Section | Source |
|---|---|
| 1 to 4 | PRD Appendix I (launch readiness), §14.3 (announcement gate), D-29, R28, O-6, O-7, O-9, O-12, O-18 to O-22 |
| 2 | PRD §10.10 to §10.16, §11.2, §11.9, US-02, US-05, US-07, US-11, US-14, INV-01 to INV-13 |
| 5 | PRD §14, F-42, §14.3 |
| 6 to 9 | PRD §15.1 (D14 and Launch rows), §15.4, §10.11, §10.14, R11, R25 |
