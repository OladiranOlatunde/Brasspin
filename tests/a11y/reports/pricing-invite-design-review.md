# QA design review: pricing page, invite page, founder invite screen

Reviewer: QA/Security. Date: 5 Dec 2026. Reviewed against: `docs/design/pricing-and-invite.md` (Designer spec, PR #119), ADR-034, ADR-035, ADR-036 (all proposed), `AGENTS.md` sections 4, 5, 8, 11, `src/styles/tokens.css`.

## Verdict

| Surface | Verdict | Why |
|---|---|---|
| Pricing page `/pricing` | **NOT REVIEWABLE as built. Spec: BLOCK on S1, S3, S4** | No pricing page exists on `main` or any open branch. The only nearby UI, the paywall in PR #95, contradicts founder decision 4 (finding I1). |
| Invite page `/invite/[token]` | **NOT REVIEWABLE as built. Spec: BLOCK on S2, S5** | No invite page exists. `src/app/(app)/creator/invitations/[inviteId]` on PR #103 is the rebook screen, a different flow. |
| Founder invite screen | **NOT REVIEWABLE as built. Spec: APPROVE WITH CHANGES (C1)** | No screen exists. |

A review of rendered keyboard behaviour, screen-reader output, mobile layout and focus order is **not possible yet**, because nothing is rendered. Everything below is from the spec, the ADRs and measured tokens. Nothing here is a sign-off on a built screen.

## What was measured, and how

- **Contrast**: 16 token pairs the spec relies on, in both themes (32 checks, plus 2 supporting checks), computed from `tokens.css` and kept as a test (`tests/a11y/pricing-invite-contrast.test.ts`). Dark-theme tints are `color-mix(in oklch, ...)`; they are resolved the same way a browser does. The resolution was checked against Chromium: dark `brand-tint` is `oklch(0.2913 0.02454 69.6)` in both. Result: 33 pass, 1 fails and is pinned as an expected failure (S8).
- **Per-deal arithmetic**: recomputed with integers from the prices in the spec (4900 and 19900 cents).
- **Copy rules**: all 28 copy rows in spec section 7 and the whole document scanned for the banned list, exclamation marks, hype words and sentence case.
- **Not done**: no rendered page, no axe, no Lighthouse, no VoiceOver or NVDA, no phone, no usability test. The spec's own acceptance list (section 8) is the checklist for when a build exists.

## Findings, ranked

### Blocking (the spec contradicts an ADR or itself on money, consent or naming)

**S1. Per-deal rounding disagrees.** Spec section 3: Campaign examples "$16.33 (rounded)". ADR-035 2.4: per-deal figures round **up** to the next cent and carry the word "about", giving $16.34. Evidence: 4900/3 = 16.3333; nearest is 16.33, ceiling is 16.34. The spec's `pricing.campaign.math` and `pricing.annual.math` also drop "about". Founder decision 5 asks for honest per-deal maths. Needs one rule, owned by Backend's `src/lib/money.ts`, with "about" shown for every inexact figure. Exact figures (1, 2, 4, 5 deals; annual at 5 and 20 deals) need no "about".

**S2. Does the invite page show a masked email?** ADR-034 section 2.4 step 2 shows "We sent a sign-in link to j***@example.com" to a visitor who is not signed in. Spec section 5 says do not expose the recipient email to an unauthenticated token holder, "masked hint only if approved". Needs a decision (related to OQ-65). Either answer is testable; both cannot ship.

**S3. Constant names differ between the spec and the ADR.** Spec: `FOUNDING_ANNUAL_PASS_PRICE_CENTS`, `FOUNDING_ANNUAL_PASS_SEAT_LIMIT`, `FOUNDING_ANNUAL_PASS_MONTHS`. ADR-035: `FOUNDING_ANNUAL_PRICE_CENTS`, `FOUNDING_ANNUAL_SEATS`, `FOUNDING_ANNUAL_MONTHS`. `AGENTS.md` section 9 requires names to match across layers. Pick one before Backend writes `src/config/constants.ts`; the QA matrix imports them.

**S4. "Unlimited active deals" is not the whole truth.** ADR-035 2.5: the per-offer slot cap still applies. Evidence: `MAX_SLOTS_PER_OFFER = 10` in `src/config/constants.ts:14`. The spec says "no invented cap" and lists no such limit on the card. A founder who reads "unlimited" and plans 15 creators on one offer will be refused. Honest copy needs one limitation line (for example, "Each offer holds up to 10 creators").

**S5. Accept comes before the material terms.** The wireframe collapses full terms (bonus thresholds, caps, cancellation) behind "Read full terms" with Accept as the primary button below it. R22's separate 72-hour confirmation limits the harm, but the page never says so. Add one sentence before the button, such as "Accepting doesn't start work. You'll confirm the full terms next." Without it the page reads as final consent to terms the creator has not opened. This is the strongest dark-pattern risk in the set.

### Should fix

**S6. Two different claims share one word.** The built creator screen labels YouTube **view counts** "Verified by YouTube" (US-09). The Designer's `evidence.youtube.verified` is "Live post checked via YouTube API" and claims **liveness only**. Founder decision 3 is about liveness. Founder to say which claim the product makes; see PR #121.

**S7. The copy gate rejects the word "refunded".** `src/components/copy/copy.test.ts` uses substring matching (`expect(lower).not.toContain("funded")`), and `"refunded"` contains `funded`. ADR-035 has a refund path, so pass-status copy such as "refunded" is certain to appear and will fail CI for a reason unrelated to the banned claim "funded". Not changed here, because loosening a gate is not QA's call alone. Proposed fix: whole-word matching for single-word entries, with a test that "funded" still fails and "refunded" passes.

**S8. Dark theme: the radio ring on the selected card is 2.89:1.** `field-edge` on `brand-tint` in dark mode is below the 3:1 WCAG 1.4.11 needs. Light passes. The selected card should draw its ring with `brand` in dark mode, or the dark `field-edge` should be lightened (Designer's call). Pinned as an expected failure in the contrast test.

**S9. Ambiguous money sentence.** Founder screen lead: "They'll see the work and pay before deciding." The email preheader: "Review the work and pay before you decide." Both can read as the creator paying. The invite page says the opposite ("You pay nothing to accept"). Rewrite, for example: "They'll see the work and the pay before deciding."

### Confirmed good (checked, no action)

- Arithmetic is right: $49.00, $24.50, $16.33 (see S1), $12.25, $9.80; annual $39.80 at 5 deals and $9.95 at 20; five Campaign Passes $245.00 against $199.00 is $46.00 lower. The annual pass becomes cheaper per deal than a full Campaign Pass from 21 deals.
- No banned claim in the spec copy. (The scan flagged `funded` only inside "Refunded", a substring match; see S7.) No exclamation mark, no hype word; the sentence-case hits are product names and multi-sentence strings.
- Contrast: ink-soft on paper and sunken, ink on the selected tint, brand links on sunken, the focus ring on all four surfaces, and the status icons on their tints all pass in both themes (test file lists each pair).
- The state tables cover loading, empty, error, offline, permission-denied and success for all three surfaces, as `AGENTS.md` section 8 requires. No countdown, no preselected radio, no "most popular", no timer. Keyboard and label requirements (fieldset and legend, linked errors, focus on first invalid field, 44px targets, Escape and focus return on dialogs) are specified.

### Implementation issues found in the one nearby screen

**I1. The paywall (PR #95) contradicts founder decision 4.** `src/components/flows/paywall/paywall.tsx` shows "$0 · a $39 value", "Your first 30-day listing is on us", "{n} of 30 founding spots left", and the 30-day extension policy. Prices and the founder count are literals (AGENTS 4.6 requires config) and the copy is inline, not in `/content`. ADR-035 already says #95 needs rework. It should not merge as the pricing UI.

### Smaller points for the Designer

- C1. The founder screen offers "Send again" on delivery failure and "Send a new link" on expiry; the spec should say which of the two mints a new token (ADR-034: only resend does) so the button labels do not promise something the backend will refuse.
- The spec is silent on dark mode for these screens; S8 shows it matters.

## Unverified

Everything about rendered behaviour, assistive technology, 320px reflow, 400% zoom, the 30-second accept target and the five-creator phone test (spec section 8). Seller identity, refund terms and tax lines are counsel items (O-21) and were not judged.
