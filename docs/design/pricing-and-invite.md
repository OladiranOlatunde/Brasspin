# Pricing and invite-first deals

Status: revised design and editorial specification, 6 December 2026. Not implemented or launch-approved. ADR-038 and ADR-035 mechanisms remain proposed until approved. Founder decisions 1–6 override the old free-first-listing and $39 model. PRD/FES change control remains with Architect. Sources: AGENTS.md §§2,5,8,11; PRD US-01/02/05, R17/R22/R25/R28, K3, §8.5; FES-001 §§6–11,14.3,16,19,21; accessibility-checklist.md; launch/founding-30-offer.md and outreach-variants.md (superseded commercial copy); proposed invite ADR-038 in PR #112 and pass ADR-035 in PR #113 (not approved).

## 1. Product and information architecture

Founder: build offer → preview terms → select pass if needed → checkout → confirmed entitlement → send invite → creator accepts → existing terms confirmation → existing delivery, evidence, statement, direct payment and receipt flow. Existing public board and application queue remain intact, with BOARD_ENABLED and APPLICATIONS_ENABLED independently default OFF. Hide their navigation, CTAs and discovery surfaces when disabled; Backend must enforce access, not just hide links. Existing deal participants retain access to their records; flag behavior for historical applications needs Architect confirmation. No application, pitch or public profile setup before invite acceptance.

Pricing is public at /pricing. Checkout hand-off and return reuse the existing FES §16 pattern, subject to OQ-24. Proposed private invite URL /invite/[token] and founder offer-scoped send-invite route; exact route contract to Backend/Architect. Do not publish an invite URL in analytics, logs, OG metadata, referrers or offline storage.

## 2. Design system

Use paper background, surface cards, ink text and primary button, ink-soft supporting text, ink-muted captions, field-edge inputs, brand underlined links and 2px focus ring, brand-tint selected radio with visible dot. Status hues only for money/evidence, always icon plus text; use provisional-ink on tinted backgrounds. Geist Sans UI, Geist Mono tabular numbers through Money, Instrument Serif only optional editorial pricing lead. No new tokens or fonts. FES text-title-1 (28/34 mobile, 32/38 desktop), text-title-2 (24/30), text-body (16/24 mobile), text-caption (13/18 minimum). Use existing spacing scale (4px increments), 16px mobile gutters, 24px section gaps, 12px field radius, 16px card radius, 20px outer panel radius. At 320/390 one column; 768+ pricing cards side by side, shared CTA below; founder form and summary two columns at 1024+, form first in DOM. Invite stays single-column, centered readable measure at all sizes. No gradients, decorative badges, illustrations, timers, animated counters or preselected paid option. Use existing Button, Card, CardTitle, ChoiceCards, FormField, Money, InlineNotice, Skeleton, EmptyState, OfflineBanner and CopyButton where appropriate; registry docs/components.md missing on inspected main, Frontend must register before adding new components.

## 3. Pricing screen /pricing

Reading order:
1. Brand header, quiet sign-in link if anonymous.
2. H1: Choose a pass for your creator campaign
3. Lead: Invite creators you want to work with. Pay them directly on the terms you agree.
4. Pilot notice: We're preparing a small pilot. Pass purchases are not open yet. (Only replace after verified checkout approval and availability.)
5. Two equal radio cards, no default selection. H2 names, full price and unit, capacity, arithmetic, limitations.
6. Shared cost disclosure and seller/refund information, then one primary CTA.
7. Quiet FAQ links, no repeated primary CTA.

| Campaign Pass | Founding Annual Pass |
|---|---|
| $49.00 USD once | $199.00 USD for 12 months |
| One launch, up to 5 deals | Up to 10 active deals per offer for 12 months; no proposed annual total-deal cap |
| $49.00 for one deal; $9.80 per deal if all five are used | Available to the first 20 founders |
| Creator fees are separate | Example: 5 deals = $39.80 each; 20 deals = $9.95 each |
| No claim of automatic renewal or launch duration | Examples are not forecasts or minimum usage |

Campaign examples for 1–5 deals: $49.00, $24.50, $16.33 (rounded half-up), $12.25, $9.80. $49.00 divided by 3 is $16.333…; the half-up illustration is $16.33 per deal. Money remains integer cents and amounts are displayed with the shared money.ts helpers; the pass price is $49.00 regardless of how many deals are used. Annual examples divide the annual fee by actual number of deals; up to 10 active deals per offer but no invented overall annual deal cap, no zero-deal division, no promise of savings. At five full Campaign Pass purchases ($245.00), the annual fee is $46.00 lower, but only if the founder actually needs five separate launches and qualifies. Do not use this as a promotional badge. Prices/capacity from server config in integer cents; ADR-035 names CAMPAIGN_PASS_PRICE_CENTS=4900, CAMPAIGN_PASS_MAX_DEALS=5, FOUNDING_ANNUAL_PRICE_CENTS=19900, FOUNDING_ANNUAL_SEATS=20, FOUNDING_ANNUAL_MONTHS=12; existing MAX_SLOTS_PER_OFFER=10 applies per offer. No differently named replacement constants. Backend owns rounding and entitlement rules. Do not calculate payable totals in UI.

Shared copy: “The pass covers access to {{brand}}. Creator fees are separate. You agree the amount with each creator and pay them directly. We do not hold or transfer creator payments.” Counsel O-21 review required. Show actual seller identity and refund terms before purchase, not invented placeholders in live UI. Seller line template: “Sold by {approved_seller_display_name}. See refund terms.” Merchant-of-record legal identity must be reconciled with O-20 by Founder/counsel; no payment-provider brand in product copy. Tax line: “Any applicable tax and the final total are shown before you pay.” Counsel review required. Refund policy for the new passes is undecided; do not reuse the old zero-applicant extension or promise refunds. Block live checkout until approved terms and seller disclosure are available.

| State | Visible copy and action |
|---|---|
| Pilot / unavailable | Purchases are not open yet. No buy CTA; quiet return link. |
| Ready | Select a pass. Primary: Continue to checkout. If no selection, show linked error and focus radio legend. |
| Loading | Loading passes…; geometry-matched skeleton, aria-busy, no actionable prices. |
| Availability unknown | We couldn't check availability. Primary: Try again. No fabricated seat count. |
| Annual sold out | All founding annual passes have been claimed. Annual radio unavailable with reason; Campaign selectable. |
| Already purchased | You have {pass_name}. {remaining_deals_or_expiry}. Primary: Go to your offers. No duplicate purchase CTA. |
| Error | We couldn't load the passes. Try again. |
| Offline | You're offline. Connect to check prices and availability. No checkout queue. |
| Permission denied | Sign in with your founder account to continue. Primary: Sign in. |

Only show remaining seats from authoritative fresh server count. If unavailable, omit count. No “filling fast” or countdown. No silent substitution of Campaign when Annual sells out.

## 4. Checkout hand-off and return

H1: Review your pass. Summary card: selected pass, price USD, capacity/term, creator fees separate, seller, refund terms, tax disclosure. Quiet Change pass link. Primary: Continue to checkout. On tap show Opening checkout…; preserve draft, server rechecks eligibility and price, create/reuse idempotent session. No card fields on our screen. If price changed or seat lost, return to review with explicit change; never silently charge a different price. If anonymous, sign-in first, then restore selected pass without sensitive storage.

Return screen must not infer purchase from URL or browser success. Server-verified order and entitlement only. Proposed return polling per FES §16.5; OQ-24 contract pending.
- Loading/pending: “Checking your purchase. This can take a moment.” No repeat payment action.
- Confirmed: “Your {pass_name} is ready.” Primary: Continue to your offer (or Create an offer if no draft).
- Delayed: “We haven't confirmed your purchase yet. Don't pay again.” Primary: Check purchase status.
- Cancelled: “Checkout was cancelled. Your offer is still saved.” Primary: Return to review.
- Error: “We couldn't confirm your purchase. Don't pay again until we check.” Primary: Check purchase status; quiet support link.
- Already purchased: show existing entitlement, no second checkout.
- Offline: “Reconnect to check your purchase.” No queued charge.
- Payment reversed / access ended: “This pass is no longer active.” Primary: View your offers; no automatic loss of existing deal records. Entitlement/refund behavior requires decision.
- Permission denied: “Sign in with the account used for this purchase.” No order details exposed.

## 5. Creator invite on phone

Target: 30 seconds of active interaction for a returning or newly signed-in creator to accept, excluding inbox delivery delay; measure, never advertise as proven. No app install, board navigation, application, pitch, or repeated email entry. **Founder ruling: the invite token is 256-bit random with seven-day expiry from the latest send.** The raw invite token must never be stored in the outbox: Backend encrypts the token-bearing payload with AES-256-GCM using a key derived from INVITE_HASH_SECRET, the sender decrypts then blanks the payload, and blanked payloads are purged at expiry. No new secret or dependency. These are implementation and QA requirements, not work performed by this design PR. Proposed ADR-038: invite is distinct from auth; invited email locked, seven-day expiry, single-use accept, resend invalidates old token; accept transitions to awaiting_confirmation, existing 72h R22 confirmation remains. These details are proposals pending OQ-65–69; use server-supplied expiry and actual state, never hardcode. No auto-accept on GET or email preview.

390px wireframe, top to bottom:
```
[Brand]                         Help
{founder_name} · {product}
H1 You're invited to a paid deal
{one-line brief}
[ Base fee          {base_fee} ]
[ Maximum total     {total_cap} ]
[ What you'll make  {deliverables} ]
[ Due               {date} ]
[ Usage rights      {rights} ]
[ Payment           {agreed_timing} ]
[ Full frozen terms visible: bonus conditions, deadlines, rights, disclosure, cancellation and payment ]
[ Accept invite ]   (one ink button)
Decline invite       (underlined secondary)
You pay nothing to accept.
The founder pays you directly.
```
Base fee and cap from frozen terms, not invented. If conditional, state conditions beside amount. Render ALL frozen terms visibly by default ABOVE Accept in reading and focus order, including bonus thresholds, eligibility, windows, caps, rights, disclosure, cancellation, dispute handling and direct payment. No accordion, disclosure or tooltip may hide material terms. For UGC production, no results-gated base fee. Founder identity and product visible from authorized invite preview only, no unsupported trust badge. No public indexing; no third-party scripts or prefetch; private no-store and no-referrer. Follow proposed ADR-038: show the masked invited-address hint (for example j***@example.com) in sign-in and wrong-account states; never disclose the full recipient address. Invite token is not an authentication credential. Do not show other invitees.

Accept when signed out: “Confirm your email to accept this invite.” Primary: Send me a sign-in link. No editable recipient field under proposed locked-email rule. After send: “We sent a sign-in link to {masked_invited_email}. It works for 15 minutes.” Masking is supplied by the server. Primary: Open Mail if supported; otherwise Send link again when allowed. Quiet Wrong email? Ask the founder to send a new invite. No countdown timer; show resend availability in words. Auth link can open another browser; signed return context must be approved for invite routes, no raw token in analytics. On return show same terms, primary Accept invite; no mutation from opening auth link. If already signed in correctly, direct accept POST. Then “Invite accepted. Confirm the terms before you start work.” Primary: Review and confirm terms. Do not merge acceptance and R22 confirmation without founder ruling.

| State | Copy / primary action |
|---|---|
| Loading | Loading your invite…; skeleton, no amounts guessed. |
| Valid | You're invited to a paid deal / Accept invite. |
| Expired, founder-authorized status | This invitation expired on {expiry_date}. / Send a new invite if allowed. |
| Revoked, founder-authorized status | You cancelled this invitation. / Back to offer. |
| Public expired / revoked / consumed / invalid | This invitation is no longer open. Ask the founder for a new link. No action; identical response for all four cases. |
| Already accepted (authenticated invitee) | You've already accepted this invitation. / Go to your deal. No second accept. |
| Wrong account | This invitation was sent to {masked_invited_email}. You're signed in with another account. / Switch account. No unmasked address or override. |
| Paused or unavailable | This deal isn't available to accept right now. / Try again, only if retryable. |
| Decline | Decline this invite? You won't be able to accept this link afterwards. / Decline invite; quiet Cancel. |
| Declined | Invite declined. No work is expected from you. No further CTA. |
| Error | We couldn't accept your invite. / Try again; reconcile state before retry. |
| Offline | You're offline. Reconnect to accept this invite. No queued acceptance. |
| Terms changed | This invite is no longer current. Ask the founder for a new link. Never substitute terms. |

## 6. Founder send invite

Offer-scoped screen, H1 Send an invite. Lead: “Invite a creator directly. They'll see the work and pay before deciding.” Form: Creator email (required, email keyboard, autocomplete=email); optional personal note only if contract approves, otherwise omit. Read-only summary of offer, deliverables, base fee, maximum total, due dates, usage rights; quiet Edit offer link before send. Show pass and available deal capacity from server; distinguish held slot from accepted deal. No promise about whether expired/declined invites restore pass quota until approved. Primary: Send invite. Helper: “The creator can read the offer without an account. They'll sign in to accept.” Only show after implementation verified. Preview email in expandable read-only region. No bulk send, imported lists or automated outreach.

| State | Copy / action |
|---|---|
| Empty offer | Create an offer before inviting a creator. / Create an offer. |
| Loading | Loading your offer…; no send. |
| Ready | Send invite. Validate on blur then live; invalid submit focuses first field. |
| Sending | Sending invite…; idempotent server action. |
| Sent | Invite sent to {email}. / View invite. Show “Sent” only when delivery submission is confirmed, not inbox delivery. |
| Delivery pending | Invite created. We're still checking email delivery. / Check invite status. |
| Delivery failed | Invite created, but the email wasn't sent. / Send again. Do not create another deal. |
| Duplicate | An invite already exists for this email. / View invite. |
| No capacity | This pass has no available deal capacity. / View passes. |
| Expired | Invite expired. / Send a new link, if allowed. |
| Revoked | Invite cancelled. / Back to offer. |
| Accepted | Invite accepted. / View deal. |
| Error | We couldn't send the invite. Your details are still here. / Try again. |
| Permission denied | You can't send invites for this offer. / Go to your offers. |
| Offline | Reconnect to send the invite. No queued send. |

Resend/revoke actions on detail screen, not competing primary buttons; confirm revoke consequence, keep audit trail, never expose token in logs. No copied link unless contract allows; proposed email-bound acceptance prevents forwarding from granting identity. Rate limits and opt-out handling Backend/Architect; no claim of delivery or acceptance until server confirms.

## 7. Final editorial copy and string handoff

Use stable IDs below in the existing copy modules; brand interpolation from BRAND.name, origin from APP_ORIGIN, amounts from config/Money. All strings sentence case, no exclamation marks. Editorially ready, but capability-dependent strings must stay gated until verified; counsel-sensitive money/legal copy awaits O-21. No payment-provider name. Pilot notice is the only live marketing copy until actual availability verified.

| ID | Copy |
|---|---|
| pricing.title | Choose a pass for your creator campaign |
| pricing.campaign.name | Campaign Pass |
| pricing.campaign.detail | One launch. Up to {max_deals} deals. |
| pricing.campaign.math | {per_deal} per deal if you use all {max_deals}. |
| pricing.annual.name | Founding Annual Pass |
| pricing.annual.detail | Up to {max_active_deals_per_offer} active deals per offer for {months} months. {founder_seats} founder seats. Pending founder confirmation: seats vs deals. |
| pricing.annual.math | At {example_deals} deals, that's {per_deal} per deal. |
| pricing.separate | Creator fees are separate. You pay each creator directly. |
| pricing.pilot | We're preparing a small pilot. Pass purchases are not open yet. |
| pricing.cta | Continue to checkout |
| invite.title | You're invited to a paid deal |
| invite.accept | Accept invite |
| invite.decline | Decline invite |
| invite.no_fee | You pay nothing to accept. |
| invite.accepted | Invite accepted. Confirm the terms before you start work. |
| invite.expired | This invitation is no longer open. Ask the founder for a new link. |
| founder.invite.title | Send an invite |
| founder.invite.email | Creator email |
| founder.invite.cta | Send invite |
| founder.invite.sent | Invite sent to {email}. |
| auth.invite.title | Confirm your email to accept this invite |
| auth.invite.cta | Send me a sign-in link |
| auth.invite.sent | Check your email. Your sign-in link works for 15 minutes. |
| auth.invite.expired | That sign-in link expired. Send a new one. |
| evidence.youtube.pending | YouTube check pending |
| evidence.youtube.verified | Live on YouTube, checked {date} |
| evidence.youtube.failed | We couldn't check this post on YouTube. |
| evidence.other | Creator-reported. We have not independently checked whether this post is live. |

Show “Live on YouTube, checked {date}” only after a successful official API check with actual server-recorded check date. It does not establish creator ownership, performance or payment. Until integration verified, use creator-reported even for YouTube. No scraping. Other platforms remain creator-reported until approved API access exists.

### Creator invitation email

Subject: {founder_name} invited you to a paid deal
Preheader: Review the work and pay before you decide.

Hi {creator_name_or_there},

{founder_name} from {product} has invited you to create {deliverable_summary}.

Base fee: {base_fee}
Maximum total: {total_cap}
Due: {due_date}

Review the full terms before deciding. You pay nothing to accept. The founder pays you directly.

[Review invite]({invite_url})

This invite is for the email address it was sent to. If an expiry is provided, render a separate sentence: “This invitation expires on {expiry_date}.” If you weren't expecting the email, you can ignore it. Never send conditional instructions as literal email text.

{{brand}}

Render optional expiry as a separate conditional sentence, never literal “if an expiry…”. Use plain text equivalent, escaped HTML, HTTPS link, one primary action. No raw token in telemetry. Subject fallback “You've been invited to a paid deal” if dynamic subject would exceed 89 characters or contain unsafe punctuation/newlines. Include truthful sender identity and approved opt-out mechanism where required; no automated send before approval.

### Sign-in email (existing E-01 wording)

Subject: Your {{brand}} sign-in link

Use this link to sign in and return to your invite.

[Sign in]({sign_in_url})

This link works for 15 minutes and can be used once. If you didn't request it, ignore this email.

For ordinary sign-in omit “and return to your invite”. Do not describe sign-in as acceptance. No provider name.

### Founder outreach update (manual, not sent)

Hi {first_name}, I'm {sender_name}, building {{brand}}. I'm writing because {reason}.

We're preparing a small pilot for founders who already know the creators they'd like to work with. The idea is to set the work and pay up front, send a private invite and pay the creator directly.

The planned Campaign Pass is $49.00 for one launch with up to five deals. The planned Founding Annual Pass is $199.00 for 12 months, with up to 10 active deals per offer and 20 founder seats (pending founder confirmation: seats vs deals). Creator fees are separate. Purchases aren't open yet.

Would you like to see the pilot when it's ready? If you'd rather not hear from me, say so and I won't write again.

{sender_name}

Use only approved recipients and truthful reason per outreach-variants.md; no follow-up automation or actual send. Remove stale free-listing/$39 copy from live surfaces via Content/Frontend change control. Existing founder draft is historical, not current offer. Do not claim verified metrics, receipts or checkout availability until independently verified.

## 8. Accessibility design pass and acceptance

Design review only; no rendered UI or assistive technology tests performed.
- AX-G-05: one h1, sequential h2/h3; landmarks, skip link, logical DOM and focus order; no card title jumps.
- AX-BTN-01–05: native controls, one ink primary, 44px targets, loading announcement, stable width, no invalid-form disable; unavailable option explains reason.
- AX-RAD-01/02: fieldset/legend, keyboard arrows, selected dot plus tint; no preselection.
- AX-FLD-01–08: visible labels, linked helpers/errors, email inputmode/autocomplete, first invalid focus and linked summary, no wiped input.
- AX-MNY-01/02: two decimals, one accessible amount, right-aligned tabular figures; math examples read in order.
- AX-INN-01, AX-SKL-01, AX-OFF-01: polite status, blocking alert, aria-busy, persistent offline notice, no focus theft.
- AX-SHT-01–04: decline/revoke dialog focus trap, Escape, visible cancel, restore focus, explicit consequence.
- AX-AUTH-01/02: focus confirmation heading, announce resend availability once; no ticking countdown.
- WCAG 2.2 AA: 4.5:1 normal text, 3:1 large/nontext; visible focus not obscured by footer, reflow at 320px and 400% zoom, 200% text, safe areas, landscape, reduced motion. Test 320/390/768/1024/1440; no horizontal scroll. No sticky CTA covering terms or keyboard.
- QA: axe every state, no serious/critical findings and resolve remaining findings; keyboard-only, VoiceOver iOS Safari and NVDA Chrome; actual checkout hand-off and return accessibility; screen reader reads pay/conditions before accept. Test wrong account, expired/reused token, resend, double tap, lost response, no capacity, concurrent last annual seat, checkout cancellation and delayed webhook, offline, both flags independently, YouTube failure and other-platform provenance.
- Usability: observe at least five creators on phones, measure active interaction and total elapsed separately from email delay; target median active time ≤30s, record completion/errors and p90, no claim until measured. Confirm participants can explain pay, work, rights and next step without prompting. Founder can explain actual pass fee and separate creator fees. No speed target overrides informed consent.

## 9. Decisions and implementation handoff

Founder decisions: two pass products and prices, 20 founder seats pending clarification of seats vs deals, invite-first front door, default-off flags, YouTube-only official verification and design bar. ADR-038/035 mechanics and identifiers are proposals, not approved runtime contracts. Proposed: route names, config identifiers, layout and state copy, example arithmetic, ADR-038 mechanics. Open: launch duration, deal quota consumption/restoration, annual start/end and renewal, seat allocation/refund/repurchase, existing free/rebook entitlement migration, tax/seller/refund policy, actual checkout approval, invite expiry and locked-email rules, decline/revoke and rate limits, signed return allowlist, optional note, historical application visibility. Do not invent defaults for money or legal policy. Founder/Architect resolve; Backend enforces entitlements, flags, 256-bit token generation, seven-day expiry, encrypted outbox payload handling and email lifecycle, verification; Frontend implements registered components and copy; QA verifies actual behavior; Content/counsel approve legal lines and opt-out; Ops verifies hosting/pricing facts and delivery. Hosting not selected or researched here. No claims of current vendor prices or latency.

No PRD/FES edits, code, schema, payment calls or emails sent. docs/STATUS.md and docs/components.md not found on inspected main; release-gate L-01/L-03 remain unverified. Local lint/typecheck/tests unavailable through repository connector; CI required. Design sign-off remains pending rendered review.


## 10. Revised screens and editorial handoff — 6 December

**Review resolution:** S1 $16.33 is the approved half-up illustration for three Campaign Pass deals; the earlier upward estimate is withdrawn. S2 masked email and uniform public closed-link state follow proposed ADR-038. S3 constant identifiers follow proposed ADR-035. S4 annual copy uses up to 10 active deals per offer and **20 founder seats — pending founder confirmation: seats vs deals**. S5 full terms are visible above Accept.

**Checkout policy placeholders (not approved, do not publish as policy):**
- Refund terms: **[FOUNDER PLACEHOLDER: refund eligibility, request channel, deadlines, exclusions and effect on active deals. No refund promise.]**
- Seller disclosure: **[FOUNDER PLACEHOLDER: verified legal seller / merchant-of-record identity, jurisdiction and contact. No unapproved provider name.]**
- Renewal: **[FOUNDER PLACEHOLDER: whether renewal is offered, how consent is collected, price and what happens when 12 months end. Do not claim automatic renewal.]**
- Do not enable purchase until founder and counsel approve these terms and the actual checkout is verified.

**Homepage / S-01 while both flags default OFF:** Eyebrow “Paid creator work, clear from the start.” H1 “Know who you want to work with? Start with a clear offer.” Lead “Set the work, pay and deadlines. Invite a creator privately. They see the terms before deciding.” One primary button “Create an offer” when the invite builder exists; while the pilot is unavailable use “See how it works” with no fake registration path. Underlined “See pricing” link. Creator instruction “Received an invite? Open the link in your email.” Trust line “Founders pay creators directly. Creator fees are separate from pass prices.” No Browse, Apply, public offer counts or teaser while flags OFF; keep underlying board and queue code. The live homepage is not changed by this document PR.

**Evidence in UI:** successful official API: “Live on YouTube, checked {date}” with the actual check date. Every other platform, plus YouTube without a successful check: “Creator-reported. We have not independently checked whether this post is live.” No extrapolation to performance, ownership or payment.

**Invitation token and expiry copy:** A 256-bit random invitation token is valid for seven days after the latest send. Show the actual server-provided expiry date; do not confuse this with the 15-minute sign-in magic-link lifetime. Never log or store a raw invite token in the outbox; the Backend must use AES-256-GCM encryption with a derived `INVITE_HASH_SECRET` key, decrypt and blank after send, and purge blanked payloads at expiry. Do not imply these controls exist until verified.

**Invite exceptions:** expired, revoked, accepted and invalid public links all read “This invitation is no longer open. Ask the founder for a new link.” Authenticated founder may see “This invitation expired on {expiry_date}” or “You cancelled this invitation”; authenticated invitee may see “You've already accepted this invitation. Go to your deal.” Wrong account: “This invitation was sent to {masked_invited_email}. You're signed in with another account.” Action “Switch account.” All states protect the full invited email.

**Additional final-copy drafts:** see `docs/launch/invite-first-copy-119.md` for the three-email sequence, founder FAQ and missed-delivery explainer, and `docs/launch/landing-page-copy.md` for the homepage-specific replacement. These drafts need review before publication. 
