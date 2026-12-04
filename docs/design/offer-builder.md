# Offer builder: screen spec (US-01, S-05, S-06)

| | |
|---|---|
| **Lane** | Designer |
| **Status** | Draft for review. Not approved. |
| **Covers** | PRD US-01, F-03, S-05 (builder), S-06 (preview and publish), and the published state (FES §14.4 F-6). |
| **Authority** | FES-001 v1.1 governs visuals and UI copy. The PRD v1.3 governs behaviour, money, states and scope. This file edits neither. |
| **How to read** | Every spec line cites its FES section. Copy is cited by content ID or section, never repeated, so FES stays the single source. Tags follow AGENTS.md §2: *requirement*, *proposal*, *open decision*, *unverified assumption*. A line with no tag is a *requirement* taken from the cited source. |
| **Out of scope** | Ladder editor internals (S-24). Paywall card and checkout return (FES §16.3 to §16.5), except where builder state depends on them. Dark theme (light only at launch, FES §2.4 and §4.2). |

Numbered proposals (`OB-P1` to `OB-P5`) are in §6. They are for the founder to decide. Nothing in §1 to §5 depends on a proposal unless it says so.

---

## 1. Where the screen sits

| Step | Screen | Source |
|---|---|---|
| 1 | Welcome (F-1), startup (F-2), goal (F-2b) | FES §14.4 |
| 2 | **Builder (S-05)**: this spec | FES §15 |
| 3 | **Preview and publish (S-06)**: this spec | FES §15.5, §16.2 |
| 4 | Checkout return (S-07) when the listing is paid | FES §16.5 |
| 5 | **Published**: this spec | FES §14.4 F-6 |

- The first offer shows a three-stage rail: Build, Preview, Publish. FES §14.4 (F-3 to F-5).
- Later offers start from the inline primary at the top of the founder Offers list; there is no floating action button. FES §12.2.
- A draft re-opens from the 48 h reminder email at the exact section, or from the dashboard card "Finish your offer". FES §14.6, C-23.

## 2. Anatomy

| Region | Spec | Source |
|---|---|---|
| Route | One route, one form, one draft, shown as a vertical stack of section cards | FES §15.2 |
| Width | Form column at most 640 px | FES §8.2 |
| Width, desktop | The two-pane width (form plus preview) is not stated. Use the 1,080 px container. *Unverified assumption.* | FES §8.2 |
| Header | Page title, saved status, progress rail | FES §15.2, §15.6 |
| Templates row | "Start from a template" chips and an obvious "Start blank" | FES §15.2 |
| Section card | Title, status (empty, in progress, done with one-line summary), expands when active | FES §15.2 |
| Mobile | One section open at a time; completing one closes it into its summary and opens the next in 320 ms | FES §15.2, §11.2 |
| Desktop | All sections visible; live preview pane on the right | FES §15.2, §15.4 |
| Progress rail | Segments fill as required fields become valid; label "N of 8 ready" | FES §15.2 |
| Sticky summary bar | Total pay, slots, cost line, and the one ink primary, Preview. Bottom on mobile, right column on desktop | FES §15.2, DR-23 |
| Preview | Real `OfferPage` in preview mode, 150 ms debounce, tabs Offer page and Board card; on mobile a full-height sheet | FES §15.4 |
| Advanced | One disclosure row, "More options (optional)", with four collapsible groups | FES §15.3 Advanced |
| Keyboard | Sticky bar hides while the keyboard is open; focused field is never covered | FES §15.8 |
| Components | `StepShell`, `Field` family, `CurrencyInput`, `PayoutSimulator`, `InlineNotice`, `ResponsiveSheet`, `Money`, `EvidenceLabel`. All are in the registry; none is new | FES §9.3 |

## 3. Field map

| # | Section | Fields | Required | FES | PRD column | Open item |
|---|---|---|---|---|---|---|
| 1 | Your product | Product link, Pitch | Yes | §15.3 S1 | `offers.product_url`; pitch has no `offers` column (`startups.pitch`, nullable) | OQ-10, OQ-11, OQ-19. **Title has no field: OB-P1** |
| 2 | The goal | Objective cards; measurement method row | Yes | §15.3 S2, §17.10 | `objective`; `commercial_source` | None |
| 3 | Content you want | Who publishes (`deliverable_type`); deliverable rows (format, quantity, due date) | Yes | §15.3 S3 | `deliverable_type`; `terms.deliverablesTotal`; deliverable schedule | OQ-14. **Platforms have no field: OB-P3** |
| 4 | Pay | Mode toggle; flat field; ladder editor; slots stepper; plain-language sentence; simulator | Yes | §15.3 S4, §15.7 | `terms`; `slots_total` | OQ-12, OQ-21, OQ-26 |
| 5 | Usage rights | Radio: none, repost, ads | Yes | §15.3 S5 | `usage_rights` | OQ-13 |
| 6 | Audience and problem | One textarea | Yes | §15.3 S6 | `audience_problem` | OQ-10 |
| 7 | Must show and must avoid | Two fields | Yes | §15.3 S7 | `must_show`, `no_go` | None |
| 8 | Review and go | Disclosure line, locked on | Yes | §15.3 S8 | `disclosure_required` | **Authority acknowledgement has no control: OB-P4** |
| + | More options | Four groups | No | §15.3 Advanced | Various | None |

## 4. States

### 4.1 Screen states (S-05)

| State | Trigger | What the user sees | Source |
|---|---|---|---|
| **Empty** (untouched draft) | New draft, no field edited | Templates row visible. Every card reads "empty". Rail reads 0 of 8. Preview stays active. No error on an untouched field. If the founder picked a goal in F-2b, the objective is pre-selected | FES §15.2, DR-42, DR-46, §14.4 F-2b |
| Empty, scope note | Founder has no offers yet | The Offers list shows the first-run empty state, not the builder | FES §17.8 |
| **Loading, route** | Navigating in | `loading.tsx` skeleton shaped like the section stack; static `sunken` blocks, one slow shimmer, no shimmer under reduced motion | FES ER-16, §11.3 |
| Loading, draft | Draft values fetching | Draft is loaded on the server so the form never renders empty and then fills | FES ER-13, §5.2.1 |
| Loading, preview | Preview not ready | Skeleton matching the final layout; no bare spinner over 400 ms | FES §12.5, §11.3 |
| Submitting | Preview tapped, server validating | Button stays active, label becomes a verb in progress, spinner at left, width does not change | FES DR-46, §11.3 |
| **Saved** | See §4.3 | Header status | FES §15.6 |
| **Error, save** | Autosave fails | Inline header status, never a toast. Typed values stay, locally and on screen | FES §15.6, §10.3, DR-42 |
| **Error, action** | Validate or publish fails on the server | `InlineNotice`: what happened, what to do, "Try again". Input kept. Not a toast | FES §12.5, CR-03, §11.4 |
| **Error, page** | Unhandled failure | `error.tsx`: headline, retry, link home, error ID | FES §12.5, ER-16 |
| Stale device | Same draft edited on another device | Banner on the stale device. No silent overwrite | FES §15.6 |
| Template applied | A template chip chosen | Banner saying a template was applied and anything can be changed | FES §15.2 |
| Returning | Reopened mid-flow | Resumes at the same section with values intact; a caption says where they left off | FES §15.6, §14.7 |
| **Offline** | `navigator.onLine` false | Slim offline banner. Fields stay editable and save locally. Preview and Publish explain "needs a connection" on tap | FES §12.5, §14.7, §13.1, offline.action.blocked |
| Disabled, by rule | `ugc_production` chosen | Every performance ladder is disabled, with the PRD's explanation | FES §15.3 S3 |
| Hidden, by rule | Flat fee only | `PayoutSimulator` is hidden | FES §15.3 S4 |
| Locked | Always | Disclosure line is checked and cannot be turned off, with a lock icon and a "Why?" link | FES §15.3 S8 |
| Preview is never disabled | Required fields invalid | Preview stays active; tapping it scrolls to and focuses the first incomplete field and shows its error | FES DR-46, §15.2 |
| Permission denied, not found, session expired, rate limited | See OB-P5 | FES does not define these | *Proposal* |

### 4.2 Section card states

| Status | Rule | Source |
|---|---|---|
| Empty | No required field in the card has a value | FES §15.2 |
| In progress | At least one value, not all required fields valid | FES §15.2 |
| Done | All required fields valid; summary row shows a one-line summary (Section 1: product name and pitch, truncated) | FES §15.2, §15.3 S1 |
| Derivation | The status is computed from field validity, not stored | FES §5.2.3 rule 1 |

### 4.3 Saved and draft states

| Status text | Meaning | Source |
|---|---|---|
| "Saving…" | A save is in flight | FES §15.6 |
| "Saved just now" with a check | Last save succeeded | FES §15.6, §10.3 |
| "Couldn't save. Retrying." | Last save failed; retrying | FES §15.6 |

| Rule | Source |
|---|---|
| Local copy on every change, debounced 500 ms, keyed by user and draft, form values only, cleared on sign-out | FES §10.3, §15.6 |
| Server copy on every section completion | FES §15.6 |
| Server copy also on blur and every 5 s of idle | FES §15.2. This differs from §15.6; see CF-6 |
| "Save as draft" is available on S-06 as a tertiary action | FES §15.5 |
| Draft reminder email once, at 48 h | FES §14.6, C-23. The PRD says 24 h; see CF-4 |
| An unpublished draft never expires | FES §15.6 |
| "Saved" says nothing about validity. Rail and section status carry validity | *Proposal*, see OB-P2 |

### 4.4 Validation

Behaviour for every field: validate on blur, then live; never an untouched field; never wipe input; focus moves to the first invalid field on submit (FES DR-42, §10.1). The error replaces the helper, carries an icon, is announced politely and is linked to the field (FES DR-41). Errors are never toasts (FES DR-11, §11.5). Server errors map to the same fields (FES §10.1).

| Field | Rule | Error source | Rule source |
|---|---|---|---|
| Product link | https URL | `ob.err.url` | FES §15.3 S1, §15.7 |
| Product link, reachable | Blocks publish at S-06 | FES §15.5 | FES §15.5. The PRD only warns; see CF-3 |
| Pitch | 10 to 140 characters | FES §15.3 S1 | FES §15.3 S1. PRD allows at most 120; see OQ-10 |
| Objective | Choose one | FES §15.3 S2 | FES §15.3 S2 |
| Measurement method | A commercial ladder needs a verified source; flat fee is never blocked | `InlineNotice` warning, FES §15.3 S2, `meas.*` in §17.10 | FES §15.3 S2, §17.10 |
| Who publishes | Choose one | `ob.err.required` | FES §15.3 S3 |
| Deliverables | At least one, each with a due date; UI soft cap 5, hard cap C-18 | FES §15.3 S3 | FES §15.3 S3 |
| Due date | At least 3 days out (C-35) | `ob.err.dates.past` | FES §15.7 |
| Flat pay | At least C-16 | `ob.err.pay.min` | FES §15.7 |
| Total per creator | Under C-17 | `ob.err.pay.cap` | FES §15.7 |
| Slots | 1 to C-14 | `ob.err.slots` | FES §15.7 |
| Usage rights | Choose one | FES §15.3 S5 | FES §15.3 S5 |
| Audience and problem | 20 to 400 characters | FES §15.3 S6 | FES §15.3 S6. PRD allows 600; see OQ-10 |
| Must show | At least one thing | FES §15.3 S7 | FES §15.3 S7 |
| Must avoid | At least one; a one-tap chip inserts the "nothing in particular" string | FES §15.3 S7 | FES §15.3 S7 |
| Any pay term | A term the plain-language sentence cannot express is invalid | FES §15.3 S4 | FES §15.3 S4 |
| Any required field | Generic fallback | `ob.err.required` | FES §15.7 |

Advisory messages never block: the fairness nudge is an info `InlineNotice` with no blue (FES §15.3 S4); the simulator is always labelled "Illustration, not a forecast" and sits beside "Most you could pay" (FES §15.3 S4, §9.3.1). Character counters appear only in the last 20% (FES DR-45).

### 4.5 Preview and publish (S-06)

| State | Spec | Source |
|---|---|---|
| Checks | Three quiet checks above the offer: terms are clear, disclosure on, product reachable | FES §15.5 |
| Check, terms unclear | Message with a button that returns to the fix | FES §15.5 |
| Check, disclosure | Always on, locked | FES §15.5 |
| Check, product unreachable | Blocking message | FES §15.5 (see CF-3) |
| Primary, founding slot | State A button and card | FES §16.2, §16.3, `pw.cta.free` |
| Primary, standard listing | State B button and card | FES §16.2, §16.3, `pw.cta.paid` |
| Primary, working | Label becomes `pw.cta.loading`, spinner, width fixed | FES DR-46, §16.4 |
| Primary states the consequence | The button names the outcome and any price | FES DR-47, CR-02 |
| Secondary, tertiary | "Back to edit", "Save as draft" | FES §15.5, `pw.edit`, `pw.draft` |
| Last founding slot taken | Card swaps to State B in place with a note; no data lost | FES §16.6 |
| Checkout opening, confirming, slow, timed out, cancelled, failed card | Defined once in FES; not repeated here | FES §16.5 |
| Draft changed after checkout started | Session is regenerated with a note | FES §16.6 |
| Authority acknowledgement | PRD requires it; FES has no control | *Proposal*, OB-P4 |

### 4.6 Published

| Item | Spec | Source |
|---|---|---|
| Screen | Full-screen calm confirmation with the first of the three permitted celebrations | FES §14.4 F-6, §11.6 |
| Copy | `fo.live.*` | FES §14.4 F-6 |
| Primary | "Copy offer link"; secondary "Go to my dashboard" | FES §14.4 F-6 (`fo.live.cta.*`), DR-23 |
| Offer Drop card | Generated from the offer's own words; no number the offer does not contain; actions Copy link, Download image, Post to X, Post to LinkedIn | FES §14.4 F-6 |
| `fo.live.expect` | Shown only once measured data exists; until then the "We'll email you when someone applies" line | FES §14.4 F-6 |
| Dashboard | "Next thing that needs you" reads "Share your offer" until the first applicant | FES §14.4 F-6, §12.4 |
| Install sheet | Offered after the first publish | FES §13.4 |
| Paid route | Reached from "You're live" on checkout return | FES §16.5 |
| Editing after publish | FES says changes are allowed until a creator is accepted (`pw.faq.a3`); the PRD says "limited edits when live". No screen spec | *Proposal*, OB-P5 |

### 4.7 Analytics per state

Events fire from the states above and carry enums, IDs and numbers only. `builder_started`, `builder_section_completed`, `builder_field_error`, `pay_mode_selected`, `preview_opened`, `builder_abandoned`, `publish_clicked` (FES §15.9). `paywall_viewed`, `checkout_opened`, `checkout_returned`, `offer_published` (FES §16.8). Payload rule (FES §23).

## 5. Responsive and accessibility notes for this screen

| Item | Spec | Source |
|---|---|---|
| Layouts | Designed at 390 px; works at 320 px; checked at 320, 390, 768, 1024 and 1440 | FES §8.2, §21.1 |
| Targets | At least 44 by 44 px on touch | FES §8.3, DR-43 |
| Sections | Real `<section>` with a heading and `aria-expanded`; Enter or Space toggles | FES §15.8 |
| Money input | Numeric keypad, `$` adornment, formats on blur, emits integer cents | FES DR-44, §9.3 (`CurrencyInput`) |
| Dates | Native picker in a sheet on mobile, popover calendar on desktop | FES §15.3 S3, §15.8 |
| Focus | Visible ring on every control; sheets trap and restore focus | FES §11.8 |
| Motion | 120, 200 or 320 ms; no bounce; reduced motion collapses to a fade | FES §11.1 to §11.3 |
| Status | Never colour alone; icon plus label | FES DR-24 |

The per-component checks for Frontend and QA are task 3 (`accessibility-checklist.md`).

---

## 6. Proposals for the founder

Each is a *proposal*. None is approved. Each option says what it costs.

### OB-P1. Offer title (OQ-11)

**Problem.** `offers.title` is NOT NULL (5 to 100 characters) and the create call sends it (PRD §10.4.2, §10.6.3). FES §15.3 never asks for it. FES uses an offer title on the Offer Drop card (§14.4 F-6), and OQ-11 records that the offer page shows it. The PRD example slug is built from the title (§10.6.3).

| Option | What changes | For | Against |
|---|---|---|---|
| **A. Ask for it** | One required field at the top of Section 1, with an example placeholder, a template prefill, and a counter in the last 20% | Founder writes it, so no machine-made claim. Gives the offer page and share card a real job line | One more field. The rail counts 9 required fields, or Section 1's segment must wait for both |
| **B. Build it from the form** | A fixed template (quantity, format, product name) assembles the title; the founder may edit it on S-06 only. No LLM, per AGENTS.md §3 | No extra field | Titles read alike on the board. Depends on deliverable rows whose storage is unresolved (OQ-14). A partial draft has no title until Section 3 is done |
| **C. Reuse the pitch** | Pitch becomes the title, cut to 100 | No extra field | Pitch describes the product, not the job. Two offers from one startup share a title. FES pitch (up to 140) exceeds the title limit (100), so cutting changes the founder's words |

**Recommendation: A.** The title is the line on the share card and offer page, so it should be founder-written. The cost is one short field with an example and a template prefill. Measure it with `builder_section_completed{section,ms}` (FES §15.9) at the soft launch.

**Decisions needed:** the length rule (OQ-10: PRD 5 to 100, FES example 8 to 80); and whether the rail counts fields or sections. FES §15.2 says segments are per field, yet its list of required fields is not eight; see CF-1. The Section 1 summary row would then show the title.

**Related, not resolved here.** Where the pitch is stored (`startups.pitch`, nullable) is the second half of OQ-11. The UI does not change under any outcome, except that a pitch kept on the startup would be shared by that startup's offers.

### OB-P2. Partial drafts and revisions (OQ-15)

**Problem.** `offers` has about eleven NOT NULL columns with no defaults and no revision column (PRD §10.4.2). FES requires saving a half-finished draft, stale-device detection, and checkout bound to the draft revision (FES §15.6, §16.6). A half-complete builder cannot be stored as an `offers` row.

**What the experience needs, whichever option is chosen**

| # | Need | Source |
|---|---|---|
| R1 | Resume at the same section, on any device | FES §15.6, §14.6 |
| R2 | A save never rejects or drops typed values, valid or not | FES DR-42, §15.6 |
| R3 | A revision to compare, for the stale-device banner | FES §15.6 |
| R4 | A revision to bind checkout to | FES §16.6 |
| R5 | The server knows the draft exists, for the 48 h reminder and its deep link | FES §14.6, C-23 |
| R6 | An incomplete draft is never visible on the public board | PRD §10.5.1 (status `draft`), PRD US-03 |
| R7 | "Saved" never implies "valid" | *Proposal* |

| Option | What changes | Meets | Against |
|---|---|---|---|
| **A. Separate draft record** | A draft record holds a partial payload, a revision and an update time. An `offers` row is created when the draft first validates (Preview) | R1 to R7 | New table and endpoints. PRD §10.4 and §10.6 change. Needs a mapping from payload to `offers` |
| **B. Loosen `offers` while `draft`** | Make the columns nullable, add a check that non-draft rows are complete, add revision and update time | R1 to R7 | Weakens NOT NULL on every read path. Larger change across about eleven columns |
| **C. Browser only until complete** | Partial values stay in `localStorage` (already required, FES §10.3). A server row appears once every NOT NULL value exists | R2, R6 | Fails R1 for partial drafts (no second device), R3 (nothing to compare), R4, R5 (no reminder while incomplete). FES §10.3, §14.6 and §15.6 would need narrowing |

**Recommendation: A.** It is the only option that meets R1 to R7 without weakening the `offers` rules. The revision sits on the draft, which is what FES §15.6 and §16.6 need, and `offers` rows stay complete.

**UI contract that holds under A or B** (so Frontend is not blocked and builds against mocked data): the saved states in §4.3, the resume behaviour, and the stale-device banner. Under C these are removed for partial drafts.

**For Backend, as a requirement of the experience (R2):** a save accepts partial values and rejects only hostile input, such as a non-https scheme or an over-long string. Full validation runs on Preview. *Open decision*: this is a data-model change (AGENTS.md §18), so it needs the founder, the Architect and Backend.

**Link to OB-P1.** Under A the draft payload may hold no title. Under B the title column is nullable while `draft`. Under C a missing title blocks the server row, which is one more reason to ask for it early.

### OB-P3. Platforms (new finding)

**Problem.** `offers.platforms` is NOT NULL with at least one value (PRD §10.4.2; `docs/architecture/data-model.md`). The FES builder never asks for it; "platforms" appears only inside the Advanced usage-rights detail (FES §15.3 S5). This blocks creating an offer in the same way the missing title does. It is not in `open-questions.md`; OQ-16 covers the creator-side platform lists only.

| Option | What changes | Against |
|---|---|---|
| **A. Ask for it** | A required multi-select chip row in Section 3: "where should creators post?", at least one | One more input. The list depends on OQ-16 |
| B. Derive from deliverable format | Each format maps to platforms | No such mapping appears in the documents read. *Unverified*: the `/formats` list (PRD F-32) was not checked |
| C. Default to every platform | Store all | The founder cannot exclude a platform; the field loses its meaning |

**Recommendation: A**, with the vocabulary left until the founder settles OQ-16. The Architect should log this as a new open question.

### OB-P4. Publish authority acknowledgement

**Problem.** The PRD requires a tick before publishing: the right to publish the claims and assets, and the product matches the description (US-01 scenario "Founder confirms authority"; `publish_authority_ack_at`, PRD §10.4.5). FES S-06 has three checks and a locked disclosure, with no control for it.

**Proposal.** One required checkbox on S-06 directly above the primary, unchecked by default. The text is the PRD scenario's wording (the FES is silent), and the Content lane assigns the ID. Publishing unticked shows an inline error and moves focus to the box. The button stays active (FES DR-46, DR-42). It is not the locked disclosure line and it does not count toward "N of 8".
**Alternative.** Place it in Section 8 beside the disclosure. **Recommendation:** S-06, because the PRD ties it to the Publish click.

### OB-P5. States FES does not define

| State | Proposed behaviour | Basis |
|---|---|---|
| Product link being checked | Inline status text under the field, updating in place. No spinner outside a button | FES §12.5. PRD US-01 edge says warn and allow; FES blocks at S-06 (CF-3) |
| Session expired while editing (`401`) | Inline notice with a sign-in link. Local draft kept. Return to the same section after sign-in | PRD §10.6.1; FES §10.3, §14.3 (`returnTo`) |
| Draft not found or not yours (`404`) | Recoverable page: "Go to my offers" and "Start a new offer". No hint whether the draft exists | PRD §10.6.1 ("not visible to you") |
| Rate limited (`429`) | Inline notice like `auth.err.rate`; autosave retries after `Retry-After` | PRD §10.6.1; FES §14.3 |
| Opened while `pending_payment` | Open S-06 with a notice that a checkout is in progress; the second click reopens the same session | PRD §10.5.1; FES §16.5, §16.6 |
| Opened while `live` | Same form in limited-edit mode; locked fields explain why | PRD §10.6.2; FES `pw.faq.a3`. **The PRD does not say which fields stay editable. *Open decision.*** |

New copy for OB-P1, OB-P3, OB-P4 and OB-P5 is for the Content lane. This file adds no strings.

---

## 7. Conflicts and gaps for the founder

Nothing here is resolved. Per AGENTS.md §2, the PRD governs behaviour, money, states and scope, and FES-001 governs visuals and UI copy.

| ID | Topic | PRD | FES | Effect | Existing OQ |
|---|---|---|---|---|---|
| CF-1 | Required fields | US-01 lists eight: product URL, objective, deliverable type, pay terms, deliverables and dates, usage rights, audience and problem, must-show and no-go | §15.2 says eight fields, but §15.3 has more inputs. It adds Pitch, folds deliverable type into Section 3, and makes the disclosure line the eighth | The rail's unit (field or section) is unclear, and a title (OB-P1) or platforms (OB-P3) change the count | None |
| CF-2 | Pay minimum message | "Base pay must be at least $25, or choose commission-only" | `ob.err.pay.min` says "use performance only" | Two words for the no-base case | OQ-26 |
| CF-3 | Unreachable product URL | US-01 edge: warn but allow; store `url_check_status`. T19 (wrapper destination checks) also warns only | §15.5 and §14.4 F-2: blocks publish | Pre-launch products cannot publish | OQ-19 |
| CF-4 | Draft reminder timing | US-01 edge: 24 h | §14.6 and C-23: 48 h | The PRD disagrees with its own C-23 | None |
| CF-5 | Templates | By startup type (SaaS, developer tool, consumer app, AI tool) plus "Launch week push" | §15.2: Launch week push, Product demo video, Honest review | Different template sets | None |
| CF-6 | Autosave cadence | Draft autosaves every 5 s (server) | §15.2: on blur and step, and every 5 s of idle. §15.6: on every section completion | Three rules for one behaviour | OQ-15 |
| CF-7 | F-44 label | F-44 is the distribution-fit check | §15.3 S4 calls the pay nudge "PRD F-44, economics check" | A wrong ID in the FES | None |
| CF-8 | Money format | Two decimals always (§9.1) | DR-34 and CR-12 agree, but §15.3 examples show "$600" and "$5" | Frontend may copy the examples | None |

**PRD US-01 items with no FES screen spec.** They are left out of this spec on purpose. Each needs a founder decision or a later task: (a) the five-question distribution-fit check (F-44); (b) the one-time split nudge at C-46; (c) the "What if it goes well?" and "What if it doesn't?" panels; (d) the link-page preview at `/try/preview` on the Preview step; (e) coupon code and text fields.

## 8. Needs another lane

| Lane | Request |
|---|---|
| Architect or founder | `docs/LANES.md` on `main` lists five lanes and has no designer row. The copy given with this task has six. Add the designer lane. `.opencode/agents/designer.md` is not in the repository. Designer cannot edit either file |
| Architect | Log OB-P3 (platforms) as a new open question |
| Backend | Record the save rule in OB-P2 (R2) once the founder decides |
| Content | Strings for OB-P1, OB-P3, OB-P4, OB-P5 |
| Frontend | None. The spec uses existing registry components only |

## 9. Checks that map to these states

For Frontend, and for QA's builder e2e skeleton.

1. A new draft shows 0 of 8 ready, no errors, and an active Preview (FES §15.2, DR-42, DR-46).
2. Tapping Preview with invalid fields moves focus to the first incomplete field and shows its error (FES §15.2, DR-42).
3. A save failure shows the inline status and keeps every typed value (FES §15.6).
4. Reload returns to the same section with values intact (FES §15.6).
5. Choosing `ugc_production` disables ladders and shows the explanation (FES §15.3 S3).
6. Flat fee hides the simulator; any other mode shows "Illustration, not a forecast" beside it (FES §15.3 S4).
7. Offline: fields stay editable; Preview and Publish explain that they need a connection (FES §14.7, §13.1).
8. The Published screen shows no claim the offer does not contain (FES §14.4 F-6).
9. `axe` is clean on S-05, S-06 and Published at 390 and 1280 px (FES §21.3).
