# Founder outreach: three message variants

> **SUPERSEDED on 7 December 2026.** This document describes the old "first 30 founders get their first listing free, then $39 per listing" model. The founder replaced it on 5 and 7 December with invite-first deals and two passes (Campaign Pass $49, Founding Annual Pass $199, up to 30 deals, 20 founder seats). Do not use any line below in copy or outreach. Current copy: `docs/launch/pass-offer.md` and `docs/launch/outreach-passes.md`. Kept for the record only; nothing was deleted.

**Status:** draft proposal. Not approved copy. Written against PRD v1.3 (§3.8, §3.11, §7.9, US-02, R25) and FES-001 v1.1 (§3, §16, §18, §19).
**For:** the founder to send by hand. Nothing here is automated, scheduled or sent by any tool.
**Segments:** indie SaaS founders, AI-tool founders, developer-tool founders (PRD persona P1).

## Conventions used in this file

- `{{brand}}` is `BRAND.name` in `src/config/brand.ts`. Replace it with the live name at send time. Do not paste a name into this file. The name is still pending domain and trademark clearance (PRD D-14, O-4, O-22).
- `{{app_origin}}` is `APP_ORIGIN`. Links come from there.
- `{first_name}`, `{product}`, `{sender_name}`, `{reason}`, `{claim_link}`, `{offer_link}` are filled by hand for each person.
- `[VERIFY: F-xx]` means the sentence describes a capability the PRD specifies but that may not be live on the day you send. See "Before you send".
- **[COUNSEL O-21]** marks a money, payment, tax, disclosure, privacy or legal line. It stays draft until counsel reviews it.

## Before you send

Work through this list for every message. If any answer is no, do not send.

1. **Is the recipient on the approved list?** PRD §7.9 calls seeded claim-and-publish "the only permitted manual outreach in V1" and limits it to about 15 target founders. PRD §3.11 and FES-001 §18.4 describe wider founder-led outreach. These conflict. Until the founder decides, send only to the seeded list. (Open decision 1.)
2. **Is `{reason}` true and specific to this person?** For example, they shipped something recently, or their product is a fit for a creator demo. If you cannot write it honestly, do not send.
3. **Is every `[VERIFY]` line live?** The repo status is unknown until verified (AGENTS.md section 2). Open the product, or `docs/STATUS.md` if it exists, and confirm each named capability works in production. Delete any sentence that does not.
4. **Is paid checkout approved?** The $39 price is locked (PRD D-03), but paid checkout is a launch blocker until written approval is on file (D-29, O-18). If it is not, delete the sentence that gives the $39 price, or say it is not open yet. Never name the checkout provider (O-20).
5. **Is there a real founding counter?** Quote "{n} of 30 spots left" only from the live count. Otherwise leave it out.
6. **Does the message say who you are, why you are writing, and how to stop hearing from you?** All three variants do. Keep that line. Record anyone who opts out and do not contact them again. **[COUNSEL O-9]** Sender identity, postal address and opt-out rules for cold email and DMs (US and EU) have not been reviewed by counsel. PRD §11.5 flags data protection for counsel.
7. **One message per person.** PRD R25 sets the mitigation for seeded outreach as "one email, clear reason, one-click opt-out". No follow-up copy is written. Whether a follow-up is allowed is open decision 2.
8. **No Brasspin numbers.** No counts of founders, creators, offers or deals, no results, no testimonials. None exist yet.

## What all three variants say, and do not say

**They say:** you post a structured offer; creators apply without DMs; both sides confirm the same locked terms; you see the most you could pay; you pay the creator directly; no commission in V1; first 30 founders to publish get their first 30-day listing free; after that $39 for 30 days.

**They never say:** that {{brand}} holds, secures or sends money; anything about results, applicants or return on spend; that creators are waiting or signed up; "verified" without naming the method; a competitor comparison; a speed claim such as "about 3 minutes" (a target in PRD H1, not a measurement); any word on the never-say list (FES-001 §19.4, AGENTS.md section 5).

## Variant A: indie SaaS founder

**Angle.** Small budget, fear of wasting it (PRD P1). Lead with control over the maximum spend and a measured result. Do not mention budgets as a fact about them.

**Subject lines (pick one, under 90 characters):**
- Creator promotion for {product}, with the terms up front
- A paid creator offer for {product}, without the DMs

**Message**

> Hi {first_name},
>
> I'm {sender_name}. I'm building {{brand}}, a board where startups post paid offers for creators: what you want made, what you'll pay and by when. Creators apply and you pick. No DMs.
>
> I'm writing because {reason}.
>
> If you're watching a small budget, three things matter:
>
> - You see the most you could pay before you publish.
> - The creator's link page counts views, plays and clicks before you install anything. [VERIFY: F-13]
> - You pay the creator directly, after a statement worked out from your terms. We don't hold the money, and there's no commission in V1. **[COUNSEL O-21]**
>
> Your first 30-day listing is free if you're one of the first 30 founders to publish. After that it's $39 for 30 days.
>
> Want me to send you the offer page? If you'd rather not hear from me, say so and I won't write again.
>
> {sender_name}

**Short DM (one screen)**

> Hi {first_name}, I'm {sender_name}, building {{brand}}: startups post a paid offer, creators apply, you see the most you could pay up front and pay the creator directly. First 30-day listing free for the first 30 founders to publish. Want the details? Say stop and I won't message again.

## Variant B: AI-tool founder

**Angle.** An AI product is hard to explain without seeing it, and founders worry about creators overclaiming. Lead with the "show the product" brief and the limits the founder can set. Use only the offer-builder fields the PRD specifies.

**Subject lines:**
- A paid offer for creators to demo {product}
- Creators who demo {product}, on your terms

**Message**

> Hi {first_name},
>
> I'm {sender_name}. I'm building {{brand}}, a board where startups post paid offers for creators. For an AI product, the offer is where you say what must be shown and what must not be claimed.
>
> I'm writing because {reason}.
>
> In the offer you set:
>
> - What the content must show, and an option to show the product in the first 15 seconds.
> - What it must avoid, plus known limitations creators must not misrepresent.
> - The pay, the cap and the usage rights, with the most you could pay stated before you publish.
>
> Every post must say it's paid. **[DRAFT disclosure language: not reviewed by counsel (O-21).]** Creators confirm the same locked terms before work starts. You pay them directly. We don't hold the money, and there's no commission in V1. **[COUNSEL O-21]**
>
> Your first 30-day listing is free if you're one of the first 30 founders to publish. After that it's $39 for 30 days.
>
> Want me to send the offer page? If you'd rather not hear from me, say so and I won't write again.
>
> {sender_name}

**Short DM**

> Hi {first_name}, I'm {sender_name}, building {{brand}}: you post a paid offer for creators to demo {product}, set what they must show and must not claim, and see the most you could pay before you publish. First 30-day listing free for the first 30 founders to publish. Want the details? Say stop and I won't message again.

## Variant C: developer-tool founder

**Angle.** Developers distrust screenshots and black boxes. Lead with how results are counted and that creator-typed numbers cannot raise a bonus. Mention only measurement paths the PRD specifies.

**Subject lines:**
- Paying creators for {product} signups, counted from your backend
- A creator offer for {product} where results are counted, not claimed

**Message**

> Hi {first_name},
>
> I'm {sender_name}. I'm building {{brand}}, a board where startups post paid offers for creators, with the pay terms written as structured fields instead of a chat thread.
>
> I'm writing because {reason}.
>
> Here is how results are counted:
>
> - The creator's link page counts views, plays, code copies and outbound clicks, labelled as link-page counts. They are a lower bound. [VERIFY: F-13]
> - If you offer a bonus for signups, customers or revenue, it counts only data from a verified source: signed server events from your backend, or a read-only Stripe connection. [VERIFY: F-14, F-24]
> - Numbers a creator types in are labelled creator-reported and never count toward those bonuses.
> - The statement is calculated from the locked terms and the counted results. The same inputs give the same lines and total, and both sides can see an event log that lists what was counted and why anything wasn't. [VERIFY: F-17, F-46]
>
> You pay the creator directly. We don't hold the money, and there's no commission in V1. **[COUNSEL O-21]** Your first 30-day listing is free if you're one of the first 30 founders to publish. After that it's $39 for 30 days.
>
> Want me to send the offer page? If you'd rather not hear from me, say so and I won't write again.
>
> {sender_name}

**Short DM**

> Hi {first_name}, I'm {sender_name}, building {{brand}}: you post a paid creator offer with structured terms, and any bonus counts only verified data (signed server events or read-only Stripe), never creator-typed numbers. First 30-day listing free for the first 30 founders to publish. Want the details? Say stop and I won't message again.

**Note.** Read-only Stripe verification (F-24) is a Wave 2 item scheduled for 15 to 21 December, after soft launch (PRD §15.1). Until it is live, delete "or a read-only Stripe connection".

## Seeded founders only: paragraph to add

For the founders on the seeded list (PRD §7.9), add this paragraph before the closing question and replace "Want me to send the offer page?" with the claim link. Use it only if a real draft exists. [VERIFY: F-34]

> I pre-filled a draft offer for {product} so you can see how it would look to creators. Nobody can see it until you publish: {claim_link}. If you publish within 14 days, your first 30-day listing is free and your spot is held for you.

A seeded message must say why the person is receiving it and give a way to opt out (PRD E-25, R25). The `{reason}` sentence does the first job. PRD E-25 specifies a one-click "don't contact me" link in the system-sent claim email. A hand-sent message cannot offer one-click, so the plain "say so and I won't write again" line stands in for it. Where the system-sent E-25 email exists, prefer it for seeded founders and use these variants for everyone else on the approved list.

## Which capability each `[VERIFY]` line needs

| Tag | Capability | PRD ref | Planned timing |
|---|---|---|---|
| F-13 | Link page with view, play, copy and outbound-click counts | §7.4 | Wave 1, by 14 Dec if the cut line allows |
| F-14 | Signed server events and the conversion pixel | US-08 | Core, by 14 Dec |
| F-17 | Settlement statement | US-10 | Core, by 14 Dec |
| F-24 | Read-only Stripe verification | §7.5.4 | Wave 2, 15 to 21 Dec |
| F-34 | Claim-and-publish drafts | §7.9 | Wave 1, with a manual fallback on the cut line |
| F-46 | Anonymized event log | US-10 | Core, by 14 Dec |

Timings are PRD plan dates, not status. Nothing here has been verified to exist.

## Claims register

| Claim | Source | Status |
|---|---|---|
| Founders post structured paid offers; creators apply | PRD §1.2, US-01, US-04 | requirement |
| See the most you could pay before publishing | PRD US-01 pay summary | requirement |
| Both sides confirm the same locked terms | PRD F-47, D-31 | approved decision |
| Pay the creator directly; no commission in V1 | PRD K3, D-02, D-03 | approved decision |
| First 30 founders to publish: first 30-day listing free | PRD §3.8, D-04, C-01 | approved decision |
| $39 for 30 days afterwards | PRD §3.8, D-03, C-02, C-03 | approved decision |
| Seeded drafts: spot held 14 days | PRD §7.9, C-44 | requirement |
| Commercial bonuses count only verified or founder-signed data | PRD D-17 | approved decision |
| Creator-reported numbers never count toward customer or revenue bonuses | PRD IR-21 | requirement |
| "Show the product in the first 15 seconds" and "known limitations" fields | PRD US-01 Advanced | requirement |
| Posts must say they're paid | PRD §11.5 | requirement; wording draft until counsel review |
| Same inputs give the same statement | PRD US-10 | requirement |

## Open decisions for the founder

1. **Who may be contacted.** The 15 seeded targets only, or wider founder-led outreach (PRD §7.9 versus §3.11 and FES-001 §18.4)? This file assumes the seeded list until you decide.
2. **Follow-up.** PRD R25 describes one message. Is a single follow-up allowed? If yes, a separate PR can add it.
3. **Counsel (O-9, O-21)** on cold-contact rules and on every marked line.
