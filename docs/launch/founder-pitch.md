# Founder pitch

> **SUPERSEDED on 7 December 2026.** This document describes the old "first 30 founders get their first listing free, then $39 per listing" model. The founder replaced it on 5 and 7 December with invite-first deals and two passes (Campaign Pass $49, Founding Annual Pass $199, up to 30 deals, 20 founder seats). Do not use any line below in copy or outreach. Current copy: `docs/launch/pass-offer.md` and `docs/launch/outreach-passes.md`. Kept for the record only; nothing was deleted.

**Status:** draft proposal. Not approved copy. Written against PRD v1.3 and FES-001 v1.1.
**Audience:** indie SaaS, AI and developer-tool founders (PRD persona P1).
**Lane:** content. Owner of the words, not of the facts: every fact below traces to the PRD or FES-001 and is listed in the claims register at the end.

## Conventions used in this file

- `{{brand}}` stands for `BRAND.name` in `src/config/brand.ts`. Do not replace it with a literal name (AGENTS.md, brand name rule). The name is still pending domain and trademark clearance (PRD D-14, O-4, O-22).
- `{{app_origin}}` stands for `APP_ORIGIN`. No domain is hard-coded.
- `{n}` is a real number from the database, or the line is hidden. Never fill it with an estimate (FES-001 DR-09).
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure or legal statement. It stays draft until counsel reviews it. Do not publish a line carrying this mark as final.
- Claim tags follow AGENTS.md section 2: *approved decision*, *requirement*, *proposal*, *open decision*.

## What this pitch must do

The founder's fear is wasted money and wasted time (PRD P1). The pitch names that fear, then answers it with a fact the product actually delivers. It never promises applicants, results or return on spend.

One-line promise (FES-001 §18.2, approved wording):
> Post your offer. Know what you'll pay. See what it brought.

## One-liners

Use one. These come from the FES-001 §18.6 messaging bank or the PRD §3.0 positioning, so they are already approved wording.

1. Post the offer. Pick the creator. Know the number.
2. Stop DMing. Start with terms.
3. Pay for what happened, with a receipt to show for it.
4. Launch a creator campaign without sending a single DM, and see what it produced. (PRD §3.0 positioning for founders)

## The 30-second version

> {{brand}} is a board for paid creator promotion. You post one offer: what you want made, what you'll pay, and by when. Creators browse it without an account and apply. When you accept someone, you both confirm the same locked terms.
>
> The creator shares a link page that counts views, demo plays, code copies and clicks, so you see the funnel before you install anything. When the measurement window closes, {{brand}} works out what you owe from the terms you set. You pay the creator directly, mark it paid, they confirm, and you both get a receipt.
>
> No commission in V1, and {{brand}} never holds your money. If you're one of the first 30 founders to publish, your first 30-day listing is free. After that it's $39 for each 30-day listing.

**[COUNSEL O-21]** applies to "never holds your money" and the price sentence.

## The 2-minute version

Read it in this order. Each block answers one question a founder asks before paying (PRD §2.3).

**1. The problem, in their words.**
You DM creators and often hear nothing. The ones who answer ask what you want, what you pay and what they can say. Terms end up in a chat thread. Afterwards you cannot tell what a post actually brought you.

**2. What it is.**
A self-service offer board with a shared deal record. You publish a structured offer with the pay shown first. Creators choose. There is no matching service and nobody chasing for you: timers do that.

**3. How a deal runs.**

1. You publish an offer: product, goal, deliverables and dates, pay, usage rights, what to show and what to avoid.
2. Creators apply with an angle. You accept the ones you want. Each accepted creator gets a deal.
3. Both sides confirm the same frozen terms before work starts. If the creator doesn't confirm within 72 hours, the spot reopens.
4. The creator posts and pastes the link. Their link page counts views, plays, code copies and outbound clicks.
5. When the window closes, {{brand}} calculates the statement from the agreed terms and the counted results. The same statement goes to both of you.
6. You pay the creator directly, in the way you agreed, and mark it paid. The creator confirms or reports a problem. A confirmed deal produces a receipt.

**4. What you control.**
You set the pay, the cap and the measurement window. The builder states the most you can pay in plain words before you publish. A bonus can be tied to verified results. The base pay for the agreed work is not tied to views.

**5. What it costs.**
Your first 30-day listing is free if you are one of the first 30 founders to publish. After that, $39 for each 30-day listing. Re-hiring a creator you already worked with is free. There is no commission in V1 and no fee charged to creators. See `founding-30-offer.md` for the exact terms.

**6. What we do not do.**
We do not hold, move or pay out creator money. You pay the creator directly. We do not mediate a dispute: we record it, and you sort it out directly. We cannot promise that an offer gets applicants or that a campaign produces customers. **[COUNSEL O-21]**

**7. How honest the numbers are.**
Every number shows where it came from. Link page counts are a lower bound. Some browsers limit tracking, so real results can be higher. Numbers a creator types in are labelled creator-reported and do not count toward customer or revenue bonuses.

**8. The next step.**
Post an offer. Or, if we pre-filled one for your product, open your draft and publish it.

## Objections and answers

Answers use only PRD facts. Where the honest answer is "we can't promise that", the pitch says so.

| Objection | Answer | Source |
|---|---|---|
| "Will anyone apply?" | We can't promise it. Creators browse the public board without an account, and your offer shows pay and terms up front, so the people who apply already know the deal. On a paid listing, if no complete application arrives in 30 days, the listing is extended once by 30 days at no charge. That is an extension, not a refund, and it does not apply to the free founding listing. | PRD §3.8, US-15 |
| "What if the creator takes the money and vanishes?" | You pay the creator directly, after the statement, not up front through {{brand}}. If a creator doesn't confirm terms in 72 hours, the spot reopens. A late deliverable gets a 3-day grace period, and a deal lapses 7 days after the due date without you doing anything. **[COUNSEL O-21]** | PRD US-05, US-13, C-08, C-09, C-53 |
| "Do I have to install code?" | No. The link page shows views, plays, code copies and clicks with no code on your site. A pixel, signed server events or a read-only Stripe connection are optional, and you only need one if you offer a bonus for signups, customers or revenue. | PRD US-07, US-08 |
| "Will I pay for vanity views?" | The base is the most you owe unless results you set as bonus targets are met. Customer and revenue bonuses count only verified data. The builder shows "the most you can pay" before you publish. | PRD §7.5, D-17, US-01 |
| "Can the creator inflate the numbers?" | Numbers a creator reports are labelled creator-reported, you decide whether they count, and they never count toward customer or revenue bonuses. Integrity rules exclude bot clicks, test events and self-referrals. | PRD US-09, IR-01 to IR-22, IR-21 |
| "Do you take a cut?" | No commission in V1. **[COUNSEL O-21]** | PRD §3.8, D-03 |
| "Do you hold the money?" | No. You pay the creator directly. We record the handshake: you mark it paid, the creator confirms it. **[COUNSEL O-21]** | PRD K3, US-11 |
| "What if we disagree about the amount?" | Both of you see the same itemised statement and an event log. You can revise a statement once, with a reason. The creator can confirm it or report a problem. We don't mediate: we record the result. | PRD US-10, US-11 |
| "Is the creator real?" | A handle can be verified (YouTube by a code in the channel description). Handles on other platforms are labelled self-reported. | PRD F-09 |
| "What does disclosure mean for me?" | Every post must say it's paid. The builder locks this on. **[COUNSEL O-21: disclosure language is draft until counsel reviews it.]** | PRD §11.5, FES-001 §19 |

## What to show when pitching

- **A real live offer page**, once one exists. Do not show a mock-up as if it were live (FES-001 DR-07, DR-09).
- **A pre-filled draft** for the founder's own product, when pitching a seeded founder (PRD §7.9). This is the strongest proof: it shows their product on the board.
- **A link page preview** (`/try/preview`). It carries a "Sample" ribbon and records nothing (PRD §7.4.7). Say it is a sample.
- **No receipts, case studies, testimonials or customer logos yet.** None exist. Add them only after real deals complete, with consent, and with numbers copied exactly from the receipt (PRD §3.11, FES-001 §18.5).

## Do not say

- Anything implying {{brand}} holds, secures, backs or sends creator money.
- Any promise of results, applicants, customers or return on spend.
- "Verified" without naming what was verified and by which method.
- Competitor price comparisons. No dated, cited source is on file (FES-001 §16.3, §19.4).
- Marketing adjectives banned by FES-001 DR-12, and every word on the never-say list in FES-001 §19.4 and AGENTS.md section 5.
- The Polar name near the $39 price until written approval is on file (PRD O-20). Say "secure checkout".

## Claims register

| Claim in this file | Source | Status |
|---|---|---|
| Creators browse without an account | PRD US-03 | requirement |
| Both sides confirm the same frozen terms; 72 hours to confirm | PRD US-05, F-47, C-53 | approved decision (D-31) |
| Link page counts views, plays, code copies, outbound clicks | PRD §7.4.3 | requirement |
| Statement calculated from agreed terms, same for both parties | PRD US-10 | requirement |
| Founder pays directly; founder marks paid; creator confirms | PRD US-11, K3 | approved decision (D-02) |
| No commission in V1 | PRD §3.8, D-03 | approved decision |
| First 30 founders to publish: first 30-day listing free | PRD §3.8, D-04, C-01 | approved decision |
| $39 per 30-day listing | PRD §3.8, D-03, C-02, C-03 | approved decision; price validated at Gates A and C (D-33) |
| Re-hiring a past creator is free | PRD D-07 | approved decision |
| Extension on a paid listing with no applications, once, 30 days | PRD §3.8, US-15, C-04 | requirement |
| Customer and revenue bonuses count only verified data | PRD D-17 | approved decision |
| Link page counts are a lower bound | PRD §9.3.1 | requirement |
| "About 3 minutes to publish" is **not used** in this file | PRD H1 is a target, not a measurement | unverified assumption |

## Open items for the founder

1. **Whether this pitch may go to founders outside the 15 seeded targets.** PRD §7.9 calls seeded claim-and-publish "the only permitted manual outreach in V1", while PRD §3.11 and FES-001 §18.4 describe founder-led community outreach. Until you decide, treat this pitch as for the 15 seeded targets and for inbound conversations. (PRD conflict: logged in the PR description.)
2. **Paid checkout availability.** The $39 line is a locked decision, but paid checkout is a launch blocker until written Polar approval is on file (PRD D-29, O-18). Confirm status before presenting "$39" as something a founder can pay today.
3. **Counsel review (O-21, O-9)** of every line marked above.
