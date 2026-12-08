# Offer for the first 30 founders

> **SUPERSEDED on 7 December 2026.** This document describes the old "first 30 founders get their first listing free, then $39 per listing" model. The founder replaced it on 5 and 7 December with invite-first deals and two passes (Campaign Pass $49, Founding Annual Pass $199, up to 30 deals, 20 founder seats). Do not use any line below in copy or outreach. Current copy: `docs/launch/pass-offer.md` and `docs/launch/outreach-passes.md`. Kept for the record only; nothing was deleted.

**Status:** draft proposal. Not approved copy. Written against PRD v1.3 (§3.8, US-02, §7.9, §10.3) and FES-001 v1.1 (§16).
**One sentence:** the first 30 founders to publish get their first 30-day listing free and a Founding Partner badge. Every listing after that is $39 for 30 days.

## Conventions used in this file

- `{{brand}}` is `BRAND.name` in `src/config/brand.ts`. Never replace it with a literal name.
- `{n}` is the real remaining count from the database, or the line is hidden.
- Numbers (30 spots, $39, 30 days, 10 creators, 14 days) come from config (C-01, C-02, C-03, C-14, C-44). If config changes, this copy changes with it.
- **[COUNSEL O-21]** marks a money, payment, tax or legal line. It stays draft until counsel reviews it. Terms of Service wording is separate and also awaits counsel (O-9).

## The offer in plain words

Use this as the master text. Shorter versions below are cut from it.

> **Founding Partner: first 30-day listing free.**
>
> If you're one of the first 30 founders to publish an offer on {{brand}}, your first listing is free. It stays live for 30 days. You get a Founding Partner badge on your offer. No card needed.
>
> After that, every new public listing is $39 for 30 days. Hiring a creator you've already worked with again is free.
>
> There's no commission in V1. You pay creators directly, and we never hold your money.

**[COUNSEL O-21]** on the last sentence.

## What the founder gets

| What | Detail | Source |
|---|---|---|
| A free first listing | One public listing, live for 30 days, at no cost. No card needed | PRD §3.8, D-04, US-02; FES-001 `pw.founding.list.3` |
| A Founding Partner badge | Shown on the offer. A badge only | PRD §3.8; FES-001 §16.3 |
| Everything in a standard listing | Shown to every creator on the board; hire up to 10 creators, each paid separately; terms, link page, tracking and receipts included | FES-001 `pw.list.1` to `pw.list.3`, `pw.founding.list.2`; PRD C-14 |
| A real counter | "{n} of 30 founding spots left", a live database count | PRD US-02, FES-001 §16.2 |

## The rules

| Rule | Detail | Source |
|---|---|---|
| Who counts | The first 30 founders to **publish**. Signing up does not take a spot. Publishing does | PRD §3.8, US-02 |
| One spot per founder | The spot covers the founder's first offer only. A second offer goes to the $39 checkout | PRD US-01 edge case, US-02 |
| Length | 30 days from when the offer goes live | PRD C-03 |
| No card | A founding listing needs no card and no checkout | PRD US-02 |
| The last spot | Claimed with a database counter. If two founders race for spot 30, the loser sees the standard checkout | PRD US-02 edge case |
| Seeded drafts | If we pre-filled an offer for a founder, a founding spot is reserved for them for 14 days. Unclaimed drafts are deleted after 14 days | PRD §7.9, C-44 |
| No end date | The offer ends when 30 founders have published. No deadline is set, so none is stated | PRD §3.8 |

## After the free listing

| What | Detail | Source |
|---|---|---|
| New public listing | $39 for 30 days, paid by the founder at a hosted checkout | PRD §3.8, D-03, C-02 |
| Re-hiring a creator | Free. A direct, private deal, not a public listing | PRD D-07, US-14 |
| Zero-applicant extension | On a **paid** listing only: if no complete application arrives in 30 days, it is extended once by 30 days at no charge. It is an extension, not a refund | PRD §3.8, US-15, C-04; FES-001 `pw.ext.note` |
| Tax and currency | Shown in USD. Tax and any currency display are handled at the hosted checkout. Copy never says "no tax" | FES-001 §16.6 **[COUNSEL O-21]** |

The free founding listing does **not** carry the zero-applicant extension. PRD §3.8 and US-15 limit it to paid listings. Do not promise it in founding-cohort copy.

## What the founding spot does not include

FES-001 §16.3 says: do not imply lifetime benefits, discounts or priority. Do not write or say any of these:

- A discount on later listings.
- Free listings beyond the first.
- Priority placement on the board.
- A permanent or lifetime status.
- Free re-posts of the same offer.

**Conflict to resolve.** PRD Appendix C item O-15 sets a default of "a badge and priority in the digest". FES-001 §16.3 says not to imply priority. This copy follows FES-001 and promises the badge only. If the founder confirms priority in the creator digest, add one line after the founder approves it. Logged in the PR description.

## Ready-to-use versions

### Short (DM, bio, one line)

> First 30-day listing free for the first 30 founders to publish. $39 for 30 days after that.

### Standard (landing page, email body, offer card)

> Your first 30-day listing is free if you're one of the first 30 founders to publish. You get a Founding Partner badge, and you don't need a card. After that, listings are $39 for 30 days. Hiring a creator you've already worked with again is free.

### Seeded founder (claim-and-publish email, one paragraph)

Use only for the founders on the seeded list (PRD §7.9). The email must say why they are receiving it and offer a one-click "don't contact me" (PRD E-25, R25).

> We pre-filled an offer for {product} so you can see how it would look to creators. It's a draft. Nobody can see it until you publish. If you publish within 14 days, your first 30-day listing is free and your Founding Partner spot is held for you. After that, listings are $39 for 30 days.

### In the product (paywall, state A)

These strings already exist in FES-001 §16.4. They are listed so the offer copy and the paywall never drift.

| ID | Copy |
|---|---|
| pw.founding.title | You're a Founding Partner |
| pw.founding.value | $0 · a $39 value |
| pw.founding.sub | Your first 30-day listing is on us. |
| pw.founding.list.1 | A Founding Partner badge on your offer |
| pw.founding.list.2 | Everything in a standard listing |
| pw.founding.list.3 | No card needed |
| pw.founding.counter | {n} of 30 founding spots left |
| pw.cta.free | Claim your free spot and publish |

## Say and don't say

| Say | Don't say | Why |
|---|---|---|
| first 30-day listing free | free forever, always free, free for life | Only the first listing is free. These phrases are on the never-say list (FES-001 §19.4, DR-17) |
| {n} of 30 spots left | "filling fast", "last chance", a countdown | Real counter only. No fake scarcity (FES-001 §16.7) |
| No commission in V1 | No commission, ever | Do not make an open-ended claim (DR-17) |
| You pay creators directly | We pay creators; secure your funds; funded | Brasspin never holds, moves or pays creator money (K3) |
| Founding Partner badge | Founding Partner perks, benefits, status | The only promised perk is the badge and the free first listing |
| secure checkout | the checkout provider's name | Not until written approval is on file (O-18, O-20, D-29) |

## Dependencies before this goes public

1. **Paid checkout approval.** Polar's written approval of the exact model is a launch blocker for paid checkout (PRD D-29, R28, O-18). If it is not in hand, PRD R28 says to ship founding-cohort listings and hold paid ones. In that case the "$39 after that" sentence describes a model that is not purchasable yet. Do not present it as available. Founder decides the wording.
2. **Counsel review (O-21, O-9)** of every **[COUNSEL O-21]** line and of the Terms that govern the offer.
3. **Real counter.** The `{n}` value needs the founding-slot count (US-02). Until it exists in the product, off-platform messages should not quote a number.
4. **Launch-announcement gate.** Public announcement waits for at least 10 genuine Founding Partner offers live, the pixel and server-event path verified on a live external domain, and the checkout path approved (PRD §14.3). Seeded outreach does not.

## Claims register

| Claim | Source | Status |
|---|---|---|
| First 30 founders to publish get the first 30-day listing free | PRD §3.8, D-04, C-01 | approved decision |
| Founding Partner badge | PRD §3.8, US-02 | approved decision |
| $39 for 30 days after that | PRD §3.8, D-03, C-02, C-03 | approved decision; validated at Gates A and C (D-33) |
| Re-hire is free | PRD D-07 | approved decision |
| No commission in V1 | PRD D-03, K3 | approved decision |
| You pay creators directly | PRD K3, D-02 | approved decision |
| No card for the founding listing | PRD US-02 | requirement |
| Spot reserved 14 days for a seeded founder | PRD §7.9, C-44 | requirement |
| Extension only on paid listings | PRD §3.8, US-15 | requirement |
| Priority in the digest | PRD O-15 default | open decision. Not promised |

## Open items for the founder

1. **Priority in the creator digest** (O-15 versus FES-001 §16.3). Pick one. This copy assumes badge only.
2. **What to say if paid checkout is not approved by launch** (dependency 1).
3. **Whether to name an end date.** The PRD sets none. This copy states none.
