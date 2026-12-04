# Dark mode: options for D-37 and a recommendation

| | |
|---|---|
| **Lane** | Designer |
| **Status** | Draft for the founder to decide. Not approved. |
| **Decides** | PRD D-37, the proposed revision of D-13 ("Light theme only", Locked). |
| **Authority** | FES-001 v1.1 governs visuals and UI copy. The PRD v1.3 governs behaviour, states and scope. This file edits neither. |
| **How to read** | Every spec line cites its FES section, or a PRD section where FES is silent. Tags follow AGENTS.md §2: *approved decision*, *requirement*, *proposal*, *open decision*, *unverified assumption*. D-13 is the only *approved decision* here. Everything else about dark mode is a *proposal*. |
| **Method** | Contrast and tint figures below were calculated by the Designer from the OKLCH values in FES §6.2 and §6.4. The same script reproduces FES's own hex values and its §6.3 and §6.4 figures, so the method matches. They were not rendered in a browser. QA's CI contrast script should confirm them. |

Numbered proposals `DM-P1` to `DM-P5` are in §6. Conflicts are in §7.

---

## 1. What the documents say today

| Source | Statement | Tag |
|---|---|---|
| PRD Appendix B, D-13 | Light theme only | *Approved decision* (Locked) |
| PRD Appendix B, D-37 | Dark tokens defined now; dark mode ships in Wave 2; V1 ships light only. D-13 stays Locked until the founder confirms | *Open decision* (pending founder) |
| PRD §12.1, K10 | Light only in V1. Dark mode ships in Wave 2 if D-37 is confirmed, otherwise V2 | *Requirement* |
| PRD §9.2 | Dark tokens defined and contrast-tested; ships in Wave 2 (D-37, pending) | *Requirement* |
| PRD §15.1 | The Wave 2 list (15 to 21 Dec) does not include dark mode | *Requirement* |
| PRD §15.4 | Dark mode is a V2 candidate, "only if gates pass and demand is evidenced" | *Requirement* |
| PRD §12.2 | Dark mode is listed under things "not needed to prove the loop" | *Requirement* |
| FES §2.4, §22 | Tokens are a variable swap; dark ships in Wave 2; V1 is light only | *Requirement* (a proposal pending D-37) |
| FES §4.2 | `next-themes`: "Light only at launch; dark tokens present" | *Requirement* |
| FES §6.4, §6.8 | Dark token values and a `.dark` block, defined and measured | *Requirement* |
| FES §13.2 | The viewport meta carries a light and a dark `theme-color` | *Requirement* |

## 2. What exists, and what I checked

| Item | Finding | Source |
|---|---|---|
| Dark tokens | Defined in OKLCH with hex fallbacks, and a `.dark` block | FES §6.4, §6.8 |
| Dark text and status pairs | **Pass on all three surfaces** (`paper`, `surface`, `sunken`). Lowest values: `ink` 15.37, `ink-soft` 10.72, `ink-muted` 7.06, `brand` 7.73, `verified` 9.28, `provisional` 9.98, `disputed` 7.09, `on-primary` on hover 13.21, `on-brand` 8.61. `field-edge` is 3.61 to 4.08 against a 3:1 need | FES §6.3, §6.4. Calculated |
| Dark tints | Contrast passes (brand 6.22, verified 7.36, provisional 7.78, disputed 5.76) **but the four tints are near-identical browns** (see DM-P3) | FES §6.4, §6.8. Calculated |
| Light theme | One failing pair exists today: `provisional` text on `paper` and `sunken`. See `accessibility-checklist.md` AX-P1 (PR #22). FES Appendix D says 0 failures in light and dark | FES §6.3, App. D. Calculated |
| Light berry mark on dark | `#752468` on dark `paper` is 1.99 and on dark `surface` 1.84, both under 3:1 | FES §2.3. Calculated |

## 3. What dark mode would touch

| Surface | Follows the theme? | Why | Source |
|---|---|---|---|
| App shell, forms, sheets, tables, charts | Yes, through tokens only | Components use semantic tokens; no component edit is needed | FES DR-20, §2.4 |
| Receipt card and share images (receipt, offer drop, unlock) | **No, by design** | The receipt "renders identically on screen and in the share image", and the share images are server-rendered templates on paper | FES §8.6 #3, #9 |
| Founder logos and product images | Placed on a light plate | Logos are uploaded and converted to WebP, which can be transparent. A dark logo on a dark surface would vanish | FES §10.4 |
| Link page (S-22) | System preference only | It sets no cookies, loads under 15 KB of JS, and cannot store a user setting | FES §17.1, §20.1; AGENTS.md §5 |
| Emails | Out of scope of this decision | Email clients decide, and templates are separate | FES §8.4 |
| Hosted checkout | Not ours | The payment page is hosted by the provider | FES §16.5 |
| Print stylesheet | Stays light | It is the one CSS Module exception | FES §4.4 |
| Browser chrome (`theme-color`), native controls, scrollbars | Needs `color-scheme` and the meta tag | Not defined in the FES tokens | FES §13.2, §6.8. See DM-P2 |
| PWA splash | Single colour | The manifest has one `background_color` and one `theme_color` | FES §13.2 |
| Pull request screenshots | "Light (and dark if tokens changed)" | In a light-only V1 there is no dark to capture | FES App. B. See CF-5 |

## 4. What shipping dark would cost

No day counts are given. The sizing belongs to Frontend and QA.

| Cost | Detail | Source |
|---|---|---|
| Test matrix doubles | Contrast, axe and the 390 and 1280 px snapshots run per theme | FES §21.3, §21.1; AGENTS.md §11 |
| Storybook | Every component story shows every state, and would need both themes | FES §9.1, ER-19 |
| Theme switch script | `next-themes` injects an inline script to avoid a flash of the wrong theme. The CSP allows inline script only with a nonce | FES §4.2; AGENTS.md §6 |
| A stored preference | A Light, Dark or System setting needs storage and a Settings control. System-only needs neither | FES §4.2 |
| Brand | The dark `brand` is a light pink (`#E093CF`), not the berry. The mark needs a defined dark treatment | FES §2.3, §6.4 |
| Token gaps | Three gaps in the dark block (DM-P3) | FES §6.8, §11.3 |
| Scope risk | The ledger is protected scope and Wave 1 may not finish by 14 Dec | PRD K1, K9, §15.1 |

## 5. Options

| | **O1. Light only, decide again later** | **O2. D-37 as written** | **O3. D-37, system only** | **O4. Dark in V1** |
|---|---|---|---|---|
| What ships | Light, as D-13. Dark tokens stay unused | Dark in Wave 2, with a Light, Dark, System setting, default System | Dark in Wave 2, following the OS, no setting | Dark at the 15 Dec launch |
| D-13 | Unchanged | Revised to D-37 | Revised to D-37 | Revised now |
| Matches PRD text | K10 ("otherwise V2"), §15.4, §12.2 | K10 and D-37. Conflicts with §15.1, which omits it | K10 and D-37, narrower | Conflicts with D-13, K10 |
| Scope risk (K1, K9) | None | Medium. Competes with Wave 2 items | Lower than O2 | High. Competes with the protected ledger |
| Needs a theme script and CSP nonce | No | Yes | No. CSS media query only | Yes, or system only |
| Needs stored preference and Settings control | No | Yes | No | Depends |
| Link page (S-22) | Light | System only | System | System |
| QA load | Unchanged | Doubles | Doubles | Doubles, in the build window |
| Brand and share objects | Unchanged | Needs DM-P4 | Needs DM-P4 | Needs DM-P4 |
| Evidence of demand needed first | No | Yes (PRD §15.4) | Yes | Yes |

### Recommendation

**O1 for the 15 Dec launch**, with a written decision gate and three small steps taken now.

Reasons:
1. The PRD already calls dark mode "not needed to prove the loop" (§12.2), and puts it at V2 "only if demand is evidenced" (§15.4). The PRD's Wave 2 list leaves it out (§15.1).
2. The ledger is protected scope and Wave 1 may not finish in the build window (PRD K1, K9, §15.1).
3. The FES describes dark as "a variable swap" (§2.4). My check says the tokens are close but not ready: three gaps (DM-P3) and four surfaces that cannot follow the theme (DM-P4). Shipping it is real work, and it doubles the test matrix.
4. Nothing in the evidence yet says founders or creators want it.

**If the gate is passed, prefer O3 over O2.** System-only needs no stored preference, no theme script and no CSP nonce, and it covers the link page. Add the Light, Dark, System setting (O2) only if users ask for an override.

**Steps to take now under O1** (DM-P2 and DM-P5): make light-only explicit in code and metadata, and start collecting the one number that would justify the gate.

---

## 6. Proposals for the founder

Each is a *proposal*. None is approved.

### DM-P1. Decide D-37

Choose one of O1 to O4 in §5. **Recommendation: O1**, then revisit at Gate B (PRD §15.4) with the evidence from DM-P5. The founder records the outcome through PRD change control. Designer cannot edit the PRD.

### DM-P2. Make light-only explicit in V1 (needed under every option)

**Problem.** FES §13.2 sets a dark `theme-color` for `prefers-color-scheme: dark`, and the tokens file declares no `color-scheme`. In a light-only V1 this means: on a phone set to dark, the browser or status bar can turn dark over a light page, and a browser's forced-dark mode may recolour the page, including the status colours. *Unverified on real devices*: forced-dark behaviour varies by browser and should be checked on one iPhone and one Android phone.

**Proposal.**
- Keep a single light `theme-color` in V1.
- Declare light-only: `<meta name="color-scheme" content="light">` and `color-scheme: light` on the root.
- Do not mount a theme provider until dark is confirmed (FES App. E says not to build modules for later waves).
- Test: with a dark `prefers-color-scheme` emulated, the root background stays `paper` and the page does not change.

*Open decision:* this edits FES §13.2 and §6.8, so it needs the founder. It is a few lines.

### DM-P3. Fix the dark token gaps before dark can ship (only if O2, O3 or O4)

| # | Gap | Evidence | Proposed fix |
|---|---|---|---|
| a | **The four dark tints lose their hue.** `color-mix(in oklch, <status> 14%, surface)` interpolates hue, so each result lands near the surface hue: `#342A1E`, `#302C1D`, `#342D1F`, `#33291B`. A verified chip and a disputed chip would have almost the same background | Calculated from FES §6.8 | Mix in `oklab`, which keeps hue. Calculated results: brand `#33282B` (6.25), verified `#262F25` (7.31), provisional `#342D1F` (7.78), disputed `#362724` (5.79). All pass. Or set explicit OKLCH values |
| b | **The sheet backdrop inverts.** FES §11.3 says "40% ink". In dark, `ink` is near-white, so 40% ink over the page is a bright grey wash (`#A1A09D`) instead of a dimmer | Calculated | Add a fixed `scrim` token (a dark colour at a set opacity) used in both themes |
| c | **`--shadow-sheet` has no dark value.** The `.dark` block overrides `--shadow-float` and `--shadow-key` only | FES §6.8 | Add a dark `--shadow-sheet`, and check the sheet reads against the page by tone as well |

Not a defect, but record it: FES §6.4 shows dark contrast on `surface` only. My calculation shows `paper` and `sunken` pass too, so the CI script may add them without a token change.

### DM-P4. Surfaces that stay light under any dark option

**Proposal.**
- The receipt card and every share image (receipt, offer drop, unlock) stay on paper in both themes. This keeps the rule that the receipt renders identically on screen and in the image (FES §8.6 #3, #9).
- Founder logos and product images sit on a light plate in both themes.
- The print stylesheet stays light.
- The mark keeps its own paper tile with a berry pin; it is not recoloured. The wordmark uses the `ink` token. A bare berry glyph on dark fails 3:1 (1.84 to 1.99), so it is not used without its tile.
- The link page follows the OS only, never a stored setting.

*Open decision:* the receipt card staying light inside a dark app is a visual choice for the founder. The alternative is a dark receipt on screen and a light image, which breaks FES §8.6 #3.

### DM-P5. Collect the evidence for the gate

**Problem.** PRD §15.4 requires demand to be evidenced. Nothing in FES §23 records the colour scheme.

**Proposal.** Add one enum property, `color_scheme` with values `light` or `dark`, to an existing event such as `app_launched` or `landing_viewed`. FES §23 already limits properties to enums, IDs and numbers, and holds no personal data. Review the share at the soft launch.
**Alternative.** Ask the first 30 founders and creators directly. Cheaper, thinner evidence.
*Open decision:* this edits FES §23.

---

## 7. Conflicts and gaps for the founder

Nothing here is resolved. The PRD governs behaviour, states and scope; FES-001 governs visuals and UI copy.

| ID | Topic | PRD | FES | Effect |
|---|---|---|---|---|
| CF-1 | Where dark sits in the plan | K10, §9.2, D-37: Wave 2 if confirmed. §15.1 Wave 2 list omits it. §15.4: V2 candidate, only with demand. §12.2: not needed to prove the loop | §2.4, §22: ships in Wave 2 | The PRD disagrees with itself, and FES follows only one reading |
| CF-2 | Browser theme colour | K10 and D-13: light only in V1 | §13.2: a dark `theme-color` is set now | Dark browser chrome over a light page on dark-mode phones. See DM-P2 |
| CF-3 | The theme provider | | §4.2 lists `next-themes` for launch; App. E says not to build modules for later waves | An unused provider is a hypothetical module |
| CF-4 | Dark token gaps | | §6.8, §11.3: tints, backdrop and `--shadow-sheet`. See DM-P3 | The "variable swap" claim in §2.4 is too strong |
| CF-5 | Pull request screenshots | | App. B asks for dark "if tokens changed" | Meaningless while V1 has no dark |
| CF-6 | "0 failures in light and dark" | | App. D | One light pair fails on `paper` and `sunken` (`accessibility-checklist.md`, AX-P1) |

## 8. Needs another lane

| Lane | Request |
|---|---|
| Architect or founder | Record the D-37 outcome through PRD change control. `docs/LANES.md` on `main` has no designer row and `.opencode/agents/designer.md` is not in the repository. Designer cannot edit these |
| Frontend | Under O1: add `color-scheme` and a single `theme-color`; mount no theme provider. Under O2: pass a CSP nonce to the theme script |
| QA | Under O1: add the dark-emulation test in DM-P2. Under O2, O3 or O4: run contrast, axe and snapshots in both themes |
| Content | Only under O2: strings for the Settings control (for example the labels Light, Dark and System) |
| Backend | None |

## 9. Checks that map to the recommendation (O1)

For QA, and for Frontend's tests.

1. With `prefers-color-scheme: dark` emulated, the root background is `paper` and the computed `color-scheme` is light (DM-P2).
2. The document has one `theme-color` value, the light one (DM-P2; FES §13.2).
3. No `dark` class exists on the root element and no theme script runs (DM-P2; FES App. E).
4. The contrast script covers the pairs in `accessibility-checklist.md` AX-G-09 (FES §6.3).
5. If dark is confirmed later, DM-P3 and DM-P4 are closed before the first dark story ships (FES ER-19).
