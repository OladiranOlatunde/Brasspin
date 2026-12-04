# Accessibility checklist: per-component checks for Frontend and QA

| | |
|---|---|
| **Lane** | Designer |
| **Status** | Draft for review. Not approved. |
| **Target** | WCAG 2.2 AA on every core journey (PRD §9.1, §11.6, §11.9). |
| **Authority** | FES-001 v1.1 governs visuals and UI copy. The PRD v1.3 governs behaviour and non-functional gates. This file edits neither. |
| **How to read** | Every check cites its FES section. Where FES is silent, the row says so and cites the PRD and the WCAG 2.2 success criterion (SC). If meeting the SC needs a change to FES, the row points to a numbered proposal (`AX-P1` to `AX-P8`, §6) instead of changing FES. Tags follow AGENTS.md §2. An untagged line is a *requirement*. |
| **Out of scope** | Dark theme contrast (rerun the contrast script when D-37 ships; see `dark-mode-options.md`). Legal conformance claims. |

## 1. How to use this file

| Code | Test method | Owner |
|---|---|---|
| **U** | Vitest and React Testing Library, inside the component's test | Frontend |
| **A** | `@axe-core/playwright`, rules tagged `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` | QA |
| **E** | Playwright interaction: keyboard, viewport, emulated media | QA |
| **M** | Manual pass with a screen reader, zoom or greyscale | QA, per release |

- Run **A** on every state defined in the screen specs (empty, loading, error, validation, offline, sheet open), not only the default state. Source: FES §21.3 runs axe in each flow; the states are listed in `offer-builder.md` and `discover-and-apply.md` (open PRs). *Proposal*, part of AX-P8.
- axe cannot judge focus order, target size, reading order, announcements or meaning. Rows marked **E** and **M** exist for that reason.
- A row is done when its test exists and passes. A claim without a test is not done (AGENTS.md §11).
- IDs are stable. A PR or a test names the ID it covers, for example `AX-FLD-04`.

**Priority screens.** PRD §10.15 gates S-01, S-03, S-04, S-05, S-12, S-15, S-16. PRD §11.9 adds S-22 and the founder path. This file also covers S-02, S-06 and S-10, which sit on the critical flows (FES §21.3). Run each at 390 and 1280 px (FES §21.3) and check reflow at 320 px (FES §8.2).

## 2. Page-level checks

| ID | Check | Test | Source |
|---|---|---|---|
| AX-G-01 | `<html lang>` is set and valid (SC 3.1.1) | A | FES silent; PRD §9.1 |
| AX-G-02 | Every route has a unique, descriptive `<title>` (SC 2.4.2) | A | FES silent; PRD §9.1 |
| AX-G-03 | A skip-to-content link is the first focusable element on every page and is visible on focus | E | FES §11.8 |
| AX-G-04 | One `main`; the tab bar and sidebar are labelled `nav` landmarks; no content outside a landmark | A | FES §12.2, §12.3; SC 1.3.1 |
| AX-G-05 | One `h1` per page; heading levels do not skip. The collapsing large title keeps its `h1` in the DOM | A, U | FES §8.6 #6, §12.2 |
| AX-G-06 | At 320 px width there is no horizontal scroll, except for data tables (SC 1.4.10) | E | FES §8.2, §21.1 |
| AX-G-07 | Pinch zoom works: the viewport meta has no `maximum-scale` or `user-scalable=no`; `touch-action: manipulation` stays (SC 1.4.4) | U, M | FES §8.5 |
| AX-G-08 | Text resizes to 200% and text-spacing overrides apply with no clipped or overlapping content (SC 1.4.4, 1.4.12) | M | FES silent; PRD §9.1 |
| AX-G-09 | The CI contrast script covers every pair the UI uses, including status text on `paper` and `sunken` (FES §6.3 lists status text on `surface` only). See AX-P1 | A, script | FES §6.3, §9.5; AGENTS.md §17 |
| AX-G-10 | Control boundaries and focus rings reach 3:1: `field-edge` on `surface`, `paper`, `sunken` (3.64, 3.48, 3.31 per FES) (SC 1.4.11) | script | FES §6.3 |
| AX-G-11 | Every interactive element shows the 2 px `brand` focus ring with a 2 px offset | E | FES §8.1, §8.5, §11.8 |
| AX-G-12 | A focused element is never hidden behind the sticky summary bar, tab bar, sticky footer or collapsed title (SC 2.4.11). Use scroll margins | E at 390 px | FES §15.8, §8.2 |
| AX-G-13 | Reduced motion is honoured twice: `MotionConfig reducedMotion="user"` for `motion`, and a `prefers-reduced-motion` rule for CSS (`press`, skeleton shimmer, `tw-animate-css` enter and exit, the tick, progress fill). The `motion` setting does not cover CSS | E (emulate) | FES §8.5, §11.1, §11.3 |
| AX-G-14 | Touch targets are at least 44 by 44 px on touch devices; compact desktop rows (36 px) stay above 24 px (SC 2.5.8) | E | FES §8.3 |
| AX-G-15 | Status never rests on colour alone: each status shows a distinct icon shape and a text label | U | FES DR-24, §6.5 |
| AX-G-16 | Greyscale test passes: nothing but emphasis is lost | M | FES §21.2 #4, P4 |
| AX-G-17 | No content flashes more than three times a second. Celebrations last at most 900 ms and have a text equivalent (SC 2.3.1) | M | FES §11.6 |
| AX-G-18 | Every flow works with the keyboard alone, with no trap and an order that matches the visual order (SC 2.1.1, 2.1.2, 2.4.3) | E | FES §11.8, §21.1 |
| AX-G-19 | Single-character shortcuts (`g then o`, `g then d`) can be turned off or are active only in context (SC 2.1.4). See AX-P2 | E | FES §11.8 |
| AX-G-20 | Orientation is not locked (SC 1.3.4). See AX-P6 | M | FES §13.2 |
| AX-G-21 | Sign-in has no cognitive test: no password, no puzzle, and pasting into the email field is allowed (SC 3.3.8) | E | FES §14.3 |
| AX-G-22 | The same data is never asked for twice in one flow (SC 3.3.7) | M | FES §14.3, §14.5 |
| AX-G-23 | Help or report links sit in the same place on every screen that has them (SC 3.2.6) | M | FES §12.5 (error page), §17.1 |
| AX-G-24 | In the installed app, an in-app back control exists wherever the flow has depth; the browser Back button cannot be assumed | M (iOS) | FES §12.2, §11.7 |
| AX-G-25 | All accessible names, `aria-label`s and `alt` text come from `content/` and pass the banned-copy check | U, lint | FES ER-18, §8.4 |
| AX-G-26 | `eslint-plugin-jsx-a11y` runs as an error in CI | lint | FES §4.3, §9.5 |

## 3. Component checks

### 3.1 Primitives (`components/ui`)

| ID | Component | Check | Test | Source |
|---|---|---|---|---|
| AX-BTN-01 | Button | Uses a native `button` or `a`; the name comes from a content ID | U | FES §9.2, ER-18 |
| AX-BTN-02 | Button | Loading: the label changes to a verb in progress, width does not change, and the change is announced politely | U, E | FES DR-46, §11.3 |
| AX-BTN-03 | Button | A submit button is never disabled for an invalid form; it surfaces the errors | U | FES DR-46 |
| AX-BTN-04 | Button | A disabled button that explains itself uses `aria-disabled` and `aria-describedby` to the reason, so a screen reader user learns why | U | FES §12.5, §17.10 |
| AX-BTN-05 | Button | One ink primary is visible per viewport | E | FES DR-23, §21.2 #2 |
| AX-BTN-06 | Button | Label contrast: `on-primary` on `primary` 16.99, on `primary-hover` 13.14 | script | FES §6.3 |
| AX-BTN-07 | Button | Destructive is text plus border plus icon or words, never red alone | U | FES DR-29, DR-24 |
| AX-LNK-01 | Link | Always underlined, offset 2 px, in addition to `brand` | U, E | FES DR-29 |
| AX-FLD-01 | Field family | A visible `<label>` is tied by `for`; a placeholder is never the only label | U, A | FES DR-40 |
| AX-FLD-02 | Field family | Helper is linked with `aria-describedby`. On error it is replaced by the error with an icon, `aria-invalid="true"`, and a polite live announcement | U | FES DR-41 |
| AX-FLD-03 | Field family | Validate on blur, then live; an untouched field never shows an error; input is never wiped | E | FES DR-42 |
| AX-FLD-04 | Field family | On submit focus moves to the first invalid field (`focusFirstError`). If that field is in a collapsed section the section opens first (see AX-P5) | E | FES DR-42, §10.5, §15.2 |
| AX-FLD-05 | Field family | Inputs are at least 44 px tall with 16 px text | E | FES DR-43 |
| AX-FLD-06 | Field family | `type`, `autocomplete`, `inputmode` and `enterkeyhint` are correct; `autocomplete` tokens are valid (SC 1.3.5) | U, A | FES DR-48 |
| AX-FLD-07 | Field family | A character counter appears in the last 20% and does not announce on every keystroke (SC 4.1.3) | U, M | FES DR-45 |
| AX-FLD-08 | Field family | A required field is exposed with `required` or `aria-required` and is not marked by a symbol alone | U | FES silent; SC 3.3.2 |
| AX-CUR-01 | CurrencyInput | The `$` adornment is `aria-hidden`; the currency is in the label or helper; `inputmode="decimal"`; formatting on blur does not move the caret mid-typing; the value emitted is integer cents | U | FES DR-44, §9.3 |
| AX-CHK-01 | Checkbox | A checked box shows a check glyph, not only a `brand` fill | U | FES DR-21, DR-24 |
| AX-RAD-01 | Radio group and radio cards | A real radio group with a legend; arrow keys move; the whole card is the label | U, E | FES §14.2, §15.3 S2, S3, S5 |
| AX-RAD-02 | Radio cards | Selection is shown by a check or radio dot as well as `brand-tint`. See AX-P4 | U | FES §14.2 (brand-tint when selected) |
| AX-SW-01 | Switch | `role="switch"`, state announced, label names the setting | U | FES §9.2 |
| AX-TOG-01 | ToggleGroup (pay mode) | Single-select semantics, arrow keys, current mode announced; focus stays on the toggle when a region appears or disappears | U, E | FES §15.3 S4 |
| AX-SEL-01 | Select | Labelled; typeahead; value announced; Escape returns focus to the trigger | U | FES §9.2 |
| AX-SLD-01 | Slider | `role="slider"` with `aria-valuetext` in words ("12 paid customers"); arrow and Page keys; a numeric input beside it; the result updates with no layout shift | U, E | FES §9.3 (`PayoutSimulator`); PRD §9.7 |
| AX-SLD-02 | Slider | Everything a drag does can be done with a single pointer or the keyboard (SC 2.5.7) | E | FES silent; see AX-P3 |
| AX-TAB-01 | Tabs and segmented control | `tablist`, `tab`, `tabpanel`; arrow keys; no swipe between tabs | U, E | FES §11.3, §17.3 |
| AX-ACC-01 | Accordion and section card | A real `<section>` with a heading; the trigger is a button with `aria-expanded` and `aria-controls`; Enter or Space toggles | U | FES §15.8 |
| AX-ACC-02 | Section card (builder) | When a completed section closes and the next opens, focus goes to the opened section's heading or first field and the change is announced. Focus is never left on a removed node | E, M | FES §15.2; SC 2.4.3. FES silent on focus |
| AX-SHT-01 | Sheet, Dialog, AlertDialog, Drawer | `role="dialog"` or `alertdialog`, `aria-modal`, named by its title; the background is inert | A, E | FES §9.3 (`ResponsiveSheet`), §11.3 |
| AX-SHT-02 | Sheet, Dialog, AlertDialog, Drawer | Focus is trapped and restored to the trigger; Escape closes; the page does not scroll behind | E | FES §11.3, §11.8 |
| AX-SHT-03 | Sheet, Drawer | A visible close or cancel control exists; drag is not the only way to dismiss. See AX-P3 | E | FES §11.3, §11.7 |
| AX-SHT-04 | AlertDialog | The confirm button restates the consequence, for example the price | U | FES DR-47 |
| AX-POP-01 | Popover and Tooltip | Opens by keyboard and by tap, not by hover alone; content is dismissible with Escape; hover content stays visible while pointed at (SC 1.4.13) | E | FES §9.3.1 |
| AX-POP-02 | Popover and Tooltip | A tooltip never holds information the user needs; the reason a button is blocked is available on tap and focus | U | FES §12.5, §13.7 (`offline.action.blocked`) |
| AX-MNU-01 | DropdownMenu | Roving focus, typeahead, Escape returns focus | U | FES §9.2, §12.1 |
| AX-CMD-01 | Command palette | `⌘K` or `Ctrl-K` opens it; the input has a role and a label; results announce their count; the mobile search icon has an accessible name | U, E | FES §4.2, §12.3 |
| AX-TST-01 | Toast | Rendered in a polite live region; never used for an error that needs action; at most one visible; focus does not move | U | FES §11.4, §11.5 |
| AX-TST-02 | Toast | A toast with Undo pauses on hover and focus and is reachable by keyboard. See AX-P7 | E | FES §11.5 |
| AX-SKL-01 | Skeleton | The loading region has `aria-busy="true"`; skeleton blocks are not focusable; the shimmer is off under reduced motion | U, E | FES §11.3, §12.5 |
| AX-TBL-01 | Table | A real `<table>` with `<caption>` or an accessible name, `<th scope>`, numerals right-aligned. On mobile the stacked cards keep the label-to-value relationship | U, A | FES §8.6 #2; PRD §9.6 |
| AX-CAL-01 | Calendar and date picker | Grid with arrow, Page and Escape keys; the selected date is announced with its weekday; the rule "at least 3 days out" is stated in text, not only by greyed-out cells | U, E | FES §15.3 S3, §15.7 |
| AX-AVT-01 | Avatar | Decorative (`alt=""`) when the name is adjacent; named otherwise | U | FES §9.3 |

### 3.2 Kit (`components/kit`)

| ID | Component | Check | Test | Source |
|---|---|---|---|---|
| AX-MNY-01 | Money | One amount reads as one value (for example "1,250 dollars and 00 cents"), not as split numbers; two decimals; a true minus (U+2212) | U, M | FES DR-34, CR-12, §8.6 #1 |
| AX-MNY-02 | Money | The `.xx` part in `ink-muted` still meets 4.5:1 (5.99, 5.74, 5.46 per FES) | script | FES §6.3 |
| AX-MNY-03 | Money | A tone is always paired with an icon or a label in context; the `provisional` tone follows AX-P1 | U | FES DR-22, DR-24 |
| AX-STC-01 | StatusChip | Distinct icon shape and a text label of at most three words; the icon is `aria-hidden` because the text carries the meaning | U | FES §9.3, DR-24 |
| AX-STC-02 | StatusChip | Ink on tint only; no status or brand text on a tint of another family | script | FES DR-25, §6.3 |
| AX-EVL-01 | EvidenceLabel | Dot plus text; the popover trigger is a button named after the label; the popover text comes from the provenance table | U, E | FES §9.3, §9.3.1 |
| AX-CPY-01 | CopyButton and code pill | At least 44 px; the "Copied" confirmation is in a live region, not only a visual label swap that lasts 1.5 s | U | FES §9.3, §17.1; PRD §9.7 |
| AX-EMP-01 | EmptyState | A heading at the correct level; the icon is `aria-hidden`; one primary action | U | FES §12.5, CR-04 |
| AX-INN-01 | InlineNotice | Info and success use `role="status"`; a blocking error uses `role="alert"`; each carries an icon and text; none moves focus unless it is the first submit error | U | FES §9.3, §11.4, §12.5 |
| AX-STP-01 | StepShell | Progress is text ("Step 2 of 4"); the back control has a name; on a step change focus moves to the step heading and the change is announced; each step is a history entry | E | FES §9.3, §11.7, §14.1 |
| AX-STP-02 | StepShell | The sticky footer hides while the keyboard is open and the primary stays reachable afterwards | E | FES §15.8 |
| AX-RAIL-01 | StateRail | An ordered list with `aria-current="step"`; who owns the next action and the day count are visible text; side-state chips are text | U | FES §9.3, §17.3 |
| AX-PRG-01 | ProgressMeter and builder rail | The value is available as text ("5 of 8 ready"; "3 more paid customers to unlock $150") and as `role="progressbar"` with values; "Provisional" is always visible text; the fill is instant under reduced motion | U, E | FES §9.3, §15.2; PRD §9.7 |
| AX-LDR-01 | LadderTable | A reached tier is marked by a check and the word "Reached"; the next tier by a tint and the word "Next" | U | FES §9.3; PRD §9.7 |
| AX-SIM-01 | PayoutSimulator | "Illustration, not a forecast" is adjacent to the result in the reading order; changes are announced politely without per-tick chatter | U, M | FES §9.3, §9.3.1, §15.3 S4 |
| AX-OFC-01 | OfferCard | One link per card (a heading link with the whole card as its target); no nested interactive element; the name includes the title and pay; "3 of 5 spots left" is text; the focus ring surrounds the card | U, E | FES §17.7, `of.slots` |
| AX-UPL-01 | UploadSheet and dropzone | A real `<input type=file>` with a visible label; keyboard works; progress is announced; type, size and failure errors are text with a retry; the thumbnail has an `alt` | U, E | FES §10.4, §9.3 |
| AX-RCP-01 | ReceiptCard and StatementLine | Dotted leaders are CSS, not characters; amounts sit in a table or definition list; the total is a heading; the share image has alt text | U, M | FES §8.6 #1, #3, §17.4, §17.5 |
| AX-OFF-01 | OfflineBanner, update banner | `role="status"`; persistent; does not take focus; the update banner never reloads while the user is typing | U, E | FES §12.5, §13.5 |
| AX-INS-01 | InstallPrompt | A dialog with focus trap; "Not now" is a first-class button; the iOS steps are text in an ordered list, not only images | E | FES §13.4, §13.7 |

### 3.3 Shell and screens

| ID | Component | Check | Test | Source |
|---|---|---|---|---|
| AX-NAV-01 | Bottom tabs and sidebar | Labelled `nav`; the current item has `aria-current="page"`; labels always visible; the active indicator is a shape plus colour | U, A | FES §12.2, §12.3 |
| AX-NAV-02 | Bottom tabs | A badge dot has a text alternative ("Deals, needs your action"); the colour dot alone is not enough | U | FES §12.2 (badge dot) |
| AX-NAV-03 | Bottom tabs | When the bar hides on scroll it returns on focus or keyboard use | E | FES §12.2 |
| AX-AUTH-01 | Sign-in (S-02) | The email field has `autocomplete="email"`; after submit the confirmation swaps in place and focus moves to its heading with a polite announcement | E | FES §14.3 |
| AX-AUTH-02 | Sign-in (S-02) | The resend countdown is announced when it starts and when it ends, not every second | U, M | FES §14.3 (`auth.sent.resend`) |
| AX-BLD-01 | Offer builder (S-05) | Tapping Preview with invalid fields moves focus to the first incomplete field, opens its section and shows its error | E | FES §15.2, DR-42, DR-46 |
| AX-BLD-02 | Offer builder (S-05) | The sticky summary bar never covers a focused field; the saved status is a polite status region | E | FES §15.6, §15.8 |
| AX-APL-01 | Application sheet (S-10) | The terms summary card sits before the fields in the reading order; the acknowledgement checkbox is labelled and its error is linked | E | FES §17.2 |
| AX-STM-01 | Statement and handshake (S-15) | "Mark as paid" explains itself when it is not yet meaningful; each handshake step change is announced; the total is the first heading-level element | E, M | FES §17.4, `st.helper.founder` |
| AX-LPG-01 | Link page (S-22) | Works with no JavaScript; the CTA is a real link; the video poster is a button named "Play video" with nothing loaded before play; the disclosure text is visible and not below caption size | E, A | FES §17.1 |
| AX-LPG-02 | Link page (S-22) | The "Report this page" sheet follows AX-SHT-01 to 03 | E | FES §17.1 |
| AX-CHT-01 | Funnel and charts | A list of steps with text values and source labels comes first; bars are `aria-hidden`; no meaning by colour alone | U, M | FES §6.6; PRD §9.7 |

## 4. Screen-reader pass (manual)

PRD §11.6 requires S-05 and S-15 to be screen-reader tested. It does not name tools, so the matrix is *proposal* AX-P8.

| Screen | Walk-through | Pass when |
|---|---|---|
| S-05 builder | Open, fill one section with an error, trigger Preview, correct it, reach S-06 | Each error is announced and linked; section changes are announced; the saved status is heard once per change |
| S-15 statement | Open as founder, mark paid, open as creator, confirm | Each line reads as label then amount; the total is found by heading; each handshake state change is announced |
| S-10 application | Open from an offer, send with an error, send again | Terms card is read first; the acknowledgement error is linked |

## 5. Rules for a clean run

| Rule | Source |
|---|---|
| Gate: no serious or critical axe violations on the priority screens | PRD §10.15; AGENTS.md §11 |
| FES §21.1 and §21.4 say "axe clean". See CF-3 | FES §21.1, §21.4 |
| An axe exemption is a documented exception with an expiry; an expired one fails CI | FES §9.4 |
| The contrast script re-runs on every token change | FES §24 |

---

## 6. Proposals for the founder

Each is a *proposal*. None is approved. The recommendation is the Designer's.

| ID | Problem | Options | Recommendation |
|---|---|---|---|
| **AX-P1** | **Status text can fail AA.** `provisional` (`#987000`) is 4.51:1 on `surface` but **4.32 on `paper` and 4.11 on `sunken`**, under 4.5. FES §6.3 lists status text on `surface` only. DR-22 puts status colour on amounts and labels, which sit on `paper` and `sunken` too. Also `provisional` text on `provisional-tint` is 4.08, but DR-25 already forbids that pair. `verified` and `disputed` pass on all three surfaces. *Method:* the Designer computed these with the WCAG relative-luminance formula from the FES §6.2 hex values. The same script reproduces FES's own §6.3 figures (4.51, 6.61, 6.11, 3.64), so the method matches. The CI contrast script should confirm | A. Use `provisional` for icons and borders only (non-text needs 3:1, which it meets) and use `provisional-ink` for all provisional text. No token changes. B. Darken `provisional` until it passes on `sunken`. Changes FES §6.2 and §6.4. C. Allow `provisional` text on `surface` only | **A.** Smallest change; keeps the palette. `Money` tone `provisional` then renders text in `provisional-ink` with the clock icon in `provisional` |
| **AX-P2** | `g then o` and `g then d` are single-character shortcuts (SC 2.1.4, level A). FES §11.8 | A. Add a "Keyboard shortcuts" switch in Settings, on by default. B. Remove them and keep `⌘K`. C. Keep as is | **A** (or B if Settings is too heavy for V1). `⌘K` is a modifier shortcut and is fine |
| **AX-P3** | Sheets dismiss by drag (FES §11.3, §11.7) and the simulator uses a slider. FES does not require a visible close control or a non-drag path (SC 2.5.7) | A. Every sheet gets a visible close or cancel control; the simulator keeps its numeric input (PRD §9.7 already asks for it). B. Rely on Escape only | **A** |
| **AX-P4** | Radio cards (role fork, goal cards, objective, who publishes, usage rights) show selection with `brand-tint` (FES §14.2). A tint alone is colour-only | A. Add a check or radio dot inside the selected card. B. Add a thicker border | **A**, which also matches DR-24 |
| **AX-P5** | PRD §11.6 asks for "error summaries linked to fields". FES moves focus to the first invalid field and has no summary. In the builder the first invalid field may sit in a collapsed section | A. FES behaviour only. B. A visible summary at the top of the form on submit with links. C. Focus the first invalid field, open its section, and announce the count of problems in a polite region | **C** for S-05 and S-10, B if the founder wants the PRD wording met literally |
| **AX-P6** | The manifest locks `orientation: "portrait"` (FES §13.2). This blocks users whose device is mounted in landscape (SC 1.3.4) | A. Remove the lock or use `any`. B. Keep portrait | **A.** The layouts already reflow (FES §8.2) |
| **AX-P7** | A toast has a 4 s life and an Undo window of 6 s (FES §11.4, §11.5). A user who needs more time cannot get it (SC 2.2.1) | A. Pause the timer on hover and focus, and make the toast region reachable by keyboard. B. Drop Undo toasts and confirm inline | **A.** *Unverified*: whether Sonner pauses on keyboard focus out of the box; QA to confirm |
| **AX-P8** | PRD §11.6 requires screen-reader testing without naming tools. Also, axe runs only on default states | A. Test with VoiceOver on iOS Safari (the creator side is mobile first, FES P6) and NVDA with Chrome on Windows; run axe on every state in the screen specs. B. Test with one tool | **A** |

## 7. Conflicts and gaps for the founder

Nothing here is resolved. The PRD governs behaviour and gates; FES-001 governs visuals and UI copy.

| ID | Topic | PRD | FES | Effect |
|---|---|---|---|---|
| CF-1 | Error summary | §11.6: "error summaries linked to fields" | DR-42: focus the first invalid field; no summary | Two readings of one requirement. See AX-P5 |
| CF-2 | axe scope | §10.15 gates S-01, S-03, S-04, S-05, S-12, S-15, S-16. §11.6 says "all screens". §11.9 names S-22 and the founder path | §21.3 runs axe in each end-to-end flow | S-22 is in one PRD list and not the other |
| CF-3 | Gate strictness | §10.15 and AGENTS.md §11: no serious or critical violations | §21.1 and §21.4: "axe clean" | Moderate and minor findings pass one gate and fail the other |

## 8. Needs another lane

| Lane | Request |
|---|---|
| Architect or founder | `docs/LANES.md` on `main` has no designer row; `.opencode/agents/designer.md` is not in the repository. Designer cannot edit either |
| QA | Add the axe tags in §1; run axe on every state; extend the contrast script to status text on `paper` and `sunken`; add the keyboard and reduced-motion checks marked **E**; run the screen-reader pass in §4 |
| Frontend | Write the checks marked **U** with each component's story (FES ER-19); set `jsx-a11y` to error; add a `prefers-reduced-motion` rule for the CSS in `base.css` |
| Content | Accessible names, the "problem count" announcement (AX-P5), the sheet close label (AX-P3), the badge-dot text (AX-NAV-02) |
| Backend | None |
