# Discover and apply: screen spec (US-03, US-04, S-03, S-04, S-10)

| | |
|---|---|
| **Lane** | Designer |
| **Status** | Draft for review. Not approved. |
| **Covers** | Offer list (S-03), offer detail (S-04), apply flow (S-02 sign-in hop, quick profile, S-10 application, sent) and the terms handshake the creator sees after acceptance (F-47). PRD US-03, US-04, F-06, F-07, F-08, F-47. |
| **Authority** | FES-001 v1.1 governs visuals and UI copy. The PRD v1.3 governs behaviour, money, states and scope. This file edits neither. |
| **How to read** | Every spec line cites its FES section. Copy is cited by content ID or section, never repeated. Tags follow AGENTS.md §2: *requirement*, *proposal*, *open decision*, *unverified assumption*. An untagged line is a *requirement* from the cited source. A PRD citation appears only where FES is silent on behaviour. |
| **Out of scope** | Applicant review (S-09), deal workspace (S-12), handle verification internals (F-09), dark theme (light only at launch, FES §2.4). |

Numbered proposals `DA-P1` to `DA-P6` are in §6 for the founder. Conflicts are in §7.

---

## 1. Flow and rendering

| Step | Screen | Source |
|---|---|---|
| 1 | Browse the board, no account | FES §14.5 C-0, §17.7 |
| 2 | Read an offer, no account | FES §14.5 C-0, §17.7 |
| 3 | Tap Apply, then sign in (magic link) | FES §14.3, §14.5 |
| 4 | Quick profile (two fields) | FES §14.5 C-2. See conflict CF-2 and DA-P3 |
| 5 | Application (S-10) | FES §17.2 |
| 6 | Application sent | FES §14.5 C-4 |
| 7 | If accepted: confirm the terms | FES §17.2 |

| Rule | Source |
|---|---|
| `/offers` is ISR (60 s) with client-side filtering via `nuqs`; `/offers/[slug]` is ISR with tag revalidation | FES §5.2.1 |
| Filters live in the URL, so a filtered board can be shared and Back works | FES §4.2 |
| Anything personal on a shared page (signed-in, already applied) renders a stable placeholder on the server and fills in after mount | FES §5.2.3 rule 5 |
| Mutations (apply, confirm) need a connection and are never queued | FES §13.1 |
| Value comes before identity: ask for an email only at Apply | FES §14.1 principle 1 |

## 2. Offer list (S-03)

### 2.1 Anatomy

| Region | Spec | Source |
|---|---|---|
| Hero | Outcome-first headline and sub. The range line is computed only from live offers and is hidden when fewer than three are live | FES §17.12, `board.hero.*` |
| Alerts | One email field and an unchecked consent checkbox; double opt-in; one-click unsubscribe; no account | FES §17.12, `alerts.*` |
| Filters | Chips for format, pay range, objective and usage rights in a horizontally scrolling row, plus a "Filters" sheet | FES §17.7. Differs from the PRD; see CF-1 |
| Sort | Default "Newest" | FES §17.7 |
| `OfferCard` | Hierarchy: pay (largest, mono), then what (format and deliverables), then who (startup logo, name, trust marks), then slots left | FES §17.7, §9.3 |
| Card interaction | Border to `line-strong` and a 2 px lift on desktop only | FES §17.7 |
| Money | Via `Money`, two decimals, `num` class | FES DR-34, §9.3 |
| Trust marks | Only the permitted list; no score, no ranking | FES §19.3, §17.7 |
| Tab | "Browse" is tab 1 for creators | FES §12.1 |
| Container | Lists up to 1,080 px; cards stack on phone, two columns from `sm` | FES §8.2 |
| Pay preference (if approved) | Reorders the board; never filters anything out | FES §14.5 C-2 (gated on PRD F-49, OQ-18) |

### 2.2 States

| State | Trigger | What the user sees | Source |
|---|---|---|---|
| **Loading** | First paint or filter change | Skeleton cards matching the final card geometry; no bare spinner over 400 ms | FES §12.5, §11.3, §5.2.1 |
| **Populated** | One or more live offers | Cards, newest first. Full offers show as full and sort last | FES §17.7; PRD US-03 |
| **Empty, first run** | No live offers at all | A "be early" state with the alerts signup, never a blank page | PRD US-03; pattern FES §12.5, CR-04 |
| **Empty, filtered** | Filters match nothing | Headline, body and the actions "Clear filters" and "Set alert" | FES §17.8 (Creator · Browse) |
| Empty, search | A search matches nothing | `No results for "{q}"` pattern with "Clear search" | FES §17.8 (Search) |
| **Error** | Fetch fails | `InlineNotice` with what happened, what to do, "Try again"; filters stay set | FES §12.5, CR-03 |
| Error, page | Unhandled failure | `error.tsx` with retry, home link, error ID | FES §12.5, ER-16 |
| **Offline** | No connection | Slim banner; cached board readable; offline list copy when nothing is cached | FES §12.5, §13.1, §17.8 (Offline list) |
| Hero range hidden | Fewer than three live offers | No range line | FES §17.12 |
| Alerts, idle | Form shown | Email field, unchecked consent | FES §17.12 |
| Alerts, invalid | Bad email or consent unticked | Inline error on that field; the button stays active | FES DR-41, DR-46 |
| Alerts, submitting | Request in flight | Button label becomes a verb in progress | FES DR-46 |
| Alerts, check your email | Request accepted | Confirmation prompt; subscription starts only after the email link is clicked | FES §17.12; PRD US-03 |
| Alerts, already subscribed | Same email again | The same success state; the page never reveals it | PRD US-03 (no enumeration) |
| Alerts, done | Link clicked | `alerts.done` | FES §17.12 |
| More results | More than one page | Not specified. See DA-P6 | *Proposal* |

### 2.3 Filter behaviour

| Item | Spec | Source |
|---|---|---|
| Filter sheet | A sheet, not a full-page route | FES §12.2 |
| Active filters | Visible as chips; each can be removed; state is in the URL | FES §17.7, §4.2 |
| Targets | 44 by 44 px on touch, including chips | FES §8.3 |
| Focus | Sheet traps and restores focus; Escape closes | FES §11.8 |

## 3. Offer detail (S-04)

### 3.1 Anatomy

| Region | Spec | Source |
|---|---|---|
| Startup block | Logo, name and trust marks (permitted list only) | FES §17.7, §19.3 |
| The deal | Card titled `of.deal`: pay, deliverables, usage rights, timing, all in plain language and generated from the terms object | FES §17.7, §17.2 |
| Pay first | Base pay is shown first; each bonus after it in order; the least and most a creator can earn must be readable from this page | FES §1.1 P9 |
| How you get paid | Three lines, `of.paid.how.*`; says the startup pays directly and Brasspin does not hold the money | FES §17.7 |
| Founder record | Counts and reply time; zero history shows `record.new`, never "0 deals" or a score | FES §17.7, §17.11, `of.record.*` |
| Slots | `of.slots` | FES §17.7 |
| Apply | Sticky primary "Apply" bar on mobile; the one ink button in the viewport | FES §17.7, DR-23 |
| Share | A share button that opens a sheet | FES §17.7 |
| Social preview | Rich OG image generated on the server | FES §17.7, §5.2.1 |
| Visible without scrolling on a phone | Pay, deadline, rights and "How you get paid" | PRD §9.5 moment 2 |
| Earnings ladder and simulator | Required by the PRD; FES §17.7 is silent. See DA-P4 | *Proposal* |
| Container | Forms 640 px; offer page uses the list container | FES §8.2 |

### 3.2 Page states by offer status

| Offer status | Public view | Source |
|---|---|---|
| `live` | Full page, Apply enabled | FES §17.7 |
| `filled` | Full page; slots read full, `of.closed`; Apply replaced by the full message | FES §17.7, `of.closed`; PRD US-03 |
| `expired` | Page loads with `of.expired`, similar live offers, and is not indexed | FES `of.expired`; PRD US-03 |
| `paused`, `closed` by founder | Not specified. See DA-P1 | *Proposal*, OQ-08 |
| `draft`, `pending_payment` | Not public. A visitor sees the page-not-found state with a useful next step | FES ER-16; PRD §10.5.1 |
| Unknown slug | `not-found.tsx` with a useful next step | FES ER-16 |

### 3.3 Apply control, by viewer

| Viewer | Control | Source |
|---|---|---|
| Signed out | "Apply". It leads to sign-in, then back to this offer | FES §14.3 (`returnTo`, `auth.title.apply` keeps the offer name and pay visible); PRD US-04 |
| Signed in, not applied | "Apply" opens the application sheet | FES §17.2 |
| Already applied | The existing application is shown; no second one can be created | PRD US-04 |
| Accepted, awaiting confirmation | "Confirm terms" path | FES §17.2 |
| Declined, withdrawn, closed unanswered | Status shown with kind copy | FES §17.2 (declined); other copy in DA-P6 |
| The offer's own founder | Not specified. See DA-P6 | *Proposal* |
| Follower minimum required and not met | The button explains why | PRD US-04 edge |
| Offer full or ended | Apply replaced by `of.closed` or `of.expired` | FES §17.7 |

### 3.4 Detail states

| State | What the user sees | Source |
|---|---|---|
| **Loading** | Skeleton matching the final layout, region by region | FES §5.2.2, §11.3, ER-17 |
| **Error** | Recoverable `InlineNotice` or `error.tsx`; never blank | FES §12.5, ER-16 |
| **Offline** | Offline banner; the page reads if cached; Apply explains it needs a connection | FES §13.1, `offline.action.blocked` |
| Stale page, offer just closed | The server rejects the apply; the sheet keeps the creator's text and says the offer just closed, with similar offers | PRD US-04 edge, `409 state_conflict` (PRD §10.6.1) |
| Share | Sheet with copy link | FES §17.7, §12.2 |

## 4. Apply flow

### 4.1 Sign-in hop (S-02)

Defined once in FES §14.3, not repeated here. Used states: idle, submitting, sent, and the errors invalid, expired, used, rate limited and network. The offer name and pay stay visible above the form as a small summary (`auth.title.apply`). `returnTo` carries the creator back to this offer through a signed, allow-listed value (FES §14.3).

### 4.2 Quick profile

| Item | Spec | Source |
|---|---|---|
| Fields | Main platform and handle; content formats, 1 to 3. No follower counts | FES §14.5 C-2 |
| Optional | Pay preference, hidden until PRD F-49 is approved | FES §14.5 C-2, OQ-18 |
| Errors | Handle looks wrong; pick between 1 and 3 formats | FES §14.5 C-2 |
| Copy | "Quick setup", "Continue" | FES §14.5 C-2, CR-02 |
| Conflict | The PRD asks only for an email, then the application | CF-2, DA-P3 |

### 4.3 Application (S-10)

Mobile: a sheet from the offer page. Desktop: a right sheet. Four fields on one screen (FES §17.2).

| Field | Rule | Error | Source |
|---|---|---|---|
| Your angle | At least 20 characters | FES §17.2 | FES §17.2. PRD `pitch` is "why I'm a fit", at most 500; whether this field maps to it is not stated (CF-3) |
| Product use | Choose one: used it, tried the demo, not yet | "Choose one." (FES §17.2) | FES §17.2. PRD values are `yes`, `tried`, `no`; the mapping is not stated (CF-3) |
| Link | One link to relevant work | FES §17.2 | FES §17.2. PRD allows several |
| Handle | Optional verification | None | FES §17.2 |
| Terms summary | Read-only card above the fields, one plain paragraph from the terms object | None | FES §17.2 |
| Acknowledgement | One required tick: the terms are read and acceptable | Inline error; focus moves to the box | FES §17.2, DR-42 |
| Brand deals | Optional bucket, 0 to 2, 3 to 5, 6+; creator-reported; never a score | None | FES §17.2 |

Behaviour: validate on blur then live; never wipe input on error; focus moves to the first invalid field; the submit button is never disabled for an invalid form (FES DR-42, DR-46). Title and sub come from FES §17.2; the button is "Send application" (CR-02).

### 4.4 Application states

| State | Trigger | What the user sees | Source |
|---|---|---|---|
| Idle | Sheet open | Terms card, four fields, tick | FES §17.2 |
| Draft kept | Sheet closed by accident | Typed values survive an error or a reload on this device | FES §5.2.3 rule 6, DR-42 |
| Validation | Blur or submit | Field errors as in §4.3; focus on the first | FES DR-41, DR-42 |
| **Submitting** | Send tapped | Label becomes a verb in progress, spinner left, width fixed | FES DR-46, §11.3 |
| **Sent** | Accepted by the server | `cr.sent.*`; the toast "Application sent" is allowed | FES §14.5 C-4, §11.4 |
| After sent | Next steps | Verify handle, set up link page, browse more; install sheet after the first application | FES §14.5 C-4, §13.4 |
| Error, network or server | Request fails | `InlineNotice` with retry; text preserved | FES §12.5, CR-03 |
| Error, offer closed or full while writing | `409` | Text kept; message says the offer just closed; similar offers | PRD US-04 edge |
| Duplicate | Applied before | Shows the existing application; nothing new is created | PRD US-04 |
| Rate limited | `429` | Inline notice with a wait message | PRD §10.6.1; FES §14.3 |
| Offline | No connection | The sheet stays editable; Send explains it needs a connection | FES §13.1, §14.7 |
| Session expired | `401` | Inline sign-in link; values kept; return to this sheet | FES §14.3 (`returnTo`), §10.3 |
| Celebration | Sending the application | None. The permitted celebration for creators is acceptance, not sending | FES §11.6 |
| Disclosure | The creator acknowledges the disclosure expectation | FES §19.2 |

### 4.5 After the application

| Status | The creator sees | Source |
|---|---|---|
| `submitted` | The sent state; the line that unreviewed applications close after `{days}` days (C-05) and that the creator will be told | FES §14.5 C-4 (`cr.sent.body`) |
| `accepted`, awaiting confirmation | "You're in" and the frozen terms card with **Confirm terms**; the note that terms lock once both confirm | FES §17.2 |
| Confirmed by both | Calm confirmation; celebration for the creator's first; **Open workspace** | FES §17.2, §11.6 |
| Not confirmed in window | The timed-out message and a way to ask the startup to reopen | FES §17.2 |
| `declined` | The kind standard message and three matching offers | FES §17.2; PRD US-05 (standard email, no free text) |
| `withdrawn` | Not specified | DA-P6 |
| `auto_closed` | The creator is told the founder did not respond | PRD US-05. Copy not in FES; DA-P6 |

The confirm window is 72 hours (C-53). Show the deadline in absolute time with the time zone (FES CR-11). The timer, its reminders and the exit from `awaiting_confirmation` have no tick step in the PRD (OQ-37).

## 5. Responsive and accessibility notes

| Item | Spec | Source |
|---|---|---|
| Layouts | Designed at 390 px; works at 320 px; checked at 320, 390, 768, 1024, 1440 | FES §8.2, §21.1 |
| Targets | At least 44 by 44 px on touch | FES §8.3 |
| Sheets | Bottom sheet on `<lg`, side sheet on `lg+`; trap and restore focus; drag to dismiss | FES §9.3 (`ResponsiveSheet`), §11.8 |
| Keyboard | Inputs at least 16 px on mobile; the keyboard never covers the focused field | FES §7.2, §15.8 |
| Status | Never colour alone; icon plus label on slots, evidence and status | FES DR-24 |
| Links | Always underlined | FES DR-29 |
| Motion | 120, 200 or 320 ms; reduced motion collapses to a fade | FES §11.1 to §11.3 |
| Empty states | Typographic, one quiet icon, no illustration | FES §8.6 #8, DR-07 |

Per-component checks are task 3 (`accessibility-checklist.md`).

---

## 6. Proposals for the founder

Each is a *proposal*. None is approved.

### DA-P1. Public view of paused and closed offers

**Problem.** The PRD defines `paused` (founder, operator, or a refund) and `closed` (founder). Its public rules cover `live`, full and expired only. FES has copy for full and ended only (`of.closed`, `of.expired`). OQ-08 notes the same question for caching.

| Option | What changes | Against |
|---|---|---|
| **A. Page loads, no Apply, off the board, not indexed** | `closed` uses the ended copy. `paused` gets its own short copy saying the offer is not taking applications right now. Similar live offers shown | One new string, for the Content lane |
| B. Both use the ended copy | No new copy | "Ended" is wrong for a pause that may resume |
| C. Both return not found | Simplest | Creators who applied, and forwarded links, hit a dead end |

**Recommendation: A.** The page revalidates on status change using the existing tag revalidation (FES §5.2.1); the cache rule for private states is OQ-08.

### DA-P2. Application field set

**Problem.** FES §17.2 has four fields. PRD US-04 and `applications` need more: `platform` is NOT NULL; the angle pick is a PRD requirement but `applications` has no column for it (the angle lives on `deals.angle_index`, set at accept); product use has different value names; links are one in FES and several in the PRD.

| Option | What changes | Against |
|---|---|---|
| **A. Four fields, plus two conditional rows** | Keep FES's four. Add a platform select only when the offer allows more than one platform (otherwise the creator's main platform is used). Add angle chips only when the offer has angle cards. "More about you (optional)" holds the brand-deals bucket and the one-sentence comprehension note | The angle pick needs a place to be stored: a column or a rule, which is a data-model decision |
| B. Whole PRD field set on one screen | Every PRD field, visible | Breaks the four-field screen and the two-minute budget (FES §14.1) |
| C. Four fields only | Drop angle and platform | Contradicts PRD US-04; platform would be assumed |

**Recommendation: A.** It keeps the form short for the common case and meets the PRD for offers that need the extras. *Open decision* for the founder: where the angle pick is stored, and the mapping `used it`, `tried the demo`, `not yet` to `yes`, `tried`, `no`.

### DA-P3. Order of sign-in, profile and application

**Problem.** PRD US-04: ask only for an email, then land on the application; the profile is created when the application is submitted. FES §14.5: sign-in, Quick profile (platform, handle, formats), then the application. The PRD governs behaviour. OQ-17 also records that the creator row needs a slug, a display name and an 18+ attestation that no FES screen collects.

| Option | What changes | Against |
|---|---|---|
| A. Keep FES's order | A separate Quick profile screen before the application | Disagrees with PRD US-04; one more screen inside a two-minute budget |
| **B. Follow the PRD** | After sign-in go straight to the application. Platform and handle are asked inside it (the application needs them anyway). Display name and slug are suggested and editable. The 18+ attestation is one tick on that screen. Quick profile stays only on the path with no target offer (Welcome, Quick profile, Browse) | Changes FES §14.5's apply path |

**Recommendation: B.** It is the PRD's behaviour, saves a screen, and collects what the creator row needs. The form fields behind it wait on OQ-16 and OQ-17.

### DA-P4. Earnings ladder and simulator for creators

**Problem.** PRD US-04, S-25 and §7.5.3 require an earnings ladder and a simulator on the offer page, labelled "Illustration, not a forecast". FES §17.7 does not mention them. FES §9.3 describes `PayoutSimulator` as builder-side and `LadderTable` as the tiers table.

| Option | What changes | Against |
|---|---|---|
| **A. Reuse** | Show `LadderTable` and a creator variant of `PayoutSimulator` on the offer page, only for offers with a ladder | A variant needs a registry note under ER-19; OQ-21 (client import versus endpoint) applies |
| B. New component | A separate earnings simulator | ER-19: a new component needs a story, a registry entry and a reason the existing one fails |
| C. Ladder only | Show tiers; no simulator | Contradicts PRD US-04 |

**Recommendation: A.** Flat-only offers show neither. The simulator must call the same settlement function as the statement (AGENTS.md §4.3), and the label sits beside the result (FES §9.3.1).

### DA-P5. Pay line on the card for bonus and no-base offers

**Problem.** FES §17.7 makes pay the largest line on `OfferCard` but gives no rule for offers with bonuses or with no base.

**Proposal.** Show the base pay as the large figure with a plain "Base pay" label. For an offer with a ladder, add a quiet second line with the most a creator can earn, taken from the terms, with the label "plus bonuses, up to". For an offer with no base, show the label "No base pay" in place of a figure. All figures use `Money`. Never say "guaranteed" (DR-17). *Open decision*: the exact strings (Content lane), and OQ-26 on whether a no-base offer exists at all.

### DA-P6. States FES does not define

| State | Proposed behaviour | Basis |
|---|---|---|
| More results than one page | A "Show more" button at the end of the list; focus moves to the first new card; the PRD uses cursors | PRD §10.6.1; FES §4.2 (infinite lists) |
| Offer owner views their own offer | Show "Edit offer" instead of Apply | Not in the PRD or FES. *Open decision* |
| `withdrawn` application | The status line without a call to action | PRD §10.5.2 |
| `auto_closed` application | A short, kind notice that the startup did not reply, and similar offers | PRD US-05 |
| Required follower minimum not met | The Apply button is replaced by the reason | PRD US-04 edge |
| Commission-only offer | An extra required tick on the application repeating that there is no base pay. PRD wording says "guaranteed", which FES bans (CF-4); Content lane to word it | PRD US-04 edge; FES DR-17 |

New strings for DA-P1, DA-P3, DA-P5 and DA-P6 are for the Content lane. This file adds none.

---

## 7. Conflicts and gaps for the founder

Nothing here is resolved. Per AGENTS.md §2 the PRD governs behaviour, money, states and scope, and FES-001 governs visuals and UI copy.

| ID | Topic | PRD | FES | Effect | Existing OQ |
|---|---|---|---|---|---|
| CF-1 | Board filters | US-03 and F-06: niche, format, region, language, beginner-friendly, pay type, has performance bonus; the API adds platform (§10.6.2) | §17.7: format, pay range, objective, usage rights | The two sets barely overlap, and the API cannot serve pay range, objective or usage rights | None |
| CF-2 | Apply sequence | US-04: email, then the application; profile created at submit | §14.5: sign-in, Quick profile, application | One extra screen, and different timing for creating the creator row | OQ-17 |
| CF-3 | Application fields | US-04: pitch up to 500, angle pick, `yes`/`no`/`tried`, one or more links, platform, optional extras | §17.2: four fields, `Used it`/`Tried the demo`/`Not yet`, one link, no platform field | A form built to FES cannot create a valid `applications` row; no column stores the angle pick | OQ-16, OQ-17 |
| CF-4 | "Guaranteed" wording | US-01 ("guaranteed base"), F-04 ("No guaranteed base pay"), US-04 ("No guaranteed pay") | DR-17, §19.4 ban "guaranteed base" and "guaranteed pay". AGENTS.md §5 bans it too | Content would break the CI banned-word check | None |
| CF-5 | Creator earnings simulator | US-04, S-25, §7.5.3 | §17.7 silent; §9.3 `PayoutSimulator` is builder-side | Required PRD behaviour with no FES spec | OQ-21 |
| CF-6 | Public view of paused and closed offers | US-02 says a refund pauses the offer; US-03 covers live, full and expired only | Copy for full and ended only | No defined page | OQ-08 |
| CF-7 | 18+ attestation | US-04 edge: a checkbox at the first application | No control | Missing control | OQ-17 |

**PRD items with no FES screen spec, left out on purpose:** the optional application fields "Formats I produce" and "Top audience countries"; the handle verification steps (code in a bio or channel description, F-09); the alerts weekly digest layout (F-07); the "similar offers" block on ended pages (the spec reuses `OfferCard`, no new layout).

## 8. Needs another lane

| Lane | Request |
|---|---|
| Architect or founder | `docs/LANES.md` on `main` still has no designer row; `.opencode/agents/designer.md` is not in the repository |
| Architect | Log CF-1, CF-3 and CF-6 as open questions if the founder agrees. Decide where the angle pick is stored (DA-P2) |
| Backend | Filter parameters in the API (CF-1) once decided |
| Content | Strings for DA-P1, DA-P3, DA-P5, DA-P6, with no banned words |
| Frontend | A registry note if DA-P4 option A is chosen |

## 9. Checks that map to these states

For Frontend, and for QA's e2e work.

1. A signed-out visitor sees the board and an offer with no sign-in wall (FES §14.5 C-0).
2. Filters are in the URL; Back restores them; a shared URL reproduces the view (FES §4.2).
3. Zero live offers shows the "be early" state with alerts, not a blank page (PRD US-03).
4. The hero range line is absent with fewer than three live offers (FES §17.12).
5. The alerts form never reveals an existing subscription (PRD US-03).
6. Pay is the largest figure on each card, and every money value has two decimals (FES §17.7, DR-34).
7. Apply from a signed-out page returns to the same offer after sign-in (FES §14.3).
8. An apply to an offer that just closed keeps the creator's text (PRD US-04).
9. A second application to the same offer shows the first one (PRD US-04).
10. `axe` is clean on the board, the offer page and the application sheet at 390 and 1280 px (FES §21.3).
