# ADR-038: Invite-first deals (bring your own creator) are a front door

| | |
|---|---|
| **Status** | **Accepted** by the founder on 6 December 2026, with the rulings in section 8 and the approval record. Where section 8 differs from the text above it, section 8 governs. The sections above are updated only where noted. |
| **Date** | 5 December 2026 (renumbered from ADR-034 on 6 December 2026: ADR-034 is the wrapper-links ADR on main) |
| **Author** | Principal Software Architect |
| **Founder decision (verbatim)** | "Invite-first deals (BYOC) are a front door. The founder builds an offer, sends a magic link, and the creator accepts it on their phone. No application step. Do not replace the rest of the product." |
| **Related decision** | "The public board and the application queue are hidden behind feature flags (default OFF). Nothing is deleted." (ADR-036) |
| **Changes PRD text?** | **Yes.** Draft change control for PRD v1.5 is in `docs/architecture/prd-v1.5-change-control-draft.md`, with exact lines. The PRD is not edited. |

Claim tags follow `AGENTS.md` §2. Line numbers refer to `docs/Brasspin_PRD.md` on `origin/main` at 49f409c.

## 1. Context

*Requirement.* PRD §10.5.3 (line 2897): `(invited) --creator accepts--> active (free rebooks only)`. PRD §10.6.2 (lines 2980 to 2981) has `POST /deals/{id}/rebook`, `/accept-invite` and `/decline-invite`. US-14 (lines 1304 to 1320): a rebook creates a deal with a pre-assigned creator, who "can accept or decline"; a decline makes the deal `cancelled` with no reliability event.

*Approved decision.* R22 (ADR-023): the creator confirms the frozen terms within 72 hours (C-53); the founder's agreement is the published offer. R17 (ADR-018): tracking links are created at creator confirmation. R9 (ADR-010): a new deal starts in `awaiting_confirmation`.

*Existing implementation (verified on main).* `src/server/domain/states/deal.ts` has `accept_invite: invited -> active` and no decline, expiry or revoke event. `deals.creator_id` is NOT NULL with a foreign key to `creators(id)` (`src/db/schema/deals.ts`). `creators` needs a unique `handle` and a `display_name`. Slots are taken by one atomic `slots_filled + 1` update (`src/server/applications/repository.drizzle.ts`). No invite code exists.

*Consequence of the above.* An invited creator who has no account cannot have a `creators` row, so a deal for them cannot satisfy `creator_id NOT NULL`.

## 2. Decision

### 2.1 Shape

Invite-first is a **second way to start the same deal lifecycle**. After the creator confirms, everything is unchanged: deliverables, tracking links, measurement, statement, payment handshake, receipt, rebook. Applications are not replaced and not deleted. They are hidden by `APPLICATIONS_ENABLED` (ADR-036).

### 2.2 What an invite creates

When the founder sends an invite for a live offer, one transaction creates:

1. A **deal** in `invited`: `offer_id`, `startup_id`, `application_id` NULL, `creator_id` NULL, `terms_snapshot` and `terms_hash` frozen from the offer at this moment, `measurement_days`, `attribution_days`, `link_mode`, optional `founder_note` (existing column, at most 500 characters).
2. A **`deal_invites`** row holding the token hash, the invited email address, expiry and send count (section 4).
3. One **slot**: `slots_filled + 1` through the same atomic statement the accept flow uses. If no slot is free the request fails with `409 state_conflict` ("All spots are filled", as today).
4. An `audit_log` row (`deal.invite_created`) and one outbox email (idempotency key = template + deal + send number).

Terms are frozen when the invite is sent. The founder cannot change them afterwards. To change terms, the founder revokes the invite and sends a new one. This matches PRD US-05: "existing deals keep their snapshot".

### 2.3 The invite token

| Property | Proposal |
|---|---|
| Form | 32 random bytes from the platform CSPRNG, base64url. URL `/invite/{token}` |
| At rest | SHA-256 of the token, in `deal_invites.token_hash`, unique. The token itself is never stored or logged. A 256-bit random value does not need a slow hash |
| Lifetime | 7 days from the latest send (`INVITE_TTL_DAYS`, founder-set) |
| Single use | Consumed when the creator **accepts** (`consumed_at` set in the accept transaction). Opening the page does not consume it. Declining also ends it |
| Resend | Mints a **new** token, replaces the stored hash, invalidates the old link, restarts the 7 days, sends the email again. Limited by a send cap and a cooldown (section 4.3) |
| Revoke | Founder action. Deal goes to `cancelled`; the slot is released; the link then shows "This invitation is no longer open" |
| Page handling | `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `noindex`, no cookies, no third-party request, no analytics event carrying the token |
| Lookup abuse | Rate limited per IP with the Postgres counter (ADR-016). Unknown, expired, consumed and revoked tokens all return the same "not open" page, so a visitor cannot probe |

### 2.4 The creator's path on a phone

One primary action per screen, plain words.

| Step | Screen | Primary action | What happens |
|---|---|---|---|
| 1 | Invite page, no account needed. Shows the founder's product, the brief, the pay terms, the dates and the rights, read-only, with the terms fingerprint | **Accept invitation** | If already signed in as the invited address, go to step 3. Otherwise step 2 |
| 2 | "We sent a sign-in link to j***@example.com" | none (open the email) | A standard Auth.js magic link (15 minutes, C-24) goes to the **invited address** with a signed `returnTo` (ADR-025) back to the invite. Opening it signs the creator in |
| 3 | Short form, only if the user has no creator profile: display name and a checkbox "I am 18 or older" | **Accept and continue** | One transaction (section 2.5) moves the deal to `awaiting_confirmation` and consumes the token |
| 4 | Confirm screen (R22): the frozen terms again, with the `confirm_by` time | **Confirm these terms** | `awaiting_confirmation` to `active`, `confirmed_at` set, tracking links created (R17) |

Decline is a secondary link on step 1. It needs no account and no sign-in, and it creates none.

A second link at the foot of the invite email and page, "I don't know this person", records a suppression for that address (section 4.2) and makes the token unusable.

### 2.5 A creator with no account yet

- The invite page needs no account. Nothing is created for a visitor who only reads or declines.
- Sign-in happens only at step 2, through Auth.js. The first sign-in creates the `users` row (adapter behaviour; OQ-48).
- **No creator profile exists until accept.** At step 3 the accept transaction: checks the signed-in verified email equals the invited address (hash comparison); creates the `creators` row if none exists (display name from the form, handle generated from it with a numeric suffix on collision, editable later); sets `users.is_creator` and `users.adult_attested_at`; sets `deals.creator_id`; sets `confirm_by` to now plus 72 hours; moves the deal to `awaiting_confirmation`; consumes the token; writes `audit_log`.
- If the signed-in address differs from the invited address, the page says the invitation was sent to `j***@example.com`, and offers no way around it. The founder can "Change address", which is a revoke plus a new invite.
- An existing creator who is signed in skips steps 2 and 3's profile form.

### 2.6 Deal state machine changes

Existing transitions not listed are unchanged. **Proposed, not approved.**

| From | To | Actor / trigger | Guard and effects | Status |
|---|---|---|---|---|
| (founder sends invite) | `invited` | Founder | Offer `live` and a free slot. Terms frozen. Slot taken | New |
| `invited` | `awaiting_confirmation` | Creator, token holder, signed in as the invited address | Token valid and not consumed; offer not `paused`, `closed` or `expired`. Binds `creator_id`. Sets `confirm_by` | **Changes** PRD line 2897 (was `active`) |
| `awaiting_confirmation` | `active` | Creator | Unchanged (R22, C-53). Links created (R17) | Unchanged |
| `awaiting_confirmation` | `expired_unconfirmed` | Tick | 72 hours. Slot reopens. No reliability event | Unchanged |
| `invited` | `cancelled` | Creator (decline, token holder) | No reliability event. Reason `declined` in `audit_log.after`. Slot released | Fills PRD US-14 for token-holders; the decline event also exists in the rebook path |
| `invited` | `cancelled` | Founder (revoke) | Reason `revoked`. Slot released. Token invalidated | New |
| `invited` | `cancelled` (reason `invite_expired`) | Tick | `now > expires_at` and not consumed. Slot released. No reliability event | New transition on an existing state (OQ-66 ruling) |
| `invited` | `cancelled` | System | Offer closed by the founder or operator. Reason `offer_closed` | New |

The rebook path (known creator, PRD US-14) keeps its authenticated routes. It uses the same `invited` state, but `creator_id` is already set and the creator accepts without the token steps. **Proposal:** a rebook accept also goes to `awaiting_confirmation`, so one confirmation rule (R22) covers every deal. PRD line 2897 sends it straight to `active` today (open decision OQ-69).

**Reason codes** go in `audit_log.after`, as for ADR-015. No new column.

### 2.7 Offers, slots and pauses

| Offer state | New invite | Creator accepts an open invite |
|---|---|---|
| `draft`, `pending_payment` | Not allowed (`409`) | n/a, no invite can exist |
| `live` | Allowed if a slot is free and the pass allows it (ADR-035) | Allowed |
| `filled` | Not allowed (no free slot) | **Allowed.** The invited creator holds a slot already; it is counted in `slots_filled` |
| `paused` | Not allowed | **Blocked** with `409 state_conflict` ("This offer is paused"). The invite stays valid until its own expiry. The founder can resend after resuming, which restarts the 7 days |
| `closed`, `expired` | Not allowed | Not possible. Closing cancels open invites in the same transaction (reason `offer_closed`) |

A slot is held from `invited` onward. It is released by `cancelled` and `expired_unconfirmed`. Release must reopen the offer when it was `filled`: this needs a `filled` to `live` transition, which the PRD does not have (OQ-38). **Proposal:** add `filled -> live` (system) when `slots_filled < slots_total` and the offer is not expired or closed. INV-01 ("count of non-cancelled deals", line 3254) must be read as "deals holding a slot": the statuses above that release a slot are excluded.

### 2.8 Endpoints

All under `/api/v1` (ADR-003). All mutations check `Origin` and `Sec-Fetch-Site` (ADR-026). *Proposal.*

| Method and path | Caller | Purpose | Idempotency-Key |
|---|---|---|---|
| `POST /offers/{id}/invites` | Founder, owner | Create the invite, the deal and the slot hold; send the email | Required |
| `GET /offers/{id}/invites` | Founder, owner | List invites for the offer with status; never shows tokens | n/a |
| `POST /deals/{id}/invite/resend` | Founder | New token, new 7 days, email again | Required |
| `POST /deals/{id}/invite/revoke` | Founder | Cancel the invite | Required |
| `GET /invites/{token}` | Anyone with the token | Invite view (frozen terms, founder and product name). No auth. No cookies | n/a |
| `POST /invites/{token}/accept` | Signed-in creator | Section 2.5 transaction | Required |
| `POST /invites/{token}/decline` | Token holder, no sign-in | `invited` to `cancelled` | Required |
| `POST /invites/{token}/stop` | Token holder, no sign-in | Suppress the address; invalidate the token | Required |
| `POST /deals/{id}/accept-invite`, `/decline-invite` | Authenticated creator | PRD routes, kept for rebooks | As ADR-016 |

The confirm endpoint is the F-47 endpoint in PR #106. This ADR adds none for confirm.

### 2.9 Data (migration proposal)

All append-only migrations in `drizzle/`.

1. `deals.creator_id` becomes **nullable** with `check (status = 'invited' or creator_id is not null)`. This is the ADR-004 pattern. Existing rows satisfy it.
2. New table `deal_invites`:

| Column | Type | Null / default | Notes |
|---|---|---|---|
| `id` | uuid | PK | |
| `deal_id` | uuid | NN, UQ, FK `deals(id)` | One invite per deal. Resend changes the row, not the count |
| `token_hash` | text | NN, UQ | SHA-256 hex |
| `invitee_email` | citext | null | Personal data. Cleared when the deal leaves `invited` |
| `invitee_email_hash` | text | NN | Lowercased address, keyed hash. Kept for the address lock and for suppression |
| `expires_at` | timestamptz | NN | Latest send plus `INVITE_TTL_DAYS` |
| `send_count` | smallint | NN, default 1 | CHECK 1 to `INVITE_MAX_SENDS` is enforced in code; the schema check is a generous upper bound |
| `last_sent_at` | timestamptz | NN | Cooldown |
| `consumed_at` | timestamptz | null | Set at accept |
| `created_at` | timestamptz | NN, default `now()` | |

3. New table `invite_suppressions`: `email_hash text PK`, `created_at`. Checked before every send, for every founder.
4. Constants in `src/config/constants.ts` (new C-numbers, founder approval): `INVITE_TTL_DAYS` 7 (founder-given), `INVITE_MAX_SENDS`, `INVITE_RESEND_COOLDOWN_MINUTES`, `INVITES_PER_FOUNDER_PER_DAY`, `INVITES_PER_ADDRESS_PER_DAY`. Values other than 7 are open (OQ-68).
5. A tick step expires invites (INV-05: no deal may sit in a state past its deadline by more than an hour). The PRD tick list has no such step; PR #108 (tick) is open and owns the T-numbers.

### 2.10 Authorization

`can()` rules (ADR-003, `src/server/policy/can.ts`): the founder who owns the offer may create, list, resend and revoke. A token holder may read, decline and stop with no account. Only a signed-in user whose verified email equals the invited address may accept. A founder sees the invitee address they typed. After accept they see the creator's display name and handle, as today. A creator never sees another invite's data.

## 3. Alternatives considered

| Option | Why not |
|---|---|
| Create the deal only at accept, with no `invited` state for new creators | The founder asked for a deal in `invited`. It would leave the slot and the frozen terms unrecorded while the invite is out |
| Let the invite token sign the creator in directly (one email instead of two) | Makes a 7-day sign-in credential. ADR-001 rules out hand-rolled authentication. Recorded as open decision OQ-65 |
| Founder creates an `applications` row on the creator's behalf | Fakes applications. It would feed `no_response_7d`, apply-rate limits and application metrics with rows no creator wrote |
| Placeholder `creators` row at invite time | Stores a profile the person never made. Breaks "no profile until accept" and the unique handle |
| Link-only invites with no email | No address lock, so a forwarded link can be accepted by the wrong person. Recorded in OQ-65 |

## 4. Security and abuse

### 4.1 Threats

| Threat | Control |
|---|---|
| Guessing a token | 256-bit random; hashed lookup; per-IP rate limit; uniform "not open" page |
| Token leaked in a shared link or forwarded email | Address lock at accept (signed-in verified email must match); single use; 7-day expiry; founder can revoke |
| Token in logs, analytics or referrers | Never logged; `no-referrer`; excluded from analytics and Sentry breadcrumbs (test) |
| Replay of accept | Idempotency-Key; token consumed in the same transaction; deal status guard |
| Founder spams a stranger | Per-founder and per-address daily caps; resend cap and cooldown; suppression honoured across founders |
| Founder invites many creators to hold slots | Slots are finite; pass limits (ADR-035); each invite is audited |
| Cross-tenant read of an invite | Founder routes call `can()`; tokens never returned by list endpoints; cross-tenant test required |
| CSRF on accept and revoke | ADR-026 checks on every mutation |
| Account takeover by a pre-registered address | Address lock uses the verified email from Auth.js, not a client value |

### 4.2 Suppression

"I don't know this person" and "Stop emails" add the address hash to `invite_suppressions`. A later invite to a suppressed address fails with a neutral founder message ("This address can't receive invitations") that does not say why.

### 4.3 Limits (proposal values for founder to set)

| Constant | Proposal |
|---|---|
| `INVITE_MAX_SENDS` | 3 sends per invite (first send plus 2 resends) |
| `INVITE_RESEND_COOLDOWN_MINUTES` | 60 |
| `INVITES_PER_FOUNDER_PER_DAY` | 20 (mirrors the 20 applications per user per day in PRD §11.3) |
| `INVITES_PER_ADDRESS_PER_DAY` | 3 across all founders |

## 5. Rationale

Founder decision; no rationale beyond the words quoted above was supplied. Architect's reading: the invite is the shortest honest path for a founder who already knows a creator. Freezing terms at send and confirming before work starts keeps the same two safeguards (R22, R17) as the application path, so the settlement, receipt and dispute code stays single.

## 6. Consequences

- **Backend:** migration for `creator_id` and the two tables; the endpoints in 2.8; the `invited` transitions in `deal.ts`; an expiry tick step; the `filled` to `live` transition; `can()` additions.
- **Frontend:** the invite page, the accept form, the founder's invite panel (send, resend, revoke, status). The creator's surfaces are mobile first.
- **QA:** matrix for the new transitions; cross-tenant test; token never appears in logs; a DB test that two accepts of the same token yield one deal binding; the address-lock test.
- **PRD:** the lines listed in the v1.5 draft.
- **Dashboards:** `src/components/dashboard` already has an `invited` task for creators (`cd.task.invited.*`). Its copy needs the "no account yet" case.
- The founder's `invited` deals count toward pass limits (ADR-035) from creation.

## 7. Risks

| Risk | Note |
|---|---|
| Two emails for a new creator (invite, then sign-in link) feels slow | The trade for not creating a long-lived sign-in credential. OQ-65 asks whether to accept the credential |
| Founder invites with a typo | Creator never receives it; founder sees "sent" with no response; resend to a corrected address is a revoke plus a new invite |
| The address lock blocks a creator who prefers another email | Founder re-issues to that address |
| `invited` rows hold slots and block an offer | 7-day expiry and founder revoke |
| An expired invite and a cancelled deal share one state | OQ-66 ruling: reason `invite_expired` is in `audit_log` and the invite row says `expired` |

## 8. Rulings (founder, 6 December 2026)

| ID | Question | Ruling |
|---|---|---|
| OQ-65 | Is the invitee email required (and locked)? May the token sign the creator in? | Email required and locked. The token does not sign in. (Architect recommendation, accepted.) |
| OQ-66 | Which state does an unaccepted, expired invite take? | Not `expired_unconfirmed`. The invite row takes status `expired`. The `invited` deal takes the existing `cancelled` state with reason `invite_expired`, no reliability event, and the slot is released. **The Architect's reading of "expired, not expired_unconfirmed": no new deal state is added. Founder to confirm.** |
| OQ-67 | May pay vary per invited creator inside one offer? | No in V1. (Recommendation, accepted.) |
| OQ-68 | Values for the invite limits in 4.3 | Token: 256-bit random, hashed at rest, single use (kept at 256 bits; the shorter 128-bit value in the 5 December summary is not used). Lifetime: **7 days** (`INVITE_TTL_DAYS`, founder-given; the 14 days in the 5 December summary was a mistake and is withdrawn). At most **10 pending invites per offer**. Other limits (`INVITE_MAX_SENDS`, `INVITE_RESEND_COOLDOWN_MINUTES`) as proposed in 4.3. |
| OQ-69 | Should a rebook accept pass through `awaiting_confirmation`? | Yes, as recommended. |
| OQ-66 amendment (7 Dec 2026) | Confirmed, and simplified by the build | Backend creates the deal **at accept**, not at invite (migration 0009, `deal_invites` holds the frozen terms). So an unaccepted invite has no deal. An expired invite has status `expired` and nothing else changes; there is no `cancelled` deal with reason `invite_expired`. Sections 2.2 and 2.5 are amended to match: no deal row and no `deals.creator_id` change until accept. **No slot is held while an invite is pending.** The slot is taken atomically at accept, and the 10-pending cap bounds the competition. The accept page must say plainly when the offer has filled in the meantime |
| Email | Do invite emails use the existing outbox? | Yes. The Emails lane owns sending. The outbox payload carries the token **sealed** (AES-256-GCM, key derived from `INVITE_HASH_SECRET`), never raw; the sender opens it, sends, and blanks the payload; revoke and expiry blank it too (7 Dec ruling). |

Also dependent: OQ-38 (`filled` to `live` when a slot reopens).

## 9. Approval record

| Role | Decision | Date |
|---|---|---|
| Founder | Direction decided 5 Dec 2026. Design accepted with the section 8 rulings | 6 Dec 2026 |
| Principal Software Architect | Proposed | 5 Dec 2026 |
| QA / Security | Pending review | |
