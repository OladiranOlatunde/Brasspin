# Landing page copy proposal

**Status:** draft proposal. Not approved copy. Written against PRD v1.3 (screen S-01, §8.2) and FES-001 v1.1 (§14.2, §16, §18, §19).
**Scope:** words only. No layout, component or colour decisions: those belong to FES-001 and the Designer and Frontend lanes.

## How to read this file

- **Source column.** `FES` rows are existing FES-001 copy, quoted verbatim with the FES ID. Where FES-001 already has the string, FES-001 wins (PRD D-38) and this file does not change it. `Proposal` rows are new copy for the sections FES-001 does not write.
- **Where the words live.** All UI copy lives in `src/content/` keyed by ID (FES-001 CR-10). The content lane cannot edit code. The Frontend lane wires approved strings in. IDs prefixed `land.` follow the FES-001 pattern; new ones are marked *proposal* and need an owner to approve the ID.
- `{{brand}}` is `BRAND.name` from `src/config/brand.ts`. `{{app_origin}}` is `APP_ORIGIN`. `{n}`, `{count}` and `{startups}` are real database values or the line is hidden (FES-001 DR-09).
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure or legal line. It is draft until counsel reviews it.

## Page goals

| Goal | Measure | Source |
|---|---|---|
| A founder starts an offer | Click on "Post an offer" | FES-001 §14.1 |
| A creator opens the board | Click on "Browse offers" | FES-001 §14.2 |
| Nobody feels tricked | Price, limits and "we never hold your money" are readable before the first click | FES-001 §16.1, PRD §9.3.3 |

No conversion target is set here. Targets are hypotheses until the soft-launch gate (FES-001 §16.8).

## Section 1: hero

Two equal doors. Founder first on mobile (FES-001 §14.2).

| ID | Copy | Source |
|---|---|---|
| land.eyebrow | Paid promotion, without the DMs | FES |
| land.h1 | Startups post the offer. Creators apply. Everyone knows the terms. | FES |
| land.sub | Set your pay, deliverables and dates once. Creators who want it apply, and every campaign ends with a receipt you can both stand behind. | FES |
| land.cta.founder | Post an offer | FES |
| land.cta.creator | Browse offers | FES |
| land.founding | {n} of 30 Founding Partner spots left. First listing free. | FES |
| land.proof.live | Live now: {count} paid offers from {startups} startups | FES |
| land.microcopy | No commission. No escrow. No creator fees. | FES (see note 1) |

**Rules (from FES-001 §14.2):**
- `land.founding` and `land.proof.live` show real values or are hidden. Before the first offer is live, `land.proof.live` is hidden.
- Under the doors, one real live offer card. If no offer is live yet, show nothing there. Do not mock one up.

**Note 1: proposed change to `land.microcopy`.** FES-001 §19.4 puts the word "escrow" on the never-say list and says a CI check fails the build on a match, yet `land.microcopy` and §18.6 contain it. The two rules conflict inside FES-001. The proposed copy in this file avoids the word (it appears here only to quote FES-001) and proposes:

| ID | Copy | Source |
|---|---|---|
| land.microcopy (proposed replacement) | No commission in V1. No creator fees. You pay creators directly. | Proposal |

"No commission in V1" follows FES-001 DR-17, which asks for "no commission in V1" rather than an open-ended claim. **[COUNSEL O-21]**. The Designer or founder decides; this file does not edit FES-001.

**Creator line (optional, conditional).** PRD §3.0 gives the creator promise: "Get paid $150–$1,000 to demo AI and SaaS tools. Zero cold DMs." PRD F-06 says the range may show **only while live offers match it**. Use `board.hero.range` ("Offers pay {min} to {max}"), computed from live offers and hidden when fewer than three are live (FES-001 §17.12). Do not print a fixed range on the landing page.

## Section 2: how it works

Three numbered steps, as text. No icon grid (FES-001 DR-08).

| ID | Copy | Source |
|---|---|---|
| land.how.title | How it works | Proposal |
| land.how.1.title | Post one offer | Proposal |
| land.how.1.body | Say what you want made, what you'll pay, and by when. You see the most you could pay before you publish. | Proposal |
| land.how.2.title | Pick who you work with | Proposal |
| land.how.2.body | Creators browse without an account and apply. You accept the ones you want. You both confirm the same locked terms before any work starts. | Proposal |
| land.how.3.title | See what it brought, then pay | Proposal |
| land.how.3.body | The creator's link page counts views, plays and clicks. When the window closes, {{brand}} works out what you owe from your terms. You pay the creator directly and you both confirm it. | Proposal |

Sources: PRD §8.2 steps 6 to 18, US-05, US-07, US-10, US-11. **[COUNSEL O-21]** on the last sentence of `land.how.3.body`.

## Section 3: the receipt

A product shot with one caption.

| ID | Copy | Source |
|---|---|---|
| land.receipt.title | Every campaign ends with a receipt | Proposal |
| land.receipt.body | It lists the deliverables, the results and where each number came from, and shows when the creator confirmed payment. | Proposal |
| rc.limit | This receipt hasn't changed since it was issued. It doesn't prove every claim behind it. | FES |

**Image rule.** Use a real receipt, with the creator's and founder's consent, numbers copied exactly (FES-001 §18.5). Before real receipts exist, either show a product screenshot labelled "Sample receipt" or hide the section. Never show an invented receipt without that label (DR-09).

## Section 4: why this exists

One paragraph. Qualitative, drawn from PRD §2.1. It cites no statistic.

| ID | Copy | Source |
|---|---|---|
| land.why.title | Why this exists | Proposal |
| land.why.body | Founders DM creators and often hear nothing back. Creators get cold DMs with no price and no idea if the startup is real. Terms get lost in chat threads, and afterwards nobody can check what a post actually brought. {{brand}} puts the terms first and keeps one shared record of what happened. | Proposal |

PRD §2.3 and §2.4 cite third-party survey figures. They are **not used** here. FES-001 requires any cited number to be sourced and dated and the PRD marks them as vendor surveys to treat as directional. Add one only after a source audit.

## Section 5: what it costs

Disclosed on the landing page so the paywall is never a surprise (FES-001 §16.1, §14.4).

| ID | Copy | Source |
|---|---|---|
| land.cost.title | What it costs | Proposal |
| land.cost.founding | Your first 30-day listing is free if you're one of the first 30 founders to publish. | Proposal (based on PRD §3.8) |
| land.cost.standard | After that, listings are $39 for 30 days. | Proposal (based on `fo.welcome.cost.standard`) |
| land.cost.rehire | Hiring a creator you've already worked with again is free. | Proposal (based on `pw.faq.a4`) |
| land.cost.trust | You pay creators directly. We never hold your money. | FES (`pw.trust`) |

All four values come from config at render time: C-01 (30), C-02 ($39), C-03 (30 days). Do not type them into the component (AGENTS.md section 4.6). **[COUNSEL O-21]** on `land.cost.trust`. Do not name the checkout provider until written approval is on file (PRD O-20, D-29, FES-001 §16.3).

## Section 6: what we don't do

An honesty block. FES-001 §18.7 asks us to be generous with certainty about what we do and honest about what we don't.

| ID | Copy | Source |
|---|---|---|
| land.limits.title | What we don't do | Proposal |
| land.limits.1 | We don't hold, move or pay out creator money. You pay the creator directly. | Proposal |
| land.limits.2 | We don't mediate disputes. If someone reports a problem, we record it and you sort it out directly. | Proposal (based on E-18, `st.dispute`) |
| land.limits.3 | We can't promise a founder will get applicants or results, or that anyone will pay. | Proposal |
| land.limits.4 | Link page counts are a lower bound. Some browsers limit tracking, so real results can be higher. | Proposal (based on `rc.attrib`, PRD §9.3.1) |

**[COUNSEL O-21]** on all four. PRD §11.5 says the Terms must state that {{brand}} is not a party to deals, does not promise payment, does not mediate disputes, and that records are informational, not legal proof. Counsel should align these lines with the Terms.

## Section 7: for creators

One short block so the second door has a destination. No creator income claims.

| ID | Copy | Source |
|---|---|---|
| land.creators.title | Get paid by startups that want you | FES (`cr.welcome.title`, `board.hero.title`) |
| land.creators.body | Every offer shows the pay, the deliverables and the usage rights before you apply. No guessing, no chasing. | FES (`cr.welcome.body`) |
| land.creators.point1 | See the terms first | FES (`cr.welcome.point1`) |
| land.creators.point2 | No profile to build first | Proposal. PRD US-04: the profile is created at the first application. Replaces FES `cr.welcome.point2` ("Apply in about a minute"), which is a time target, not a measurement |
| land.creators.point3 | Every deal ends with a statement and a receipt | FES (`cr.welcome.point3`) |

## Section 8: FAQ

Four to six items, each under 40 words (FES-001 §16.4). Every answer must be true under PRD definitions.

| ID | Copy | Source |
|---|---|---|
| land.faq.1.q | What if nobody applies? | FES (`pw.faq.q1`) |
| land.faq.1.a | On a paid listing, if no complete application arrives in 30 days, we extend it once, for another 30 days, at no charge. It's an extension, not a refund. The free founding listing isn't extended. | Proposal. Adapts `pw.faq.a1` to PRD §3.8, which limits the extension to paid listings |
| land.faq.2.q | Do you take a cut of what I pay creators? | FES (`pw.faq.q2`) |
| land.faq.2.a | No. You and the creator settle directly. We record the statement and the receipt. **[COUNSEL O-21]** | FES (`pw.faq.a2`) |
| land.faq.3.q | Can I change my offer after publishing? | FES (`pw.faq.q3`) |
| land.faq.3.a | Yes. Changes apply to creators you accept afterwards. Terms you've already accepted stay locked for that deal. | Proposal. Follows PRD EC-06 (see note 2) |
| land.faq.4.q | Do I have to install code? | Proposal |
| land.faq.4.a | No. The creator's link page counts views, plays and clicks with no code on your site. You only need a verified source if you offer a bonus for signups, customers or revenue. | Proposal. PRD US-07, US-01 |
| land.faq.5.q | Do posts have to say they're paid? | Proposal |
| land.faq.5.a | Yes. Every post must clearly say it's paid. The offer builder locks this on. **[DRAFT disclosure language: not reviewed by counsel (O-21).]** | Proposal. PRD §11.5, FES-001 §19.2 |
| land.faq.6.q | What does re-hiring cost? | FES (`pw.faq.q4`) |
| land.faq.6.a | Nothing. Re-hiring a past creator is free. A new public listing is $39. | FES (`pw.faq.a4`) |

**Note 2: `pw.faq.a3` differs from the PRD.** FES-001 `pw.faq.a3` says an offer can be changed "until a creator is accepted". PRD EC-06 says pay on a live offer with active deals can be edited for future acceptances only. The PRD wins on behaviour (D-38), so `land.faq.3.a` follows the PRD. Logged in the PR description.

## Section 9: closing call to action

| ID | Copy | Source |
|---|---|---|
| land.close.title | Ready to post your first offer? | Proposal |
| land.close.cta.founder | Post an offer | FES (`land.cta.founder`) |
| land.close.cta.creator | Browse offers | FES (`land.cta.creator`) |

One ink primary button per viewport (FES-001 DR-23). The wireframe decision belongs to the Designer.

## Section 10: search and share text

| Field | Proposal | Notes |
|---|---|---|
| Page title | {{brand}}: paid creator offers with clear terms | Keep under about 60 characters |
| Meta description | Startups post structured paid offers. Creators apply and see the pay first. Every campaign ends with a receipt. No commission in V1. | Keep under about 155 characters |
| Social card text | Post the offer. Pick the creator. Know the number. | FES-001 §18.6 |

## Not on this page

- Testimonials, customer logos, "as seen in", user counts, offer counts or creator counts that are not live database values. None exist yet.
- Any claim about speed. "About 3 minutes to publish" (FES-001 `fo.welcome.body`) and "Apply in about a minute" (`cr.welcome.point2`) are UI copy shown after sign-in. They are targets (PRD H1, §3.3), not measurements, so they are not used on the public page. Revisit when F-42 time-to-value data exists.
- Competitor comparisons.
- Founding Partner perks beyond the badge and the free first listing (see `founding-30-offer.md`).
- Any claim that Polar approved the model (PRD O-18, O-20).

## Claims register

| Claim | Source | Status |
|---|---|---|
| First listing free for the first 30 founders to publish | PRD §3.8, D-04, C-01 | approved decision |
| $39 for 30 days | PRD §3.8, D-03, C-02, C-03 | approved decision |
| Re-hire is free | PRD D-07 | approved decision |
| You pay creators directly; no commission in V1 | PRD K3, D-02, D-03 | approved decision |
| Extension on paid listings with no applications | PRD §3.8, US-15, C-04 | requirement |
| Creators browse without an account | PRD US-03 | requirement |
| Both sides confirm the same locked terms | PRD F-47, D-31 | approved decision |
| We don't mediate disputes | PRD US-11, §11.5 | requirement |
| Link page counts are a lower bound | PRD §9.3.1 | requirement |
| Posts must say they're paid | PRD §11.5 | requirement; wording draft until counsel review |
| Every number shows where it came from | PRD §9.3 | requirement |

## Open items

1. **`land.microcopy` and the word "escrow"** (Note 1). Decide: keep the FES string and exempt it from the CI grep, or adopt the proposed replacement and update FES-001 through change control (PRD §1.5).
2. **`pw.faq.a3` versus PRD EC-06** (Note 2).
3. **Checkout provider name.** Hidden until written approval (O-18, O-20).
4. **Real receipt or sample image** for Section 3 before launch.
5. **Counsel review** of every **[COUNSEL O-21]** line and of the Terms and Privacy links in the footer (O-9).
