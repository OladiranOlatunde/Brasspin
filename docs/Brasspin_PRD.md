---
title: "Brasspin — Master PRD & Engineering Blueprint"
subtitle: "Single source of truth for product, design, engineering and AI coding agents"
version: "1.3 — Consolidated build baseline, aligned with FES-001 v1.1"
date: "2026-12-01"
---

# Brasspin — Master PRD & Engineering Blueprint

| | |
|---|---|
| **Version** | 1.4 (founder change control of 4 December 2026, see §1.5.1; builds on 1.3, the consolidated build baseline that supersedes 1.2, 1.1 and 1.0). Aligned with **FES-001 v1.1**, the Frontend Design & Content Specification |
| **Date** | Tuesday 1 December 2026 |
| **Owner** | Founder (solo builder) |
| **Build window** | Tuesday 1 December – Monday 14 December 2026 (14 days) |
| **Soft launch** | Tuesday 15 December 2026 |
| **Status** | Approved to build. Anything marked **OPEN** in Appendix C has a default; the default stands unless the founder overrides it before Day 1. |

**Decisions already made by the founder (locked):**

1. The seller is **an individual** (not a registered company). Payments for the $39 listing are collected through **Polar as Merchant of Record**.
2. **Re-hiring a past creator is free in V1.**
3. **No escrow, no wallet, no commission.** Founders pay creators directly, off-platform.
4. V1 is **one 14-day build** by one person plus AI coding agents. Self-service by design: no manual matching, no chasing, no routine admin.

## What changed in v1.3

v1.3 changes **no money logic, state machine, data constraint or price**. It reconciles this PRD with the Frontend Design & Content Specification (FES-001 v1.1) so the two documents never disagree, and records the few decisions the frontend work surfaced.

| Area | Change |
|---|---|
| **Design authority** | §9.2 tokens replaced by a summary of the FES-001 system (warm paper-and-ink neutrals, ink primary button, deep berry brand, reserved status colours, Geist type). **The FES holds the full tokens, components and copy; this PRD holds behaviour.** Where they conflict on visuals or copy, FES-001 wins; on behaviour, money, states and data, this PRD wins (D-38). |
| **Brand colour** | Primary button is ink (near-black); brand colour is a deep berry (`#752468`) used as a small signature. Violet was dropped as the default look of AI-generated software. Measured in FES-001 §6 and Appendix D. |
| **UX rules** | §9.1 money format (always two decimals), motion (critically damped springs allowed, 120/200/320 ms), and an installed-app test added. |
| **Stack** | §10.2 allowlist extended with the approved frontend libraries (shadcn/ui on Radix, Vaul, cmdk, Sonner, `motion`, React Hook Form, TanStack Query, `nuqs`, Serwist, `next-themes`, Geist fonts). No server change. |
| **PWA** | New §9.8: installable app, offline policy (opt-in and off by default), draft storage rule. D-39. |
| **Screens** | §9.4 adds UI-only screens S-37 to S-40 (install sheet, offline page, update banner, command palette). No data model impact. |
| **Decisions** | D-37 (dark mode proposal, pending), D-38 (document precedence), D-39 (offline and local storage policy). D-13 stays **Locked** until the founder confirms D-37. |
| **Open items** | O-20 to O-23 added (Polar naming on the paywall, counsel review of disclosure explainers, brand mark and domain, Wave 2 push). |
| **Proposals** | §7.3.1: two small proposals that need approval and are not scheduled: F-48 (creator booking link) and F-49 (creator pay preference). |
| **Performance** | §11.1 states that the FES budgets apply and that the stricter figure governs. |

## What changed in v1.2

v1.2 consolidates this document with the two independent PERDs (Gemini's "Master PERD" and ChatGPT's "PERD v1.1"). Wherever their wording, mechanics or checklists were stronger, theirs were adopted; wherever ours were stronger, ours stayed. Every item is traced in Appendix H.

| Area | Change |
|---|---|
| **Problem and solution** | §2 rewritten around the real failure: cold-DM discovery with unclear offers, ghosting on both sides, and performance nobody can trace or settle. New five-moment table, founder and creator question lists, the six-level measurement ladder, a verified competitor table, and a "why now" that includes the Lemon Squeezy wind-down. New §3.0 states the product definition, outcome-first positioning and five connected systems. |
| **Mechanics adopted** | Per-click attribution token; creator confirms the same frozen terms (F-47); evidence-class vocabulary; measurement-window rules with late-event grace; distribution-fit check (F-44); deadline-extension requests (F-45); anonymized event log (F-46); live test gate for conversion ladders; no ladders on UGC-production deals; wrapper states; readable link slugs; self-referral by email domain. |
| **Rules and guardrails** | Trust-badge and copy rules (what we never claim); rejected-tactics list; Founding Partner promises limited; pricing treated as hypotheses validated at gates; hosting-plan rule; written Polar approval as a launch blocker. |
| **Checklists** | New launch-readiness checklist (Appendix I), implementation-report template (F.3), pilot targets and a launch-announcement gate (§14.3), new risks R28–R31, decisions D-29–D-36. |
| **Stack** | D-01 resolved with an options table (§10.2.1): the TypeScript single-app stack stays the default; the Supabase variant is an accepted alternate; Django/Celery is not recommended for a 14-day solo build. |

## What changed in v1.1

v1.0 captured the settlement ledger well but left out features and experiences from the four research reviews (T1–T4) and from the founder's own notes. v1.1 is the complete foundation. Nothing from v1.0 was removed.

| Area | Change |
|---|---|
| **Launch Wrapper** | Now a full product (§7.4): link page with creator hook, demo, promo code, tracked button, four telemetry events, zero-code funnel proof, wrapper-vs-direct measurement, outreach preview. Iframe "Mode A" cut with reasons. |
| **Performance Escalators** | Now a full product (§7.5): ladders for views, paid customers, net revenue and per-conversion; builder, creator earnings ladder, simulator, live progress meter, unlock emails, bonus lifecycle, refund hold, Stripe-verified attribution with a server-event fallback. Settlement engine upgraded and tested (14 tests, 6 new worked examples G–K in §10.7). |
| **New accelerators** | Creator Kit, Proof Vault and angle templates, Format Library, Offer Economics Check and public ROI calculator, Campaign Results with Funnel Leak Finder and Winner flag, proof signals, two-sided feedback, Verified Net Revenue badge, seeded Claim and Publish, experiment mode, capability and levels, equity-discussion label, payout-schedule labels, Featured Boost (dark), newsletter channel, time-to-value metrics (§7.2.2). |
| **Moved into V1** | Platform adapters (X, TikTok, Instagram) are built behind flags in V1; only the external approvals are outside our control. Stripe revenue verification moved from V1.1 to V1 as a P1 (Wave 2). |
| **Plan** | Tiered: Core (protected), Wave 1 and Wave 2 accelerators, fast-follow (§15). Honest sizing and a cut line are included because the added scope exceeds 14 builder-days. |
| **Traceability** | Every F-item shows its source (v1.0, T1–T4, WR, ESC) and Appendix G lists all 60 ideas with a decision and a reason. |

**Scope warning (read this):** the added scope is roughly 23 builder-days before AI-agent parallelism (§15.1). The launch date holds because the Core ledger is protected and the accelerators are ordered by a cut line. Staged delivery through about 21 December is the realistic path; override it in D-21 if you prefer a later launch with everything.

---

## Contents

1. Brief introduction
2. Problem statement
3. Product overview (vision, philosophy, strategy, business model, moats, virality, launch)
4. Strategic hypotheses
5. User personas
6. User stories (15, with Gherkin acceptance criteria)
7. Features and functionality
8. User journeys and flows
9. UX and design standards
10. Technical stack, architecture and specifications
11. Non-functional requirements
12. Constraints and non-goals
13. Assumptions, risks and mitigations
14. Success metrics
15. Timeline and milestones

Appendices: A Glossary · B Decision log · C Open items and defaults · D Sources and evidence ledger · E Settlement engine reference code (v1.1, with escalator ladders) · F Agent kickoff prompt and checklist · G Idea disposition register · H Merge register (v1.2) · I Launch readiness checklist

---

# 1. Brief introduction

## 1.1 What this document is

This is the blueprint for Brasspin V1. It says what we are building, who it is for, why it matters, exactly how it behaves, and how we will know it worked. It is written so that a founder, a designer, an engineer, or an AI coding agent can open it cold and know what to do next without asking anyone.

If something is not in this document, **it is not in V1**.

## 1.2 What Brasspin is, in two sentences

Brasspin is a marketplace where startups post structured, paid creator-promotion offers and creators browse and apply. Each creator gets a personal link page (the Launch Wrapper) that proves the funnel before any code is installed, and pay can escalate with verified customers and revenue. Every deal runs through one shared record that tracks the work, measures real outcomes, calculates what the founder owes from the agreed terms, and produces a verified receipt that builds a portable reputation for both sides.

## 1.3 How to read this document

- **MUST / MUST NOT** = non-negotiable. **SHOULD** = default, deviate only with a written reason. **MAY** = optional.
- Every feature has an ID (`F-xx`), every story an ID (`US-xx`), every configurable number an ID (`C-xx` in §10.3), every decision an ID (`D-xx` in Appendix B).
- Numbers in **Target** rows are our own goals, not facts. Numbers with a `[S#]` tag trace to Appendix D. Interview claims from podcasts are **not** facts; they are used only as design heuristics and are labeled that way.
- Where this document and any other message disagree, this document wins. Changes go through §1.5.

## 1.4 Agent operating rules (for AI coding tools and humans alike)

These rules exist to stop gold-plating, hallucination and missed business logic.

1. **Build only what is specified.** If a screen, field, table, endpoint, dependency or job is not in this document, do not add it. Write it in `OPEN_QUESTIONS.md` and continue with the default.
2. **Money is deterministic.** All money is integer cents (USD). All payout math lives in one module (`/lib/settlement`, reference code in Appendix E). **No LLM, no randomness, no network call inside the money path.**
3. **Every PR names its IDs.** Title format: `F-17 US-10: issue settlement statement`. A PR that cannot name a feature and story is out of scope.
4. **Config over constants.** Every number in §10.3 lives in one config file. Never hard-code a threshold, duration or price elsewhere.
5. **State changes only through the state machines in §10.5.** No direct `UPDATE ... SET status`. Every transition writes an audit row.
6. **Tests first for the settlement engine, state machines and integrity rules.** Property tests for caps and totals. No merge without green tests.
7. **No new dependencies** outside the allowlist in §10.2.
8. **UI copy comes from §8, §9 and the FES-001 `content/` files.** Do not invent marketing copy, lorem ipsum, fake testimonials, fake statistics, or placeholder logos.
9. **Never claim what we cannot prove.** The words "tamper-proof", "guaranteed", "un-fakeable" and "immutable" are banned in product copy. Use "signed", "timestamped", "append-only", "verified by [method]".
10. **If blocked for more than 30 minutes**, take the documented default, log it, and move on.

## 1.5 Change control

Any change to scope, money logic, data model or state machines requires: (a) a one-paragraph Architecture Decision Record in `/docs/adr/`, (b) an update to this document's version and Appendix B, (c) founder approval. Cosmetic copy and style fixes do not.

### 1.5.1 Change log

Version 1.4, 4 December 2026. The founder approved change control for rulings R3, R6, R9, R10, R12, R14, R15, R17, R22 and R25 (ruling R31, ADR-032). Each row says what changed in this document. The ADR holds the context and alternatives. Appendix B records one decision per ruling (D-40 to D-49).

| Ruling | ADR | PRD location | Change |
|---|---|---|---|
| R3 | ADR-004 | §10.4.2 `offers` | Eleven columns (`title`, `product_url`, `objective`, `deliverable_type`, `audience_problem`, `must_show`, `no_go`, `platforms`, `usage_rights`, `terms`, `slots_total`) are nullable while the offer is a draft; the `offers_published_complete_check` constraint requires them once it is not |
| R6 | ADR-007 | F-04; C-16; Appendix J row 35 | "Performance only" and the rev-share-only label are removed; `MIN_BASE_CENTS` has no exemption |
| R9 | ADR-010 | §10.4.2 `deals.status`; §10.4.5; §10.5.3 | Default is `awaiting_confirmation`; `disputed` exits to `completed` (creator) or `completed_unacknowledged` (founder), each with an audit row and a signed receipt (destinations confirmed by R26, ADR-027) |
| R10 | ADR-011 | Appendix E `validateTerms`; §7.5.2 | Tier amounts must be non-decreasing in the views, customers and revenue ladders; equal amounts are allowed |
| R12 | ADR-013 | Appendix C O-15; Appendix J row 47 | Founding Partner is the badge, plus the free first listing; no priority |
| R14 | ADR-015 | US-11 edge cases; US-10 edge cases; §10.5.5; §10.6.2 | "Once" is removed from statement revision; versions are sequential with no cap |
| R15 | ADR-016 | §10.6.1 | `Idempotency-Key` is required on publish and on mark-paid, acknowledge, dispute and revise. The endpoint list is the ADR-016 proposal; open question OQ-56 asks the founder to confirm it |
| R17 | ADR-018 | §10.6.3 accept example | `deliverables` is `[]`; tracking links are created at creator confirmation |
| R22 | ADR-023 | F-47 | Renamed "Creator terms confirmation"; the founder's agreement is the published offer |
| R25 | ADR-026 | §10.6.1 | The per-request CSRF token is replaced by `SameSite=Lax` cookies plus `Origin` and `Sec-Fetch-Site` checks on every mutating request |

Not changed in this version, because they were not on the approved list: D-31 and §3 wording that says "mutual" (R22), T19 and EC-36 (R27, ADR-028), and the "revise" rules after acknowledgement (R29, ADR-030).

---

# 2. Problem statement

## 2.1 The problem in plain words

Indie founders want creators to talk about their product. Creators want paid work from products they can stand behind. Today the two find each other by cold DM, agree on terms in a chat thread, and learn what happened afterwards, if they ever do.

Three problems sit underneath that:

1. **Cold-DM discovery and unclear offers.** A founder messages dozens of creators, most never answer, and the ones who do ask "what exactly do you want, what do you pay, and what can I say?" A creator receives unsolicited DMs from unknown startups and cannot tell which are real, what the pay is, or what creative freedom they keep.
2. **Ghosting and unfair risk, on both sides.** Creators apply or deliver and the founder goes silent. Founders pick a creator who then misses the deadline or vanishes. Nobody can see who is reliable, so every deal starts from suspicion, and payment is a promise with no shared record.
3. **Performance nobody can trace or settle.** Views live in platform analytics, clicks in a link tool, signups in the founder's analytics and revenue in billing. Creators send screenshots nobody can check. Founders mistake views for demand. A performance bonus is a spreadsheet the creator has to trust.

## 2.2 Where the deal breaks (the five moments)

| Moment | What the founder lives through | What the creator lives through | What Brasspin does (feature IDs) |
|---|---|---|---|
| **1. Find and approach** | Searches for creators, writes DMs, waits, follows up. Cannot tell fit, price or audience. | Gets cold DMs with no price, no brief, no proof the startup is real. | Public board creators browse without an account; structured offers with pay shown first (F-06, F-03, F-04); Hook & Proof Vault (F-27) |
| **2. Agree** | Terms scatter across DMs. Rights, dates, whitelisting and bonuses are vague. | Does not know what is guaranteed, what is bonus, who owns the content, how much freedom there is. | Plain-language pay summary; frozen terms; creator confirms the same terms (F-47, US-05) |
| **3. Execute** | Chases drafts and posts. A creator vanishes. No shared status. | Applies and hears nothing. Waits for feedback with an open deadline. | One deal record, timers instead of chasing, 7-day auto-close with notice, reply-time badge, extension requests (F-11, F-12, F-36, F-45) |
| **4. Measure** | Cannot tell attention from traffic from signups from revenue. Cannot see what the creator's audience did. | Screenshots are doubted; real signups are invisible; bonus depends on the founder's analytics. | Launch Wrapper with funnel proof, pixel, server events, Stripe verification, labelled sources, event log both sides can see (F-13, F-14, F-24, F-46) |
| **5. Settle and repeat** | Calculates bonuses by hand. Cannot tell which creator or angle to rebook. | Chases late pay; cannot carry proof of results to the next startup. | Deterministic settlement and shared statement, payment handshake, receipts and records, results with winner flag, free rebook (F-17–F-20, F-30) |

## 2.3 What founders feel

> "I DM'd 40 creators, three replied, and I still don't know if the one I paid worked. I'm guessing."

- **They cannot prove what worked.** 57% of marketers still struggle to measure influencer ROI accurately, even though 82% planned to raise influencer budgets in 2026 [S3]. Measuring creator performance was the single biggest barrier named by brand marketers in a CreatorIQ survey (32%) [S4].
- **Views and engagement are a weak signal for business results.** Kantar's analysis of 15,000 branded creator assets found fewer than 1 in 15 delivered both strong engagement and strong ROI [S5].
- **Creator marketing tools are built for someone else.** SideShift's self-serve plans start at $299 a month ($210 billed annually) with creator pay on top [S19]; Insense plans start from $400 a month on annual billing plus a 7–20% marketplace fee on creator payments [S20]. Both are priced and designed for brands running programmes, not a founder with a $100–$500 budget.
- **Affiliate tools measure but do not run the deal.** Rewardful-type tools sync with Stripe to track referrals and commissions [S13], but they do not find creators, structure upfront pay, or settle a mixed base-plus-bonus deal.

**Questions a founder must be able to answer before paying** (every screen in the founder path exists to answer one of these):

1. Is my product ready and suited to creator distribution?
2. What should I ask a creator to make, without writing a long or restrictive brief?
3. Which creator is a plausible fit, beyond follower count?
4. What exactly am I buying, including rights, dates and what I can pay at most?
5. How do I turn attention into a useful product journey?
6. What happened after the content went live, and at which step did people drop?
7. What should I test, change or repeat?
8. Can I rebook what worked in one click?

## 2.4 What creators feel

> "I did the work. Now I'm chasing an invoice. And if there's a bonus, I have to trust the founder's spreadsheet."

- **Late or missing pay is the norm, not the exception.** In a Wakefield Research survey of 750 US and UK content creators for Tipalti, 87% experienced payment issues [S1]. The Drum, citing recent research, reports brands and agencies commonly pay 60–90 days after delivery, with 56% of creators facing late payments [S2]. (Both are surveys by or for vendors with a stake in the topic; treat as directional.)
- **Small creators cannot prove their worth.** A 3,000-follower niche creator who drives 100 real signups is invisible next to a lifestyle account with 100,000 followers, because the only portable proof is follower count.
- **Bonus terms are opaque.** "Performance bonus" usually means a verbal agreement and a screenshot.
- **Ghosting runs both ways.** Applications go unanswered; deadlines pass without a word; nobody can see who is reliable.

**Questions a creator must be able to answer before applying:**

1. Is this a real product and a legitimate opportunity?
2. What am I expected to make and publish, and what freedom do I keep?
3. What is guaranteed, and how can I earn more?
4. How will performance be measured, and can I see the numbers myself?
5. What evidence do I need to provide?
6. What is the payment status, and when is it due?
7. Will the founder actually reply and pay?
8. Can I build a credible record of this work?

## 2.5 The tracking problem: what "performance" really means

Attention is not demand. Every number Brasspin shows belongs to one level of the **measurement ladder** and carries a source label (§9.3). One level never proves the next.

| Level | Question | Example evidence | Typical source |
|---|---|---|---|
| 1. **Content** | Was it published? What format and hook? | Post URL, post date | Creator, platform API |
| 2. **Engagement** | Did people react? | Likes, comments, saves | Platform API or creator-reported |
| 3. **Traffic** | Did people reach the product? | Link-page views, outbound clicks | Brasspin link page |
| 4. **Acquisition** | Did they sign up or start a trial? | Signup events | Pixel or signed server events |
| 5. **Commercial** | Did someone pay? | Paid customers, net revenue | Stripe (read-only) or signed server events |
| 6. **Repeatability** | Can we do it again? | Winner flag, notes, rebook | Founder's own record |

## 2.6 Why current options do not fit

| Option | What it does | Why it does not fit an indie founder |
|---|---|---|
| DMs, email and spreadsheets | Flexible and free | Everything in section 2.2 |
| Creator-marketing platforms (SideShift [S19], Insense [S20]) | Creator sourcing, analytics, payouts | Subscription plus creator budget plus marketplace fee; aimed at larger programmes; payment held by the platform |
| Affiliate and referral tools (Rewardful-type [S13]) | Track referrals and commissions | Do not find creators, structure base-plus-bonus pay or settle it |
| Job and gig boards | Listing and applications | No structured pay, no measurement, no settlement, no record |

## 2.7 Why now

- **Distribution is the bottleneck.** AI coding tools make shipping software faster, so more products compete for attention. (Our thesis, not a measured fact.)
- **Billing is moving.** Lemon Squeezy announced on 16 November 2026 that it is winding down and will stop processing payments on 31 March 2027, with sellers steered to Stripe Managed Payments [S21]. Founders will use several billing stacks over the coming months, so Brasspin attribution must not depend on one vendor: signed server events work with any stack, and Stripe verification is an optional extra.
- **Platform APIs and merchant-of-record services** now make small, global, self-service products feasible for a solo builder [S8][S9].

## 2.8 Why it is worth solving

- It is a **repeatable transaction**, not a one-off tool. A founder who sees a good result rebooks. A creator with a verified record gets better offers.
- It fits **our constraints**: self-service software, small tickets, no payment custody, low support load.
- The measurement problem is **widely acknowledged** [S3][S4][S5].

## 2.9 What we are not claiming

- We are **not** claiming nobody tracks creator performance. Affiliate, marketplace and platform tools do parts of it [S13][S14][S15]. We are claiming nobody ties **upfront indie deals, automatic settlement math, and a portable two-sided record** together without holding the money. That claim is based on our research and should be re-checked before we use it in public marketing.
- We are **not** claiming a creator caused every attributed signup. We measure attributed outcomes within a stated window and label how each number was verified.
- We are **not** claiming Brasspin verifies that a founder paid. Payment is the founder's declaration and the creator's confirmation.

---

# 3. Product overview

## 3.0 The solution in one view

**Definition.** Brasspin is a self-service reverse marketplace and **shared deal record** for creator campaigns. A startup publishes a structured, pre-priced offer; creators browse without an account and apply with an angle; both sides confirm the same frozen terms; the creator posts through a personal link page that measures the funnel; a deterministic engine settles the agreed base and performance bonuses; and both sides leave with a receipt and a record. It does not hold money and it is not an agency.

**Positioning (outcome-first).**
- To creators: *"Get paid $150–$1,000 to demo AI and SaaS tools. Zero cold DMs."* (The range shown on the site must match the live offers.)
- To founders: *"Launch a creator campaign without sending a single DM, and see what it produced."*

**Five connected systems.**

| System | Job | Where specified |
|---|---|---|
| **Marketplace** | Discovery, trust and offer quality | F-06, F-08, F-10, F-31, F-36 |
| **Campaign Launch System** | Distribution-fit check, guided offer, Hook & Proof Vault, Launch Wrapper | F-03, F-27, F-44, F-13, §7.4 |
| **Deal Execution** | Application, mutual terms, deliverables, review, rights | F-47, F-11, F-12, F-45 |
| **Performance System** | Escalators, tracking, evidence, results, learning | F-04, F-14, F-24, F-25, F-30, F-46, §7.5, §7.8 |
| **Repeat Growth System** | Digest, rebook, saved notes, receipts | F-19, F-20, US-14, US-15 |

A campaign is not finished when a creator is picked. It is finished when agreed work is delivered, evidence is recorded, pay is settled and acknowledged, and both sides can learn from the result.

**Signature features:** the **Launch Wrapper** (§7.4) and the **Performance Escalator** (§7.5), joined by the **Auto-Settle with Verified Receipts** ledger that makes them trustworthy.

## 3.1 One line

**Brasspin turns every creator deal into a verified receipt that both sides can trust.**

## 3.2 Product vision

In a world where anyone can produce content in minutes, content is abundant and **trust is scarce**. The valuable thing is not another video. It is proof: who delivered, what it produced, who got paid, and whether both sides did what they promised.

The vision: Brasspin becomes the place where indie startups find creators who have **proven** they can bring customers, and where creators carry that proof from one startup to the next. A distribution engine that works because the evidence is real.

(Thesis, not data: we believe the supply of content will keep rising faster than attention, which raises the value of verified outcomes. We will test this through repeat usage, not by arguing about it.)

## 3.3 Philosophy and beliefs

1. **Proof beats promises.** A verified result is worth more than a follower count.
2. **Both sides are customers.** If either side feels cheated, the marketplace dies. We design for the creator's fear and the founder's fear equally.
3. **Software does the boring part.** Matching is done by creators choosing. Chasing is done by timers. Math is done by the settlement engine. Disputes are recorded, not mediated.
4. **Small and sharp.** One wedge: indie founders and micro-creators. We do it better than anyone before we do anything else.
5. **Honest by default.** We label what is verified and what is self-reported. We never inflate.
6. **Fast to value.** A founder publishes in under 3 minutes. A creator applies in under 2.
7. **Quality before volume.** A few well-chosen creators and a clear brief beat a creator army.
8. **Creative freedom with useful direction.** Briefs give context, examples and boundaries, never a word-for-word script.
9. **Guaranteed base pay is protected.** A threshold can unlock a bonus; it can never erase base pay.
10. **Campaigns should teach both parties something.** Every result leads to one next action.
11. **No deceptive growth tactics.** No fake identities, engagement, comment pods, account warming, hidden sponsorships or unverified ROI claims.

## 3.4 Core execution principles

- **Ship the loop, not the feature list.** The loop is: publish → apply → accept → deliver → measure → settle → confirm → rebook. If the loop does not complete, nothing else matters.
- **Boring technology, deterministic logic.** No black boxes in anything that touches money or trust.
- **Cut order is decided in advance** (§15.3), so we never debate scope under pressure.
- **Every screen has one primary action.**
- **Measure everything the north star needs from day one**, even if we do not display it yet.

## 3.5 What Brasspin is, and is not

| It is | It is not |
|---|---|
| A reverse marketplace: founders post offers, creators choose | A creator directory where creators list themselves |
| A deal record + settlement calculator + receipt | An escrow, wallet, or payment processor for creators |
| Self-service software | A matching agency or managed service |
| Built for indie SaaS, AI and developer-tool startups with small budgets | A tool for large brands, agencies, or physical-product e-commerce |
| Honest about what it can and cannot verify | A system that "proves" causation |

## 3.6 The product in one picture

```
FOUNDER                         BRASSPIN                           CREATOR
  |                                 |                                   |
  | 1. Post offer (terms,           |                                   |
  |    outcome, usage rights) ----->| 2. Public offer board  <----------| browses, no signup
  |                                 |                                   |
  |                                 |<----------- 3. Applies (profile   |
  | 4. Accepts ------------------->|     created on first application) |
  |                                 | 5. Deal record, terms snapshot    |
  |                                 |    tracked links per deliverable ->| 6. Posts content
  | 7. Pixel on signup page <-------|    click + conversion events      |
  |                                 | 8. Day 14: auto-settle statement  |
  | 9. Pays off-platform,           |<--------------------------------->| 10. Confirms or disputes
  |    marks paid                   | 11. Verified receipt + records    |
  |                                 |    (Proof Record, Pay Record)     |
  | 12. Rebook (free) ------------->|-----------------------------------|
```

**v1.1 layers on this picture:** at step 5 the creator also receives a **Creator Kit**; at step 6 each link opens the **Launch Wrapper** (hook, demo, promo code, tracked button) that records views, plays, code copies and outbound clicks; between steps 7 and 8 **Performance Escalators** unlock bonuses from verified paid customers and revenue (Stripe or signed server events), shown live as a progress meter; after step 9 the founder sees **Campaign Results** with the funnel, a leak finder, a winner flag and notes.

## 3.7 Strategic plan (high level)

| Phase | When | Goal | Output |
|---|---|---|---|
| **P0 Build** | 1–14 Dec 2026 | Ship a loop that completes real paid deals | V1 in §7 |
| **P1 Seed** | 15 Dec – 14 Jan | 15–30 founders, 30 creators, first settlements | Gates A and B (§14.4) |
| **P2 Prove** | 15 Jan – 15 Feb | Repeat bookings, first paid listings from non-founding founders | Gate C |
| **P3 Extend (V1.1/V2)** | Feb 2027 on | Enable approved platform APIs, direct billing adapters, matching, escrow only if demand proves it | §7.4 |

## 3.8 Business model and unit economics

- **Founding cohort:** the first **30** founders to publish get a **Founding Partner** badge and their **first 30-day listing free**.
- **After that:** **$39 per 30-day listing**, paid by the founder through Polar (Merchant of Record).
- **No commission, no creator fee, no escrow** in V1.
- **Zero-applicant guarantee:** if a paid listing receives zero applications in 30 days, it is automatically extended once, free, by 30 days.

**Zero-applicant extension, defined.** A paid listing that reaches day 30 with no applications that are complete, not withdrawn and not flagged as spam is extended once by 30 days at no charge. This is an extension, never a refund and never a promise about performance. It only applies to listings with a complete offer that stayed live for the whole period.

- **Re-hiring a past creator is free** (a direct deal, not a new public listing). A new public listing always costs $39.

**What $39 nets us (verify on checkout before launch):**

Polar's published pricing has changed in 2026. On the free Starter plan the fee is **5% + $0.50 per transaction**, with an extra **+1.5% on international (non-US) cards** [S7]. Older accounts kept 4% + $0.40; do not assume that rate.

| Case | Fee on $39.00 | Net before payout fees |
|---|---|---|
| US card, Starter plan | 5% × 39 = $1.95 + $0.50 = **$2.45** | **$36.55** |
| Non-US card, Starter plan | $2.45 + 1.5% × 39 ($0.585) = **$3.04** | **$35.97** |

Payout fees charged by the payout provider (Stripe Connect Express via Polar) may apply on top [S8]. Using the conservative $35.97:

| Monthly net target | Paid listings needed |
|---|---|
| $1,000 | 28 (28 × 35.97 = $1,007) |
| $3,000 | 84 (84 × 35.97 = $3,021) |

**Implication:** the $1–3k/month goal needs roughly **28–84 paid listings a month**, i.e. repeat founders. That is why rebooking, results emails and the receipt loop are in V1, not "later".

### 3.8.1 Additional revenue lines (built, switched on later)

| Line | Price | Status |
|---|---|---|
| Featured Boost | $99 for 30 days, pinned for matching filters | Built dark (F-39); on after Gate A |
| Sponsor slots (formats, digest) | Priced when traffic exists | V1.1 |
| Team plan | $499 | V2, no demand yet |

## 3.9 Moats (real, practical, honest)

| Moat | How it forms | How a competitor could copy it | Why it still holds |
|---|---|---|---|
| **Verified outcome ledger** | Every settled deal adds a receipt: deliverables, verified clicks/conversions, cost per outcome | Anyone can build receipts | They cannot copy *our accumulated receipts*. Value grows with volume. |
| **Two-sided records** | Creator Proof Record + Founder Pay Record | Copy the feature | Reputation does not transfer. A creator's history lives where it was earned. |
| **Pixel on founders' sites** | Founders install one snippet to get measured | Ship a snippet | Installed code is sticky, and it feeds the ledger. |
| **Zero-ops cost structure** | Deterministic settlement, crons, no custody | Copy the model | Incumbents with managed services and sales teams cannot profitably serve $100–$500 deals. (Our reasoning, not a measured fact.) |
| **Link-page and revenue telemetry** | Every creator link measures views to clicks; Stripe or server events add customers and revenue | Build a redirect with counters | The value is the **settled history** attached to named creators and founders, not the counters. |
| **Escalator ledger** | Verified customer and revenue ladders settled by a deterministic engine with public rules | Copy the math | Trust comes from receipts that used it. |
| **Public receipts and offer pages** | Indexable pages and share cards drive free traffic | Publish pages | Pages only work with real receipts behind them. |

We do not pretend any of these is unbeatable. Together, built on real transactions, they are hard to replicate quickly.

## 3.10 Virality engine

| Loop | Mechanism | Trigger | V1? |
|---|---|---|---|
| **Wrapper footer** | "Powered by Brasspin" on every `/try/[code]` page | Every shared creator link | Yes |
| **Receipt share** | Public receipt page + share card, opt-in by creator, founder controls whether exact spend shows | Settlement confirmed | Yes |
| **Offer share** | Offer page + share card | Publish | Yes |
| **Creator alerts** | Weekly digest of new offers, forwarded and re-shared | Email signup on the public board | Yes |
| **Founder brag moment** | After settlement: "Share your result" prompt | Receipt created | Yes |
| **Winner brag moment** | Founder marks a Winner and shares the result card | Results page | Yes |
| **Unlock share** | Creator shares "I unlocked a $X bonus" card (opt-in, no founder data) | Tier verified | Yes (Wave 2) |
| **Format Library and ROI calculator** | Indexed pages and a free tool that end with "Post an offer" | Search | Yes (Wave 2) |
| Referral credits | Invite-a-founder rewards | n/a | No (V2) |

## 3.11 Distribution and launch strategy (summary; dates in §15)

1. **Seed supply by hand, once.** Founders: pre-fill draft offers for 15 indie SaaS founders who recently shipped, send a single "claim and publish" link. Creators: UGC and creator communities, university clubs, direct messages to creators in the dev, AI and productivity niches.
2. **Public board first.** Creators can browse without an account, so every shared link is a front door.
3. **Founding cohort scarcity.** 30 slots, first listing free, visible counter.
4. **Receipts as proof in our own marketing.** Once there are 3–5 real receipts, they are our case studies.
5. **Pre-sale test (optional, zero code):** a Polar hosted checkout link for a "Founding Listing Credit" at $39 on the landing page from Day 1. Target: at least 3 paid pre-sales before 14 Dec as a willingness-to-pay signal. If we cannot deliver, refund. Four separate interviews in our research recommended this kind of test (anecdotal, not data).
6. **No paid ads in V1.**

---

# 4. Strategic hypothesis

We frame each hypothesis as: *we believe → because → we will know we are right when → we will stop or change if.* All numbers are our targets.

**H1 — Founders will publish.**
We believe indie founders will publish a structured offer if it takes under 3 minutes and there is no cost for the first listing. Because the offer builder asks 8 required fields only. We are right when the median time from account creation to published offer is ≤ 3 minutes and ≥ 50% of founders who start an offer publish it. We change the builder if completion is < 30%.

**H2 — Creators will apply without being invited.**
We believe micro-creators will apply to public offers if terms are clear and pay is visible. We are right when a median offer gets ≥ 3 applications within 7 days. If < 1, we examine the pay floor, the offer quality, and supply seeding.

**H3 — Deals will complete.**
We believe automated reminders and clear terms will get deals to settlement without our intervention. We are right when ≥ 60% of accepted deals reach a confirmed settlement. If < 40%, the deal flow is broken: fix before adding anything.

**H4 — Auto-settle removes the money trust gap.**
We believe a machine-calculated statement and a visible Pay Record will make creators comfortable working without escrow. We are right when ≥ 80% of statements are acknowledged by the creator (not auto-closed as unacknowledged) and disputes are ≤ 10% of settlements.

**H5 — Verified outcomes drive rebooking.**
We believe founders who see a receipt with cost per outcome will rebook. We are right when ≥ 25% of founders with a confirmed settlement rebook or relist within 30 days.

**H6 — Founders will pay $39 for a listing.**
We believe founders outside the free cohort will pay $39 per listing when it works. We are right when ≥ 5 founders pay without prompting within 30 days of the cohort closing.

**H7 — The link page earns its place.**
We believe a creator link page that matches the video hook will produce at least as many downstream signups per post as a direct redirect, and gives founders funnel proof before any code is installed. We are right when outbound-click rate per view is ≥ 25% and the wrapper's signups per post are ≥ direct mode on ≥ 20 settled deals (Gate B). If not, direct becomes the default and the page stays optional.

**H8 — Escalators raise quality without raising disputes.**
We believe a guaranteed base plus verified customer and revenue ladders increases applications and effort while keeping disputes ≤ 10%. We are right when offers with ladders get ≥ the median applications of flat offers and ≥ 50% of ladder-bearing deals have a verified source. If applications fall by more than 40% versus flat offers, we change presets and copy before changing the math.

**What this forces the team to think about:** outcomes (settled deals, rebooks, paid listings), not outputs (features shipped, pages built).

---

# 5. User personas

## P1 — Indie founder ("the builder with a budget of hundreds")

| | |
|---|---|
| **Who** | Solo or 2-person SaaS, AI or dev-tool startup. $0–$10k MRR. EU or US-based (also global). |
| **Budget** | $100–$500 per campaign. Pays from a personal or company card or PayPal/Wise. |
| **Job to be done** | "Get my first 20–100 customers without hiring a marketer." |
| **Pain** | Does not know which creators work. Cannot measure outcomes. Afraid of burning scarce money. Hates dashboards. |
| **Trigger** | Just shipped a feature or launch; needs signups this month. |
| **What they want to see** | "This creator brought 38 signups for $150." Not "1.2M impressions." |
| **Objections** | "Will anyone apply?" "What if they take the money and vanish?" "Do I have to install code?" |
| **Success** | Publishes in minutes, gets 3+ applicants, one good post, a number they believe, and rebooks. |
| **Fear** | Wasted money and wasted time. |

## P2 — Micro-creator ("the niche expert nobody can find")

| | |
|---|---|
| **Who** | Creator in dev, AI, productivity or indie-business niches. 1k–50k followers. YouTube, X, TikTok, Instagram. |
| **Income goal** | $200–$2,000 a month from creator work. |
| **Job to be done** | "Get paid fairly for work I'm good at, and prove my results." |
| **Pain** | Unpaid or late pay. Vague "performance bonus" deals. No portable proof beyond follower count. Hours spent pitching. |
| **Trigger** | Free time, looking for the next paid collaboration. |
| **What they want to see** | Clear pay, clear deliverables, a founder who has paid before, and a calculation they can check. |
| **Objections** | "Will this founder pay?" "Is the bonus honest?" "Will I be forced to share my analytics?" |
| **Success** | Gets accepted, delivers, receives the computed amount, and has a receipt to show the next founder. |
| **Fear** | Unpaid work and being cheated on bonuses. |

## P3 — Proven performer (the creator we most want to keep)

A creator with several settled deals whose Proof Record shows cost-per-outcome. They are the supply side's anchor. Needs: a shareable profile, repeat offers, ability to see founders' payment records, and fast acknowledgment flow. Not a separate account type, but a state a creator reaches.

## P4 — The operator (us)

The founder running Brasspin alongside Noema. Wants: no routine tasks, clear alerts only for disputes and integrity flags, a weekly metrics email, and a minimal admin view. If the operator has to touch a normal deal, the product has failed.

## Objections the product must answer on the page

| Who | Objection | Our answer | Where |
|---|---|---|---|
| Founder | "Will anyone apply to my listing?" | Founding cohort, seeded claim-and-publish drafts, zero-applicant extension | §3.8, F-34 |
| Founder | "Is the tracking setup a headache?" | The link page shows the funnel with no code; pixel, server events and Stripe are optional upgrades | §7.4, §7.5.4 |
| Founder | "Will I pay for vanity views?" | Base is the most you owe unless verified outcomes unlock bonuses; the sticky summary states the maximum | §7.5 |
| Creator | "Without escrow, how do I know this founder pays and replies?" | Pay Record counts, reply-time badge, shared statement, payment handshake, base shown first | F-18, F-19, F-36 |
| Creator | "Will my bonus be calculated honestly?" | Deterministic engine, earnings simulator, event log both sides can see | F-25, F-46 |
| Creator | "Is this startup real?" | Verified domain, demo and proof links, optional verified-revenue badge | F-27, F-33 |
| Creator | "Will I be ghosted?" | Unreviewed applications close after 7 days with notice; terms must be confirmed by both sides | US-05, F-47 |

## Anti-personas (we do not build for them in V1)

- Large DTC or e-commerce brands wanting managed campaigns.
- Agencies buying creator volume.
- Creators who want to sell services through a self-listing marketplace.
- Founders who want to pay creators through Brasspin (escrow).

---

---

# 6. User stories

Fifteen testable stories that, together, build the whole V1 loop. Each has Gherkin acceptance criteria and the edge cases that matter. Configurable numbers refer to §10.3 (`C-xx`). State names refer to §10.5.

**Story map (the happy path):** US-01 publish → US-02 pay or free slot → US-03 browse → US-04 apply → US-05 accept → US-06 deliver → US-07 link page and clicks → US-08 conversions and revenue → US-09 measure → US-10 settle (escalators) → US-11 pay and confirm → US-12 receipt → US-13 handle lateness → US-14 results, winners, rebook → US-15 keep everyone informed.

---

### US-01 — Founder publishes an offer in under 3 minutes

- **ID:** US-01
- **Title:** Publish a structured offer
- **Description:** As a founder, I create an account by email, fill one scannable form, see exactly what a creator will see (including the pay ladder and the link page), and publish, so creators can find and apply to my offer without me writing a long brief.
- **Acceptance Criteria:**

```gherkin
Scenario: Create account and reach the builder
  Given I am a new visitor on the landing page
  When I enter my email and open the magic link within 15 minutes
  Then I am asked one question: "Are you here to post offers or to get paid for content?"
  And after I choose "Post offers" I see "Create your first offer"

Scenario: Required fields only
  Given I am in the offer builder
  Then I see exactly these required fields: product URL, objective, deliverable type,
        pay terms, deliverables and dates, usage rights, audience and problem, must-show and no-go
  And "Advanced" is collapsed by default
  And Advanced contains: angle cards (max 3), proof links (max 8), suggested call to action,
        "show the product in the first 15 seconds" toggle, link page (wrapper) settings,
        content formats, regions, languages, beginner-friendly flag, follower minimum,
        product state (live, beta, waitlist), known limitations creators must not misrepresent, account type (creator's own, dedicated, series),
        usage-rights detail (platforms, duration, territory, editing allowed, start and end dates), payment timing (days after the statement)

Scenario: Start from a template
  When I pick a startup type (SaaS, developer tool, consumer app, AI tool) or "Launch week push"
  Then fields are pre-filled with editable suggestions and no new fields appear

Scenario: Pay terms are explained in plain language as I type
  Given I set base pay $500 for 5 videos, a views ladder and a cap
  Then a sticky summary reads: "You'll pay $500 for 5 videos. Up to $500 more if a video reaches
        500,000 views. The most you can pay is $1,000."
  And I can open "What if it goes well?" to see the best case, and "What if it doesn't?" to see
        that the guaranteed base is the minimum

Scenario: Distribution-fit check
  Given I am in the builder
  Then I can answer five yes/no questions about whether my product is ready for creator traffic
  And I see advisory suggestions (formats, channel ideas, or "fix this first")
  And nothing blocks publishing and no score is shown

Scenario: Validation blocks a bad offer
  Given I set base pay below the minimum and no performance bonus
  When I click "Preview"
  Then I see "Base pay must be at least $25, or choose commission-only"
  And the offer is not saved as live

Scenario: Preview shows the creator's view and the link page
  When I click "Preview"
  Then I see the offer exactly as creators see it, the pay ladder, and a preview of the
        link page creators will share (/try/preview)

Scenario: Founder confirms authority
  When I click "Publish"
  Then I must tick "I have the right to publish these claims and assets, and the product matches what I describe"

Scenario: Publish (free founding slot available)
  Given the founding cohort has fewer than 30 founders
  When I click "Publish"
  Then the offer status becomes "live"
  And it appears on the public board within 60 seconds
  And I see "Your offer is live. Creators can apply now."

Scenario: Median time to publish
  Given 20 founders completed the builder
  Then the median time from first field edit to publish is 3 minutes or less
```

- **Edge cases:**
  - Product URL unreachable or not https → warn but allow (some products are pre-launch); store `url_check_status`.
  - Founder abandons mid-form → draft autosaves every 5 seconds; "Continue your draft" email at 24h (once).
  - Same email signs in on two devices → both sessions valid; last write wins on draft with a "newer version exists" notice.
  - Magic link expired or reused → "That link expired. Send a new one." No account enumeration.
  - Founder tries to publish more than one free listing → second offer routes to checkout (US-02).
  - Disposable email domain → allowed but flagged (IR-15).
  - Budget of $250 or more with one slot → show one optional nudge: "Many founders test 3 creators at one third of the budget to compare angles. Want to split it?" Dismissible; never repeated for the same offer; not presented as a rule.
  - Founder enables a conversion, customer or revenue ladder without a passed test event, a verified Stripe connection or a server-event key → blocked with "Conversion, customer and revenue bonuses need a verified source (a test event, Stripe or signed server events)."
  - Deliverable type is "UGC production" (the creator hands over an asset and does not distribute it) → all performance ladders are disabled with "Production deals are paid in full for the approved asset; bonuses apply only when the creator also distributes."
  - Proof link is not https or points to a private host → rejected inline.
  - Founder pastes a coupon code but no coupon text → allowed; the link page shows only the code.

---

### US-02 — Founding slot or $39 checkout

- **ID:** US-02
- **Title:** Pay for a listing (or take a founding slot)
- **Description:** As a founder, I either claim a free founding slot or pay $39 through a hosted checkout, so my offer goes live without any billing setup.
- **Acceptance Criteria:**

```gherkin
Scenario: Founding Partner slot
  Given fewer than 30 founders have claimed a Founding Partner slot
  And this is my first offer
  When I publish
  Then I receive the "Founding Partner" badge
  And no checkout is shown
  And the counter shows "X of 30 founding spots left"

Scenario: Paid listing
  Given the cohort is full or this is my second offer
  When I click "Publish"
  Then I am sent to a Polar-hosted checkout for $39.00 (30 days)
  And on successful payment the Polar webhook marks the offer "live"
  And I receive an email receipt link from Polar

Scenario: Webhook is idempotent
  Given Polar sends the same "order paid" event twice
  Then the offer is activated once
  And exactly one offer_payments row exists

Scenario: Payment abandoned
  Given I closed checkout without paying
  Then the offer stays "pending_payment" for 7 days
  And I get one reminder email at 24 hours
```

- **Edge cases:**
  - Webhook arrives before the redirect → activation still occurs from the webhook.
  - Webhook never arrives → a reconciliation job checks `pending_payment` offers against Polar every 15 minutes.
  - Two founders race for the 30th slot → slot claim uses a database counter with a unique constraint; the loser sees the checkout.
  - Refund or chargeback → offer set to `paused`; applications remain visible to the creators who already applied; operator alert.
  - Non-US card pays an extra processor fee (§3.8) → no change to our price; our net varies.

---

### US-03 — Creator browses the public board with no account

- **ID:** US-03
- **Title:** Browse and filter offers; subscribe to alerts
- **Description:** As a creator, I open a link, see real offers with clear pay, and filter by what suits me, without making an account.
- **Acceptance Criteria:**

```gherkin
Scenario: Public board
  Given there are live offers
  When I open /offers while signed out
  Then I see each offer's pay, deliverables, usage rights and slots left
  And no sign-in wall appears

Scenario: Filters
  When I filter by niche "AI tools", format "Screen walkthrough", region "EU", beginner-friendly "yes"
  Then only matching offers are listed
  And the URL reflects the filters so I can share it

Scenario: Alerts signup
  When I enter my email and tick the consent box
  Then I receive a confirmation email
  And only after clicking "Confirm" am I subscribed
  And every email has a one-click unsubscribe

Scenario: Offer page is indexable
  When a crawler requests /offers/[slug] for a live offer
  Then the page returns 200 with title, description and structured data
  And expired offers return 200 with "This offer has ended" and noindex
```

- **Edge cases:**
  - Zero live offers → show "Be early" empty state with alerts signup, never a blank page.
  - Offer with 0 slots left → shown as "Full", sorted last.
  - A creator forwards a link to an expired offer → friendly "ended" page with similar live offers.
  - Alerts email already subscribed → silent success (no enumeration).
  - Bot scraping → rate limits (§11.3); no personal data on public pages.

---

### US-04 — Creator applies; profile appears on first application

- **ID:** US-04
- **Title:** Apply to an offer
- **Description:** As a creator, I apply in under 2 minutes. My profile is created at the moment I first apply, not before. I can see how I would be paid before I commit.
- **Acceptance Criteria:**

```gherkin
Scenario: Apply as a new creator
  Given I am signed out on an offer page
  When I click "Apply"
  Then I am asked only for my email and then sent a magic link
  And after sign-in I land on the application form for the same offer

Scenario: See the money before applying
  Given the offer has a performance ladder
  Then the offer page shows the guaranteed base and each unlock in order
  And an earnings simulator lets me move sliders and see what the statement would say
  And the simulator is labelled "Illustration, not a forecast"

Scenario: Application fields
  Then I see: why I'm a fit (max 500 chars), which angle I would take (pick one of the founder's angle
        cards or "my own"), "Do you use this kind of product?" (yes / no / tried it) with an optional note,
        one or more links to my work, my channel/handle for the platform
  And "Active brand deals right now" (0-2, 3-5, 6+) is optional
  And "In one sentence: what does this product do and who is it for?" is optional, is never scored, and is shown to the founder as written
  And "Formats I produce" (multi-select) and "Top audience countries" (up to 3, self-reported) are optional

Scenario: Profile is created
  When I submit the application
  Then a creator profile exists with display name, handle slug, niches and formats
  And the application status is "submitted"
  And the founder is emailed once, not per application

Scenario: Duplicate application
  Given I already applied to this offer
  When I try again
  Then I see my existing application and no second row is created

Scenario: Verified or unverified is shown honestly
  Given I connected a YouTube channel by putting a code in my channel description
  Then my application shows "YouTube channel verified" and "Median views, last 10 videos (YouTube)"
  And handles on other platforms show "Self-reported"
```

- **Edge cases:**
  - Offer fills or expires while I am writing → I keep my text and see "This offer just closed. Here are similar offers."
  - Creator below the offer's follower minimum → can still apply if the founder set it as "preferred" not "required"; if required, the Apply button explains why.
  - Offer is marked beginner-friendly → the follower minimum is hidden and a "Beginner-friendly" label is shown.
  - Creator verification code not found at check time → "We couldn't see the code yet. Platforms can take a few minutes. Try again." No penalty.
  - Same handle claimed by two accounts → the first verified claim wins; the second sees "Already claimed. Contact support" (operator alert).
  - Creator is also a founder → one account may hold both roles.
  - Under-18 attestation → terms require 18+ (checkbox at first application).
  - Newsletter creators → subscriber count and open rate are self-reported and labelled so; no ownership check in V1.
  - Offer is "commission-only" → the Apply screen repeats "No guaranteed pay" and requires a tick before sending.

---

### US-05 — Founder reviews and accepts; terms are frozen; the Creator Kit unlocks

- **ID:** US-05
- **Title:** Accept a creator and snapshot the terms
- **Description:** As a founder, I see applicants side by side and accept one or more. Accepting creates a deal with an unchangeable copy of the agreed terms, gives the creator their personal link page and kit, and (if I use a promo code) records the code.
- **Acceptance Criteria:**

```gherkin
Scenario: Review applications
  Given my offer has 3 applications
  When I open the applicant list
  Then each card shows: pitch, chosen angle, product-use answer, verified/self-reported handles,
        median views of the last 10 videos (with source label), formats, completed-deal count,
        active Brasspin deals, and average reply time (if any)
  And I can accept, decline, or ignore
  And no card shows a follower-based ranking or an earnings prediction

Scenario: Accept creates a deal
  When I accept an applicant
  Then a deal is created with a frozen copy of the terms and a terms hash
  And slots_filled increases by 1
  And the deal starts as "awaiting confirmation" and the creator is emailed "You're selected. Confirm the terms to start."
  And once the creator confirms, a tracking link is created for each deliverable and the Creator Kit is generated (US-07)

Scenario: Creator confirms the same terms
  Given I accepted an applicant
  Then the creator sees the frozen terms (base, ladders, caps, window, rights, dates, payment timing)
  And work starts only after the creator presses "Confirm these terms" within 72 hours (C-53)
  And if the creator does not confirm in time the slot reopens, the application becomes "expired_unconfirmed", and no reliability event is recorded
  And a material change after confirmation needs a new terms version that both parties accept (in V1 the only amendment is a deadline extension, F-45)

Scenario: Promo code per creator
  Given my offer uses per-creator promo codes
  When I accept an applicant
  Then I am asked for the code I created for them (for example in Stripe)
  And the code appears on their link page and in their kit
  And the code must be unique among my deals

Scenario: Experiment mode
  Given my offer has 3 angle cards and 3 slots and "Test each angle with a different creator" is on
  When I accept three applicants
  Then each deal is assigned a different angle by default and I can change it

Scenario: Slots are respected
  Given slots_total is 2 and slots_filled is 2
  When I try to accept a third creator
  Then I see "All spots are filled" and nothing changes

Scenario: Unreviewed applications auto-close
  Given an application has been "submitted" for 7 days
  Then it becomes "auto_closed"
  And the creator is told the founder did not respond
  And a "no response" event is recorded against the founder
```

- **Edge cases:**
  - Founder edits the offer after accepting → changes apply only to future acceptances; existing deals keep their snapshot.
  - Double-click accept → idempotent by `application_id` unique.
  - Founder declines → creator gets a short, kind, standardized decline email; no free-text reasons in V1.
  - Creator withdraws after acceptance but before posting → deal `cancelled`, slot reopens, logged as reliability event.
  - Founder accepts a creator whose handle is self-reported only → allowed; flagged visibly in the deal.
  - Promo code already used on another of the founder's deals → blocked with the conflicting deal named.
  - Founder has not replied → reminders at day 3 and day 6; the 24-hour response target is a recommendation, never a penalty; after 7 days the application auto-closes with a notice (no silent rejection).
  - Founder accepts more than 3 creators at once on a first offer → a gentle tip ("Start small, learn, then scale"); no block.

---

### US-06 — Creator delivers; optional draft link; post URL logged

- **ID:** US-06
- **Title:** Run the deliverables
- **Description:** As a creator, I see what I owe and by when, optionally share a private draft link, then paste the live post link. As a founder, I approve or request one fix.
- **Acceptance Criteria:**

```gherkin
Scenario: Deal workspace
  Given I am an accepted creator
  Then I see for each deliverable: due date, format, must-show, no-go, disclosure rule, my tracking link, status

Scenario: Optional draft step
  Given the offer requires a draft link
  When I paste an unlisted link (Loom, Google Drive, YouTube unlisted, TikTok draft share)
  Then status becomes "draft_submitted" and the founder is notified
  And the founder can "Approve draft" or "Request changes" with a short note (max 300 chars)

Scenario: Log the live post
  When I paste the post URL and select the platform
  Then the deliverable becomes "posted" with a timestamp
  And the measurement window starts for that deliverable
  And the URL is checked: is it a valid https URL on a supported platform

Scenario: Founder approval or silence
  When the founder does nothing for 3 days after posting
  Then the deliverable is auto-approved
  And when the founder requests a fix, the creator has 3 days to resubmit or it is "rejected"

Scenario: Disclosure
  Given the offer requires disclosure
  When I submit a post
  Then I must tick "My post clearly discloses this is paid (e.g. #ad)"
```

- **Edge cases:**
  - Post deleted after approval → integrity rule IR-11/IR-12 flags it; the founder is notified; base already earned stays unless the founder disputes within the statement window.
  - Creator posts on a different platform than agreed → allowed only if the offer lists it; otherwise blocked with explanation.
  - Cross-posts of the same deliverable → each is added as a post of that deliverable; views never add up across platforms (§10.7).
  - Creator pastes a link from someone else's account → on verified platforms we compare the handle to the verified account and mark "unverified post" if different.
  - Deliverable fully rejected → no base pay for it; prorated by approved count (§10.7).

---

### US-07 — The Launch Wrapper and tracked links

- **ID:** US-07
- **Title:** Creator link page, tracked links, and funnel proof without code
- **Description:** As a creator, I get one link per deliverable that opens a clean page with my name, my hook, the demo, the promo code and one button. As a founder, I see how many people viewed it, played the demo, copied the code and clicked through, before I install anything.
- **Acceptance Criteria:**

```gherkin
Scenario: Link format
  Given a deliverable exists
  Then it has a short link https://[SHORT_ORIGIN or APP_ORIGIN]/try/[code]
  And the path is a readable slug (creator handle plus product, 3–40 characters of lowercase letters, digits and hyphens) that is unique

Scenario: Launch Wrapper page
  When a visitor opens the link and the deal uses "wrapper" mode
  Then they see: the creator's name and verified-channel label, a "Paid partnership" label,
        a headline (the creator's hook line, default from the founder), a one-line subheadline,
        a demo video (click to load) or screenshots, the promo code with a "Copy" button and its
        offer text, one primary button, and a small "Powered by Brasspin" link
  And the page loads with no third-party scripts until the visitor presses play
  And no cookies are set by the page

Scenario: Creator personalises the hook
  Given I am the creator on an active deal
  When I edit my hook line (max 90 characters) and save
  Then the page updates within 60 seconds
  And I see the tip "Match this headline to the hook in your video."

Scenario: Funnel proof with no founder code
  Given visitors used my link
  Then the founder's results show: unique views, demo plays, code copies, outbound clicks
  And each number shows its source as "Brasspin link page"
  And conversion steps beyond the click show "Install the pixel or connect Stripe to see these"

Scenario: Outbound click carries attribution
  When a visitor presses the primary button
  Then an outbound click is recorded and they are redirected (302) to the founder's URL
  And the URL contains bp_ref=[click token] (a fresh opaque token for this click), UTM parameters (utm_content is the link slug) and, if configured, the coupon parameter

Scenario: Direct mode
  Given the deal uses "direct" mode
  When a visitor opens the link
  Then they are redirected (302) in under 150 ms p95 and a direct click is recorded

Scenario: Wrapper versus direct comparison
  Given two deals on the same offer use different modes
  Then the founder's results show outbound-click rate per view for the wrapper deal and
        clicks per post for the direct deal, labelled as different measures

Scenario: Bots are excluded
  When a known crawler, link preview or prefetch requests the link
  Then no view or click is counted

Scenario: Unique counts
  When the same visitor opens the same code twice within 30 minutes
  Then it counts as one unique view

Scenario: Creator Kit
  Given I am accepted
  Then my deal shows a Creator Kit with: the brief, the angle cards, the proof links,
        a beat sheet for the chosen format, an X thread outline, YouTube talking points,
        the disclosure line to use, my link, my promo code and the suggested call to action
  And every block has a Copy button
  And the kit says "Use your own voice. This is a guardrail, not a script."
```

- **Edge cases:**
  - Founder changes the destination URL → applies to future clicks; history keeps the old URL per click.
  - Link revoked (deal cancelled) → shows "This offer is no longer active" and a link to the founder's homepage after 5 seconds.
  - Visitor blocks scripts → views and outbound clicks are still recorded server-side; demo plays and code copies need script and are undercounted (stated in the results note).
  - Link shared in a private DM → previews fetch Open Graph tags only; no view counted.
  - Demo video host not on the allowlist (C-36) → rejected in the builder with the allowed hosts listed.
  - Creator writes a claim that breaks the founder's no-go list → there is no automatic check in V1; the founder can reset the hook line; every wrapper has a "Report this page" link.
  - Wrapper hook line contains a link or HTML → stripped; plain text only.
  - Founder has no promo code → the code block is hidden and the offer text is optional.
  - IP privacy → we store a daily-salted hash of the IP and user agent, never the raw IP (§11.4).

---

### US-08 — Conversions and revenue are captured by a pixel, a server event or a verified Stripe connection

- **ID:** US-08
- **Title:** Install the pixel, send events, or connect Stripe
- **Description:** As a founder, I choose how outcomes are counted: one snippet for signups, signed server events for anything, or a read-only Stripe key for paid customers and revenue. I never have to do all three.
- **Acceptance Criteria:**

```gherkin
Scenario: Install and verify the pixel
  Given I added the snippet to my site
  When I click "Verify installation" and open my site with ?bp_verify=[token]
  Then the dashboard shows "Pixel connected" with the time of the first ping

Scenario: Attribution handoff
  Given a visitor arrives at my site with ?bp_ref=[click token]
  Then the snippet stores bp_ref in a first-party cookie and local storage for the attribution window

Scenario: Conversion event
  When my page calls bd.track("signup") on the signup-confirmation page
  Then one conversion event is stored with the stored bp_ref
  And it is marked verification = "pixel"

Scenario: Server-side event
  When my backend POSTs a signed event (HMAC-SHA256) within 5 minutes of its timestamp
  Then it is accepted and marked verification = "server"
  And replaying the same event_id returns 200 and stores nothing new

Scenario: Domain check
  When an event arrives from a browser origin that is not the registered domain
  Then it is rejected with 403 and counted in "rejected events"

Scenario: Connect Stripe read-only
  Given I paste a restricted read-only Stripe key
  Then Brasspin checks it can read the objects it needs and shows "Stripe connected"
  And the key is stored encrypted and I can disconnect at any time
  And no write permission is ever requested or used

Scenario: Promo-code attribution
  Given a creator's deal has promo code CREATOR20 that I created in Stripe
  When a paid invoice or charge carrying that code appears
  Then it is stored as a purchase with verification = "stripe" and the amount net of tax
  And repeat payments by the same customer do not count as a new customer
  And a later refund reduces net revenue

Scenario: Verified revenue badge
  Given I turned on "Show verified revenue"
  Then my startup page shows "Verified net revenue, last 30 days" as a band or exact figure
        (my choice) with the last sync time
  And only USD payments are included; other currencies are listed as "not included"

Scenario: Commercial ladders require a verified source
  Given an offer has a conversion, customer or revenue ladder
  Then the founder cannot publish until a test event has passed, Stripe is connected, or a server event has been received
```

- **Edge cases:**
  - Safari/ITP and blockers can drop or shorten script-set cookies → the receipt states the attribution window and "some conversions may not be counted"; localStorage is a second store; server events and Stripe are the accurate paths.
  - Founder uses multiple domains → up to 3 registered domains per site (C-34).
  - No consent for non-essential cookies in the EU → snippet supports `data-require-consent`; it does nothing until `bd.consent(true)`.
  - Test signups → events with `test: true`, from localhost, or from the founder's or creator's email hash are excluded (IR-05, IR-07).
  - Same user converts twice → counted once per `(site, user_ref, event type)` when `user_ref` is sent.
  - Event with unknown `bp_ref` → stored but excluded ("unknown_ref").
  - Stripe key revoked or invalid mid-deal → founder and creator are told; the statement states the date the connection stopped (IR-22).
  - A code is shared publicly and used by people the creator never reached → counted as redeemed (we measure redemption, not influence); the receipt says so.
  - Founder uses Paddle, Lemon Squeezy or Polar for their own billing → use signed server events in V1; direct adapters are V1.1.
  - Subscription versus one-time purchases → a "paid customer" is a customer's first successful payment with the code; revenue is the sum of successful payments with the code in the attribution window net of refunds; the statement never labels this "MRR".

---

### US-09 — Views and evidence are captured at the end of the window

- **ID:** US-09
- **Title:** Metric snapshot and evidence
- **Description:** At the end of each measurement window, the system captures views from supported APIs, and the creator can add labeled evidence for anything the API cannot see.
- **Acceptance Criteria:**

```gherkin
Scenario: YouTube views are verified
  Given a posted deliverable on YouTube
  When the window ends
  Then the system reads public view count via the YouTube Data API
  And stores a snapshot with verification = "verified", source = "api"

Scenario: Other platforms are creator-reported until verified by API
  Given a posted deliverable on TikTok, Instagram or X
  When the window ends
  Then the creator is asked to enter views and upload up to 5 screenshots (5 MB each)
  And these are stored with verification = "creator_reported"

Scenario: Founder decides what counts
  Given a statement would include creator-reported numbers
  Then the founder has 3 days to "Accept" or "Exclude" them
  And if the founder does nothing the statement is issued excluding them,
      with a visible line "Would add $X if accepted"

Scenario: API unavailable
  When the YouTube API fails
  Then the job retries hourly for 24 hours
  And after that the creator may add creator-reported numbers instead
```

- **Edge cases:**
  - View count drops between snapshots → keep the latest verified value, raise IR-09 flag.
  - Private/unlisted/deleted video → "Not publicly visible"; creator-reported path with evidence.
  - Screenshot is not an image or exceeds limits → rejected with clear message; EXIF stripped on upload.
  - Creator disagrees with the founder excluding numbers → they can acknowledge the statement or dispute it (US-11).
  - Quota exhausted (default 10,000 units/day [S9]) → snapshot jobs are paced and queued; at expected volume we use ~1 unit per video [S9].

---

### US-10 — The system calculates what is owed and issues a statement

- **ID:** US-10
- **Title:** Auto-settle (Performance Escalators)
- **Description:** When the window closes, the system runs the agreed terms through the settlement engine and sends both parties the same itemised statement. Throughout the window, both parties could already see the provisional ladder.
- **Acceptance Criteria:**

```gherkin
Scenario: Live progress before settlement
  Given a deal with a performance ladder is in its measurement window
  Then the creator and the founder see each ladder with the current value, the next unlock and what remains
  And a banner says "Provisional until your statement is issued"
  And when a tier is reached each party gets one email (at most one per day per deal)

Scenario: Statement issued
  Given all measurement windows for a deal have ended and the founder review period is over
  When the settlement job runs
  Then a statement version 1 is created with itemised lines and one total
  And both parties are emailed the same link
  And the statement shows inputs: approved deliverables, views by source, conversions by source,
        paid customers and net revenue by source

Scenario: Anonymized event log
  Given a deal has link and conversion events
  Then both parties can open a log of timestamps, event kinds, sources and "counted" or the exclusion reason
  And the log holds no personal data and no event can be removed without an audit row

Scenario: Deterministic math
  Given the same terms and metrics
  Then the engine returns the same lines, total and inputs hash every time

Scenario: Worked example A (views ladder; base $500 for 5 videos; best-deliverable tiers $100/$250/$500 at 100k/250k/500k views; bonus cap $500; total cap $1,000)
  Given d1 has 120,000 verified TikTok views and 90,000 verified Instagram views (cross-post)
  And d2 has 480,000 verified views, d3 8,000, d4 500 (below the 1,000-view gate)
  And d5 has 1,200,000 creator-reported YouTube views the founder did not accept
  Then base is $500.00, bonus is $250.00 (d2 reaches the 250k tier), total is $750.00
  And the statement shows "Would add $250.00 if the creator-reported views were accepted"

Scenario: Worked example B (customer and revenue ladders; base $150; +$150 at 10 paid customers; +$400 at $1,000 net revenue; total cap $700)
  Given the creator's code has 12 paid customers and $1,200 net revenue after refunds, both verified by Stripe
  Then base is $150.00, bonus is $550.00, total is $700.00
  And with 9 customers and $999.99 the total is $150.00 because the base is guaranteed and nothing is unlocked

Scenario: Commercial ladders never use creator-reported data
  Given the creator reports 20 customers that no verified source shows
  Then they are not counted and the statement says so

Scenario: Caps apply in order
  Given bonuses total $200 and the bonus cap is $150
  Then a "Bonus cap applied" line of -$50 appears before the total cap is checked

Scenario: Partial delivery is prorated
  Given 3 of 5 deliverables were approved and the base is $500
  Then base payable is $300.00 (rounded down to the cent)
```

- **Edge cases:**
  - No approved deliverables → no statement; deal becomes `lapsed`.
  - Flagged conversions (integrity) → excluded and listed as "under review"; statement v1 issues without them; a corrected version may be issued when cleared.
  - Refund after the statement → no clawback in V1 (stated in the terms the creator saw); the founder chose the measurement window knowing this.
  - Terms invalid at settlement time (should be impossible) → job fails loudly, operator alerted, no statement issued.
  - Founder mismatch claims after issue → they use "Revise statement" with a reason (US-11); each revision adds a version and there is no cap.
  - Rounding → integer cents, floor on proration; never fractional cents.
  - A tier is reached and then lost (refund before settlement) → the progress meter drops; the unlock email says "provisional"; only the statement is final.
  - Offer has a commercial ladder → the builder defaults the measurement window to 30 days and the Statement shows the date of the last data sync.

---

### US-11 — Payment handshake: mark paid, acknowledge, dispute

- **ID:** US-11
- **Title:** Pay off-platform and confirm
- **Description:** The founder pays the creator directly and marks it paid. The creator confirms receipt or flags a problem. No escrow, no mediation, a visible record.
- **Acceptance Criteria:**

```gherkin
Scenario: Founder marks paid
  Given a statement is issued
  When I enter method (PayPal / Wise / bank / Stripe / other), a reference, and the amount paid
  Then the status becomes "paid_marked" and the creator is emailed "Your payment was marked as sent"

Scenario: Amount mismatch warning
  Given I enter an amount different from the statement total
  Then the creator sees "Marked paid: $X. Statement total: $Y."

Scenario: Creator acknowledges
  When I click "I received it"
  Then the deal is "completed" and the receipt is created

Scenario: Creator disputes
  When I click "There's a problem" within 7 days and choose a reason
  Then the deal is "disputed", both are notified, and the dispute count is recorded
  And Brasspin does not mediate or hold funds

Scenario: Silence
  Given 7 days pass after "paid_marked" with no creator action
  Then the deal becomes "completed_unacknowledged"
  And it does not count toward "confirmed settlements"

Scenario: Founder does not pay
  Given 7 days pass after the statement with no "mark paid"
  Then both parties get a reminder
  And at 14 days the deal is marked "payment overdue" on the founder's Pay Record
```

- **Edge cases:**
  - Creator receives money but never clicks → `completed_unacknowledged`; no penalty to the founder's timeliness (the money was marked on time).
  - Founder clicks "paid" falsely → creator disputes; the Pay Record shows a dispute count (only counts, never free text).
  - Partial payment → founder enters the amount; creator may acknowledge or dispute.
  - Revise statement → a new version supersedes the previous one; every version stays visible; the creator must acknowledge the new version. Versions are sequential and there is no cap (R14).
  - Currency other than USD → V1 is USD statement only; payment method can be any, the founder converts off-platform.
  - Fraud suspicion → operator can void a receipt (audit logged).

---

### US-12 — Verified receipt, two records, and one-tap feedback

- **ID:** US-12
- **Title:** Receipt, Proof Record, Pay Record, feedback
- **Description:** A confirmed deal creates a receipt. Receipts build a creator's Proof Record and a founder's Pay Record, shown with honest labels. Both sides can leave one-tap feedback that only appears as counts.
- **Acceptance Criteria:**

```gherkin
Scenario: Receipt created
  Given a creator acknowledged the statement
  Then a receipt page exists with: startup, creator (if opted in), deliverables, funnel (views, clicks, conversions, customers, revenue where available),
        total paid, payment timeliness, and verification labels
  And the page is private until the creator publishes it

Scenario: Creator opts in, founder controls spend visibility
  When the creator toggles "Make this receipt public"
  Then /r/[id] is public with a share card
  And the exact dollar amount and cost per outcome show only if the founder allowed it

Scenario: Proof Record shows counts first
  Given a creator has 2 confirmed receipts
  Then their profile shows raw counts ("2 receipts, 41 verified signups")
  And averages (e.g. cost per signup) appear only after 3 confirmed receipts

Scenario: Levels are earned, not bought
  Given a creator has 1, 5 or 15 confirmed receipts
  Then they show "Verified finisher", "Proven" or "Trusted" respectively
  And no level is shown with fewer receipts

Scenario: Pay Record is private until enough history
  Given a founder has fewer than 3 confirmed settlements
  Then creators see only "N settled deals", never a rate or a score

Scenario: One-tap feedback
  Given a deal is completed
  Then each party sees three yes/no chips:
        founder about creator: "Delivered on time", "Easy to work with", "Would rebook"
        creator about founder: "Paid on time", "Clear brief", "Would work together again"
  And feedback is optional, has no free text and no stars
  And it appears publicly only as counts after 3 responses ("5 of 6 founders would work with her again")

Scenario: Honest labels
  Then every number shows its source: "link page", "pixel", "server event", "Stripe", "YouTube API", or "creator-reported"
  And the page includes the attribution window and a plain-language limitation note
```

- **Edge cases:**
  - Creator wants a receipt removed → they can unpublish any time; the underlying record stays for audit.
  - Founder objects after publication → they can contact support; operator may unpublish for factual errors only.
  - A disputed deal → no receipt; counts toward dispute count; feedback is disabled.
  - Receipt voided for fraud → public page shows "This receipt was withdrawn" without details.
  - Search engines → public receipts are indexable only if the creator ticks "allow search engines".
  - Feedback given by a party whose counterpart disputed → ignored.

---

### US-13 — Lateness is handled automatically and fairly

- **ID:** US-13
- **Title:** Overdue deliverables and lapsing
- **Description:** If a deliverable is late, the system reminds, allows a short grace period, and lets the founder reopen the slot, without punishing creators automatically.
- **Acceptance Criteria:**

```gherkin
Scenario: Reminders
  Given a deliverable is due in 2 days
  Then the creator gets one reminder
  And on the due date a second reminder is sent

Scenario: Overdue flag and grace
  Given the due date passed
  Then the deliverable is flagged "overdue" and the founder is told
  And the creator has 3 days of grace

Scenario: Founder action
  Given grace has ended
  When the founder clicks "Cancel and reopen the spot"
  Then the deal is "cancelled", the slot is available again, and a reliability event is logged

Scenario: Automatic lapse
  Given a deliverable is more than 7 days past due and the founder did nothing
  Then the deal is "lapsed" and the slot reopens automatically
  And one "missed deadline" event is recorded for the creator

Scenario: No automatic suspension
  Given a creator has missed deadlines
  Then no account restriction is applied in V1
  And the founder sees the creator's completion count on future applications
```

- **Edge cases:**
  - Creator posts during the grace period → the deliverable proceeds normally; flagged "late" on the receipt.
  - Founder was unresponsive (didn't approve draft) → a founder-caused delay extends the due date by the delay and no reliability event is logged against the creator.
  - Deal partially delivered when lapsed → base prorated by approved deliverables (US-10).
  - Time zones → all due dates stored UTC; displayed in the viewer's time zone.
  - Cancelled by mutual email reply → not supported in V1; use the cancel button.

---

### US-14 — See what worked; rebook for free or run it again

- **ID:** US-14
- **Title:** Results, winners, notes, rebook and duplicate
- **Description:** After a deal, the founder sees what happened at each step from view to revenue, marks winners, writes what they learned, and can rebook the same creator in one click or duplicate the offer for a new public listing.
- **Acceptance Criteria:**

```gherkin
Scenario: Results across the funnel
  Given a deal has data
  Then the founder sees steps in order: Content (views) → Engagement (self-reported only) → Traffic (outbound clicks)
        → Acquisition (signups) → Commercial (paid customers, revenue)
  And each step shows its source label and the step-to-step rate when the step has at least 50 events

Scenario: Where it leaks
  Given at least two consecutive steps have at least 50 events each
  Then the page names the largest relative drop and one plain suggestion
  And it never compares the founder to an industry average

Scenario: Compare creators, angles and formats
  Given an offer has several deals
  Then a table shows each deal with its angle, format, views, outbound clicks, signups, customers and cost per outcome
  And cost per outcome shows "—" until there are at least 3 outcomes

Scenario: Mark a winner
  When I mark a deliverable as "Winner"
  Then it is highlighted, I can copy its post URL, and I see a reminder of the usage rights and Spark code on file

Scenario: Write what you learned
  When I add a note (max 500 characters) on a deal
  Then it is shown on the rebook screen and in the next duplicate of the offer

Scenario: Free rebook
  Given a deal with creator X is "completed"
  When I click "Rebook X"
  Then a new draft deal is created with the same terms and a pre-assigned creator
  And I can edit terms and dates
  And no listing fee is charged
  And the offer is private and never appears on the public board
  And the creator receives an invitation they can accept or decline

Scenario: Duplicate to a new public offer
  When I click "Run it again"
  Then a new draft offer is created with the same content and my notes
  And publishing it follows the normal rules (founding slot or $39)

Scenario: Creator declines a rebook
  Given the creator declines
  Then the deal is "cancelled" with reason "declined" and no reliability event is logged
```

- **Edge cases:**
  - Rebook of a creator who has been removed or deleted their account → button hidden.
  - Rebooking from a disputed deal → not available.
  - Founder abuses free rebook to avoid listing fees → expected and allowed. Rebooks stay free; it is the retention loop.
  - Terms with a customer or revenue ladder → Stripe or server events must still be connected.
  - Halo effect → the results page says: "Some people search for your name instead of clicking. Check direct and branded search traffic too."
  - Views are high and clicks are low → the page says what that pattern usually means and offers "Match the link headline to the video hook"; it never claims a cause.
  - Tracking gaps (blockers, Safari) → one line states the gaps; counts are lower bounds.

---

### US-15 — Everyone always knows what happens next

- **ID:** US-15
- **Title:** Lifecycle emails, tier unlocks and listing expiry
- **Description:** Transactional emails keep both sides moving without manual follow-up, including results emails at day 7 and day 14 and a single email when a bonus tier unlocks.
- **Acceptance Criteria:**

```gherkin
Scenario: Day 7 results email
  Given a deliverable was posted 7 days ago
  Then the founder receives: link-page views, outbound clicks, conversions by source, spend so far,
        a plain line on where the funnel leaks (if any), and two buttons: "Rebook this creator" and "Run it again"

Scenario: Day 14 final results email
  Given the measurement window ended
  Then the founder receives a final summary and a link to the statement

Scenario: Tier unlocked
  Given a bonus tier is reached for the first time
  Then both parties receive one email "A bonus unlocked: $X (provisional)"
  And no more than one such email is sent per deal per day

Scenario: Listing expiry
  Given a paid listing reaches day 30 with at least 1 application
  Then it expires and the founder sees "Run it again"

Scenario: Zero-applicant guarantee
  Given a paid listing reaches day 30 with 0 applications and has not been extended
  Then it is extended once by 30 days at no charge
  And the founder is told why
  And the same promise was shown at checkout

Scenario: Email rules
  Then every email has a plain-text version, a clear single action, and an unsubscribe for non-transactional mail
  And no email is sent twice for the same event (outbox idempotency key)
```

- **Edge cases:**
  - Bounce or spam complaint → suppress the address; in-app banner for critical flows.
  - Email delivery down → outbox retries with backoff for 24 hours, then alerts the operator.
  - Founder has unsubscribed from results emails → statement and payment emails are transactional and still sent.
  - Daylight-saving and time zones → schedule by UTC instants, not local times.
  - Several tiers unlock at once → one email listing them.

---

# 7. Features and functionality

## 7.1 How to read this section

- **Tier** (§15.1): **Core** = the money ledger, protected, never cut. **Accel** = accelerators that make the product feel unlike anything else; built in V1 in the order of the cut line (§15.3). **FF** = fast-follow, D15–D21. **V2** = later.
- **Pri:** P0 must ship at launch. P1 ships if the cut line allows. **Diff** = differentiating.
- **Size:** S ≤ 0.5 day, M ≈ 1 day, L ≈ 2 days of builder-plus-agent time. These are planning estimates, not measurements.
- **Src:** where the idea came from: Brief = original brief; T1–T4 = the four research reviews; WR = the Launch Wrapper critique; ESC = the Performance Escalator critique; v1.0 = already in the first baseline.
- "Done" means every acceptance bullet passes in an automated test or a recorded manual check.

## 7.2 In-scope features (V1)

### 7.2.1 Core ledger (protected)

| ID | Feature | Why | Spec | Done when | Pri · Size · Src |
|---|---|---|---|---|---|
| **F-01** | Auth and roles | Zero-friction entry; one person can be founder and creator | Email magic link (15-min, single use), optional Google sign-in. Session 30 days rolling. `is_founder`, `is_creator` flags set by action. One onboarding question: "Post offers or get paid for content?" | US-01/04 sign-in tests pass; token reuse blocked | P0 · M · v1.0, T3 |
| **F-02** | Startup profile | Trust context | Name, website, one-liner (≤120), logo, country. Optional "Show verified revenue" (F-33). | Fields validate; logo ≤1 MB png/jpg/webp | P0 · S · v1.0 |
| **F-03** | Offer builder (single form) | Publish in ≤3 min | 8 required fields; Advanced: angle cards (≤3), proof vault (F-27), suggested CTA, "product in the first 15 seconds" toggle, link-page settings (F-13), formats, regions, languages, beginner-friendly, follower minimum, experiment mode (F-35). Templates by startup type and "Launch week push". Autosave. Split nudge for budgets ≥ C-46. | US-01 passes | P0 · L · v1.0, T1, T3 |
| **F-04** | Pay block and Performance Escalator builder | Clear, settleable pay; the founder sees the maximum they can owe | Base pay for N deliverables. Ladders (§7.5): views, paid customers, net revenue, per-conversion. Caps (bonus, total). Window 7/14/30 days. Labels: "Cash + open to equity discussion" (F-37), payout schedule (F-38). Terms serialised as `Terms` (Appendix E). | Invalid combinations rejected with specific messages; golden tests and property tests pass | P0 · L · Diff · v1.0, ESC |
| **F-05** | Listing payment and founding cohort | Only revenue | First 30 founders: first listing free + badge. Else Polar checkout $39 for 30 days. Webhook, idempotent, reconciliation. | US-02 passes | P0 · M · v1.0 |
| **F-06** | Public board and offer pages | Free distribution | `/offers` filters (niche, format, region, language, beginner-friendly, pay type, "has performance bonus"), indexable pages with structured data, OG card. Hero copy is outcome-first ("Get paid $150–$1,000 to demo AI and SaaS tools. Zero cold DMs."), shown only while live offers match the range. | US-03 passes; Lighthouse SEO ≥ 90 | P0 · M · v1.0 |
| **F-08** | Creator application and just-in-time profile | Lowest supply friction | US-04 form incl. angle pick, product-use answer, formats, audience countries (self-reported). | US-04 passes | P0 · M · v1.0, T2 |
| **F-09** | Social handle verification | Trust signal without heavy integrations | YouTube: public API key and a code in the channel description (no creator login). X, TikTok and Instagram: a code in the bio where the platform allows it, otherwise self-reported with a clear label; API connection through F-40 once approved. The status label appears everywhere. | Verified or self-reported label correct on every surface | P0 · M · v1.0 |
| **F-10** | Applicant review, slots, terms snapshot | Core decision | Cards with proof signals (F-31); accept/decline; slot counter; snapshot + hash; 7-day auto-close. | US-05 passes | P0 · M · v1.0 |
| **F-47** | **Creator terms confirmation** | Neither side can silently change the deal; the creator agrees before work starts; the founder's agreement is the published offer (R22) | After the founder accepts, the deal waits in `awaiting_confirmation`; the creator sees the frozen terms (base, ladders, caps, window, rights, dates, payment timing) and presses "Confirm these terms" within C-53 hours; otherwise the slot reopens with no reliability event. Material changes after confirmation need a new terms version both parties accept (V1: deadline extension only, F-45). | US-05 confirmation scenario passes | P0 · S · ChatGPT PERD §12.3 |
| **F-11** | Deal workspace and deliverables | One place to run the deal | Due dates, status, draft link, post URL, disclosure checkbox, one-time fix request, 3-day auto-approve. | US-06 passes | P0 · M · v1.0 |
| **F-12** | Overdue engine | Replaces chasing | Reminders, 3-day grace, auto-lapse at 7 days past due, reliability events. No suspensions. | US-13 passes | P0 · M · v1.0 |
| **F-15** | Metric snapshots and evidence | Verified where possible; honest labels elsewhere | YouTube Data API snapshot at window end; creator-reported + screenshots otherwise; founder accept/exclude. Platform adapters in F-40. | US-09 passes | P0 · M · v1.0 |
| **F-16** | Integrity engine | Honest numbers | IR-01–IR-22 (§10.9), deterministic, logged. | Unit test per rule | P0 · M · Diff · v1.0, ESC |
| **F-17** | Auto-settle engine and statements | Removes bonus-math trust gap | Appendix E (v1.1 engine with customer and revenue ladders); versioned statements; inputs hash; shared page and email. | US-10 passes; 14 reference tests and the monotonic property test green | P0 · M · Diff · v1.0, ESC |
| **F-18** | Payment handshake | Closes the no-escrow gap | Mark paid, acknowledge, dispute, auto-unacknowledged, overdue logging. | US-11 passes | P0 · M · Diff · v1.0 |
| **F-19** | Receipts, Proof Record, Pay Record | Portable reputation | Receipt page; opt-in public page; spend visibility; counts before averages; share card; verification labels. | US-12 passes | P0 · M · Diff · v1.0 |
| **F-21** | Notifications and outbox | No chasing | Resend, idempotent outbox, catalog §8.5. | US-15 passes | P0 · M · v1.0 |
| **F-22** | Trust and safety basics | Legal floor | Terms/Privacy, report button (also on every link page), disclosure requirement, prohibited list, unpublish, audit. | Pages live; report flow works | P0 · S · v1.0 |
| **F-14** | Conversion pixel and event API | Outcomes for any billing system | `p.js` (<3 KB gz), first-party storage, `bd.track()`, consent mode, verify flow, HMAC server events, domain check, idempotent. | US-08 passes | P0 · M · Diff · v1.0 |
| **F-20** | Rebook and duplicate | Retention | Free rebook (pre-assigned), duplicate to new listing, "what I learned" notes carried. | US-14 passes | P0 · S · v1.0, T1 |

### 7.2.2 Accelerators (built in V1; ordered by the cut line)

| ID | Feature | Why | Spec | Done when | Pri · Size · Src |
|---|---|---|---|---|---|
| **F-13** | **Launch Wrapper** and tracked links (§7.4) | The creator's link becomes a conversion page and a funnel-proof instrument; every shared link markets Brasspin | `/try/[code]` modes **wrapper** and **direct**; hook line, demo video, promo code pill, tracked CTA; telemetry (view, play, copy, outbound click); bot filter; daily-salted visitor hash; no cookies on the page; footer link; wrapper preview for outreach (F-34). | US-07 passes; direct redirect p95 ≤150 ms; wrapper LCP ≤2.0 s on 4G profile | P0 · L · Diff · WR, T1, T2 |
| **F-24** | **Stripe-verified commercial attribution** (§7.5.4) | Makes paid-customer and revenue ladders real, with no code for the founder beyond a code per creator | Restricted read-only key (encrypted), per-creator promo code, 15-minute poll of paid invoices/charges, refund hold, net of tax, lapse handling; fallback signed server events with `value_cents`. | US-08 Stripe scenarios pass; Day-1 spike confirms objects (§10.12) | P1 · L · Diff · ESC, T3 |
| **F-25** | **Escalator experience** (§7.5.2–7.5.3) | Founders feel safe; creators feel motivated | Presets, plain-language "most you could pay", creator earnings ladder, **earnings simulator**, **live progress meter**, tier-unlock emails, provisional labels, bonus lifecycle. | US-04 and US-10 live-progress scenarios pass | P0 · L · Diff · ESC, T2 |
| **F-26** | **Creator Kit** (§7.6) | Faster, better first posts; fewer rejected drafts | Deterministic kit built on acceptance from offer fields: brief, angles, proof links, beat sheet, X outline, YouTube points, disclosure copy, link, code. Static format templates. Copy buttons. No LLM. | US-07 kit scenario passes | P0 · M · T1, T2 |
| **F-27** | **Hook & Proof Vault and Angle templates** (§7.6.2) | Founders supply raw proof; creators get hooks that fit | Up to 8 proof links by type (demo, MRR screenshot, viral post, customer proof, press); angle templates ("Underdog story", "Problem to demo", "MRR flex") that prefill but never lock. | US-01 advanced scenario passes | P1 · M · T1, T4 |
| **F-28** | **Format Library** `/formats` (§7.6.3) | SEO surface; helps both sides choose a format | ~10 static pages: what it is, when it fits, a typical beat sheet, example hook patterns, what to measure. Hand-written, no examples copied from real accounts. | Pages live; each links to "Post an offer using this format" | P1 · M · T4 |
| **F-29** | **Offer Economics Check** and public ROI calculator (§7.7) | Founders price offers sensibly; creators price themselves; free lead magnet | Max-CPM, break-even and "what would 3 × split look like" inside the builder (private); public `/tools/creator-roi-calculator` with transparent assumptions; no forecasts. | Both compute from stated inputs only; copy audit passes | P1 · M · T3, T4 |
| **F-30** | **Campaign Results** and Funnel Leak Finder (§7.8) | The founder sees what happened and what to do next; drives rebooks | Content → Engagement → Traffic → Acquisition → Commercial steps with source labels; per-creator/angle/format comparison; Winner flag; notes; deterministic leak finder with volume floors; halo note; Day-7/14 emails. | US-14 passes | P0 · L · Diff · T1, T2, T4 |
| **F-31** | **Proof signals on applications** | Faster, safer decisions | Median views of last 10 posts (YouTube computed; others self-reported), formats, verified handle, active-deals bandwidth band, completed count, founder reply time. Optional effective rate (base ÷ median views of the last 10 posts, per 1,000 views) appears only when the source is verified, with its date and "historical, not a guarantee". | US-05 first scenario passes | P1 · M · T2, T3 |
| **F-32** | **Two-sided structured feedback** | Reputation beyond payment | Three yes/no chips each side; counts shown only after 3 responses; private until then. | US-12 feedback scenario passes | P1 · S · T2 |
| **F-33** | **Verified Net Revenue badge** | Credibility with creators; shareable | Founder opt-in; "Verified net revenue, last 30 days" from the Stripe connection; band or exact (founder's choice); last sync shown; USD only. | US-08 badge scenario passes | P1 · S · Diff · T3 |
| **F-34** | **Seeded "Claim and Publish"** (§7.9) | Solves cold start on the founder side | Operator script creates pre-filled draft offers and a wrapper preview for ≈15 target founders; `/claim/[token]` transfers ownership after email verification. Tokens expire (C-44). | Claim e2e test; token single-use | P0 (for launch) · M · T1, T3 |
| **F-35** | **Experiment mode** | Teaches founders to test angles | "Test each angle with a different creator" toggle; default angle assignment on accept; results compare by angle. | US-05 experiment scenario passes | P1 · S · T4 |
| **F-36** | **Creator capability and levels** | Matches without a matching engine | Formats, niches, languages, audience countries (self-reported), levels "Verified finisher / Proven / Trusted" at 1/5/15 receipts (counts first), reply-time badge for founders. | Labels correct at thresholds | P1 · S · T2, T3 |
| **F-37** | **"Cash + open to equity discussion" label** | Many founders want this; no admin | Label only: a pill and a one-line note. No percentages, vesting or paperwork. Not part of settlement. **Legal-review flag** (O-12) before enabling. | Label renders; does not change `Terms` | P1 · S · WR/equity critique |
| **F-38** | **Payout schedule labels** | Sets expectations | "On completion" or "Batch of N (prorated)" (engine behaviour); non-binding 50/50 helper text. Interim statements in V1.1. | Appears on offer and statement | P1 · S · T3 |
| **F-39** | **Featured Boost** (built dark) | Second revenue line, ready after Gate A | $99 for 30 days, pinned first on board for matching filters, labelled "Featured". Behind flag `featured_boost`. | Flag off by default; tests pass | P1 · S · T3 |
| **F-40** | **Social API adapters behind flags** | Verified views beyond YouTube | Adapters for YouTube (live), X, TikTok, Instagram; each behind its own flag; app reviews submitted at D5–D6; ship dark until approved. | Adapter contract tests with recorded fixtures | P1 · L · T1, T2 |
| **F-41** | **Newsletter as a channel** | Fits indie-hacker audiences | Platform "newsletter"; subscribers and open rate are creator-reported and labelled so; link page and clicks work as for any channel. | Platform selectable end to end | P1 · S · T3 |
| **F-42** | **Time-to-value instrumentation** | We can see whether the experience is excellent | Events `time_to_first_offer_published`, `time_to_first_application`, `time_to_first_accept`, `repeat_offer_within_30d`, fill rate, qualified applications per offer, on-time delivery rate. | Dashboard in PostHog; event tests | P0 · S · T3, T4 |
| **F-43** | **Footer feedback and upvote link** | Cheap roadmap signal | A footer link to a public board (Canny-style link or a Tally form). No in-app voting engine. | Link live | P1 · S · T3 |
| **F-44** | **Distribution-fit check** | Stops founders spending on a product that is not ready for creator traffic | Five yes/no questions in the builder (can value be shown on screen in under 60 seconds; can a new user reach a first result in under 5 minutes; is there a problem a specific audience talks about; is there a free trial or instant demo; is sign-up, pricing and support ready for strangers). A static table returns advisory suggestions (format and channel ideas, or "fix this first"). No score; never blocks publishing. | US-01 fit-check scenario passes | P1 · S · ChatGPT PERD §2.3, §7.1 |
| **F-45** | **Deadline extension request** | Anti-ghosting that is fair to creators | Creator may request one extension per deliverable, up to C-54 days, before the due date; founder accepts or declines; no answer within C-55 hours auto-grants up to 3 days and is logged. No reliability event. The only amendment allowed after confirmation in V1. | Extension e2e test passes | P1 · S · ChatGPT PERD §12.6 |
| **F-46** | **Anonymized event log** | Creators can see that no event was silently dropped; founders can see what was counted | Per deal: timestamp (UTC), kind, source, "counted" or exclusion reason; no personal data; CSV export; attached to the statement. | Log matches the statement inputs exactly | P0 · S · Gemini PERD §8 |
| **F-23** | Operator console (minimal) | Stay self-service | `/ops`: disputes, integrity flags, void receipt, unpublish, suspend user, claim-token issuer, audit log. | Every action writes audit rows | P1 · M · v1.0 |
| **F-07** | Creator alerts | Supply retention | Double opt-in; weekly digest; one-click unsubscribe. | US-03 alerts scenario passes | P1 · S · v1.0 |

> **Not built in V1 despite being requested** is recorded in Appendix G with reasons.

## 7.3 V1.1 fast-follow (D15–D21 and following weeks; each behind a flag)

| ID | Item | Trigger |
|---|---|---|
| V1.1-1 | Enable TikTok and Instagram adapters (F-40) as app reviews are approved | Platform approval [S10][S11] |
| V1.1-2 | Enable X adapter at scale | Cost acceptable [S12] |
| V1.1-3 | Direct billing adapters (Paddle, Lemon Squeezy, Polar) for founders who do not use Stripe | ≥5 founder requests |
| V1.1-4 | Interim statements (prorated mid-window) | Founders with 30-day windows ask |
| V1.1-5 | Public founder Pay Record rates | ≥3 settlements each |
| V1.1-6 | Featured Boost on | Gate A passes |
| V1.1-7 | `/vs/[competitor]` pages (every claim sourced and dated) | After a source audit |
| V1.1-8 | Sponsor slots on `/formats` and the digest | Traffic ≥ 2,000 visits a week |
| V1.1-9 | Weekly digest improvements | Open-rate data |
| V1.1-10 | Qualified-click milestone ladder | Only if bot defences (IR-01, IR-02) prove out; clicks are the weakest and most gameable signal (D-36) |

### 7.3.1 v1.3 proposals (not scheduled; each needs founder approval before any build)

| ID | Item | Why | Impact if approved |
|---|---|---|---|
| **F-48** | Creator booking link (`/book/[handle]`): one public page with a creator's published terms and past receipts, so founders can invite directly | Creators want one link for bios; could feed the rebook loop | New public screen; reuses Proof Record data and the invite flow (free for first hire only if D-07 allows; otherwise a normal listing). A new feature, so it follows §1.5 change control |
| **F-49** | Creator pay preference (optional: flat fee, flat plus bonus, performance only, no preference) | Lets the board show preferred deal types first | One nullable column on the creator profile; reorders the board, never filters. Cut-first item |

Neither is part of the V1 scope or timeline.

## 7.4 Launch Wrapper: deep specification

### 7.4.1 What it is, and what it is not

The Launch Wrapper is the page a creator's link opens. It is a **promo bridge with telemetry**. It exists for four jobs: (1) make the click feel safe and specific ("this came from a person I trust, with their code"), (2) give the founder **funnel proof before any code is installed**, (3) give the creator a place to match the page headline to the video hook, and (4) carry a small "Powered by Brasspin" link so every shared link finds new founders. It is **not** a silver bullet and not a moat; it is a quiet, fast, honest page. We measure whether it beats a direct redirect (§7.4.6) and keep the winner as the default.

**Cut:** the iframe sandbox ("Mode A") with an embedded interactive demo. Reasons are in Appendix G.

### 7.4.2 Page anatomy (mobile first, one column)

| Order | Element | Rules |
|---|---|---|
| 1 | Creator identity row | Avatar, display name, verified-channel label (Verified · YouTube, or Self-reported). "Paid partnership" tag always visible. |
| 2 | Headline | The creator's **hook line** (≤90 chars, plain text). Default is the founder's suggested line. Edit tip: "Match this headline to the hook in your video." |
| 3 | Subheadline | One line, founder-set (≤120). |
| 4 | Demo | Founder's ~45-second video (allowlisted hosts, C-36) shown as a poster image; nothing third-party loads until the visitor presses play. Fallback: up to 3 screenshots. |
| 5 | Promo code pill | If a code exists: code, "Copy" button, offer text ("20% off for 3 months"). |
| 6 | Primary button | Founder-set label (default "Try it"); outbound click goes through §7.4.4. |
| 7 | Disclosure | "Paid partnership between [Creator] and [Startup]." |
| 8 | Footer | "Powered by Brasspin" linking to `/offers?ref=wrapper_[code]`; "Report this page". |

Performance and privacy: server-rendered HTML, one small inline script, no cookies, no third-party requests before the visitor presses play, LCP ≤ 2.0 s on a mid-tier phone profile.

### 7.4.3 Telemetry

| Event | When | Notes |
|---|---|---|
| `view` | Page render (server side, after bot filter) | Unique per visitor hash per code per C-20 window |
| `video_play` | Play pressed | Client event, undercounted without script |
| `coupon_copied` | Copy pressed | Client event |
| `outbound_click` | Primary button | Counted server-side on the redirect hop; this is the click used by IR-02 and IR-10 |
| `direct_click` | Direct-mode hit | Counted as a click equally |

Every event is stored with the deliverable, the daily-salted visitor hash, the country (coarse), and the source label "link page". Funnel proof shown to the founder: *Views → plays → code copies → outbound clicks*, for example "640 → 310 → 210 → 180". Steps beyond the click show "Install the pixel or connect Stripe to see these".

### 7.4.4 Outbound redirect contract

`302` to the founder's URL with `bp_ref=[click token]` (a fresh opaque token minted for each outbound click), UTM (`utm_source=brasspin`, `utm_medium=creator`, `utm_campaign=[offer slug]`, `utm_content=[code]`), and, if configured, the coupon parameter. The destination is validated at publish and re-validated hourly for reachability (a warning, not a block).

### 7.4.5 Link domain

Short links use `APP_SHORT_ORIGIN` when set (a short, trusted domain); otherwise `APP_ORIGIN`. Both resolve to the same handler. Open question O-4 covers the domain.

### 7.4.6 Wrapper versus direct: the measurement

Each deliverable's link mode is set per deal (default: wrapper). When one offer has deals in both modes, the founder sees outbound-click rate per view (wrapper) next to clicks per post (direct), explicitly labelled as different measures. Product decision at Gate B: whichever mode shows better downstream conversion per post on ≥ 20 settled deals becomes the default; if the wrapper does not win, it stays available but not default. This keeps the feature honest.

### 7.4.7 Preview for outreach

Operators (and founders in the builder) can open `/try/preview?offer=[id]` to see the wrapper with sample creator data. The preview carries a "Sample" ribbon, is `noindex`, and records nothing.

### 7.4.8 Wrapper states and acceptance criteria

States: `draft → preview → published → paused | expired | archived`. Pausing or archiving never deletes history; a paused page shows "This offer is paused" and offers the founder's homepage; a revoked deal shows "This offer is no longer active".

Acceptance criteria (in addition to US-07):
- A published page renders only approved campaign content and one primary button.
- An unapproved or unreachable destination blocks publishing.
- A creator-specific link attributes events to the correct deliverable; an unknown link shows public content and attributes nothing.
- Shared links carry correct title, description and image metadata (Open Graph) with an approved image.
- Each outbound click is recorded with its own click token and redirected to the approved destination.
- The page never exposes database ids, personal data or private deal terms, and never implies an unpaid endorsement.
- The "Powered by Brasspin" footer cannot be removed in V1.
- Closing a deal preserves authorised historical data.

## 7.5 Performance Escalators: deep specification

### 7.5.1 The idea

Guaranteed base pay **plus** optional bonuses that unlock as measured outcomes grow. The creator is never asked to work for nothing, and the founder never owes more than they set. Four ladders can be combined:

| Ladder | Counted unit | Source allowed | Notes |
|---|---|---|---|
| Views | Verified views of the best deliverable (or per deliverable) | Platform API, or creator-reported **accepted** by the founder | Existing mechanic; minimum-views gate |
| Paid customers | Distinct customers with a first paid invoice or charge using the creator's code | **Verified only**: Stripe (F-24) or founder-signed server events | Repeat payments do not add customers |
| Net revenue | Sum of successful payments with the code, net of tax and of refunds | **Verified only** | Reported in cents; USD only; not "MRR" |
| Per conversion | Signups (or other event) at a fixed amount, up to a maximum count | Pixel or server events | Existing mechanic |

Reference example (ChatGPT's): $150 base, +$150 at 10 paid customers, +$400 at $1,000 net revenue. A creator with 12 customers and $1,200 revenue earns $700. Tiers inside one ladder are **non-cumulative** (the highest reached tier pays); different ladders **add**; the **bonus cap** applies first, then the **total cap**.

### 7.5.2 Founder experience: the Escalator Builder

- Presets: "Simple ($ base + one customer milestone)", "Revenue chaser", "Views and customers", "Custom".
- Each ladder is a small table (threshold → amount) with inline validation (thresholds ascending, amounts never decreasing, positive, whole dollars).
- A fixed sticky box states, in plain language: "You will pay $150. You could pay up to $700 more if all targets are reached. The most you can pay is $700." and a "What if nothing happens?" line that equals the base.
- Warnings, not blocks, for unusual combinations: bonuses more than 5 × base; a revenue tier above the founder's price × 10; windows shorter than the product's trial length.
- Commercial ladders require a verified source (US-01 edge case) and default the window to 30 days.

### 7.5.3 Creator experience

- **Earnings ladder** on the offer page: base, then each unlock in order with its amount.
- **Earnings simulator:** sliders for views, paid customers and net revenue; output is the same itemised lines the statement will show, computed by `computeSettlement` in the browser from the same code. Always labelled "Illustration, not a forecast". No predictions of any kind.
- **Live progress meter** (deal workspace): for each ladder, current value, tier reached, "N to the next unlock", and the amount. Source labels per number. Banner: "Provisional until your statement is issued".
- **Tier-unlock notification:** one email and one in-app toast when a tier is first reached (cap: one email per deal per day, C-45).
- **Hook tuning loop:** results from the link page (views to clicks) and the Leak Finder tell the creator which part of the funnel to improve.

### 7.5.4 Verified commercial attribution (Stripe)

1. The founder creates a restricted, read-only key in their Stripe Dashboard and pastes it. We verify it can read what we need and nothing else, then store it encrypted.
2. The founder creates a promotion code per creator in their own Stripe Dashboard and enters it on the deal (US-05).
3. Every C-38 minutes, a job lists paid invoices and successful charges that carry the code, records them as purchases (`verification = stripe`) net of tax, and tracks refunds, chargebacks and disputes.
4. A purchase is "held" for C-37 days (default 14) after it occurs; it counts toward ladders only after the hold unless the statement is issued later, in which case refunds known at the time are subtracted.
5. Not every checkout produces an invoice (one-time payments, some payment links). The adapter reads invoices **and** charges, de-duplicates by payment intent, and states the limitation in the founder's setup page.
6. The exact objects and filters must be confirmed in a Day-1 spike (§10.12). **If the spike fails**, the fallback is signed server events carrying `value_cents`; the product is unchanged for the creator.
7. Subscription and one-time purchases are never merged under the label "MRR". The badge says "Verified net revenue, last 30 days".

### 7.5.5 Bonus lifecycle

`pending → qualifying → verified → (disputed) → payable → paid`. "Qualifying" means the value crossed a threshold but is within the refund hold. "Verified" means the hold passed and the source is verified. Only the statement makes a bonus payable. Bonuses are **not escrowed**: the founder's Pay Record is shown beside every escalator offer so creators can weigh payment reliability (counts first).

### 7.5.6 Rules that never bend

1. Creator-reported data never counts toward customer or revenue ladders.
2. All money is integer cents, USD only.
3. The engine is a pure function; the same inputs always produce the same statement and inputs hash.
4. More views, customers or revenue never reduces a payout (property test).
5. Refunds after the statement do not claw back in V1 (stated in the terms the creator saw).
6. Production deals never carry performance ladders: a UGC-production creator is paid the full base for the approved asset, and bonuses apply only when the creator also distributes (D-34).

## 7.6 Creator Kit, Proof Vault and Formats

### 7.6.1 Creator Kit (deterministic)

Built when a deal is created, from the offer's own fields; regenerated if the founder edits the hook, angle or proof links (the creator sees a "Kit updated" note). Contents, each with Copy:

| Block | Source |
|---|---|
| Brief in 5 lines | Audience, problem, objective, must-show, no-go |
| Angle cards | The chosen angle with its hook pattern |
| Proof links | The Proof Vault items the founder marked "use in kit" |
| Beat sheet | A static template for the chosen format (short video, YouTube, X thread, newsletter), with the offer's fields dropped into the slots |
| X thread outline | 5 beats |
| YouTube talking points | 6 bullets |
| Disclosure copy | Platform-specific line (#ad, "Paid partnership", etc.) |
| Link and code | The creator's link, promo code and offer text |
| Suggested call to action | Founder's optional field, with a keyword if set |

The kit never writes the creator's script. It says: "Use your own voice. This is a guardrail, not a script."

### 7.6.2 Proof Vault and Angle templates

The founder adds up to 8 proof links with a type: Demo (Loom/YouTube), MRR screenshot, Viral post, Customer proof, Press, Other. The offer page shows them as "What's proven so far" (only https; no private hosts). Angle templates prefill an angle card (hook, must-show, proof type) but the founder edits everything: "Underdog story", "Problem to demo", "MRR flex", "Before and after", "Teardown". No template is ever mandatory.

### 7.6.3 Format Library (`/formats`)

About ten static pages: Founder-led demo, Problem-to-demo, Build-in-public update, Screen-recording teardown, MRR milestone story, Underdog story, X thread, YouTube walkthrough, Newsletter mention, Comparison review. Each: when it fits, a beat sheet, three hook patterns, what to measure, and a button to start an offer using it. Written by us; no copied text; no named real accounts as examples.

## 7.7 Offer Economics Check and public calculator

- **In the builder (private):** inputs are the founder's own budget, expected views per post (a number the founder types, with no benchmark offered), click rate and conversion rate. Outputs: effective cost per thousand views, cost per click, and break-even customers at their price. A one-line note: "You typed these assumptions. We do not predict results."
- **Split nudge:** budgets ≥ C-46 ($250) see one dismissible suggestion: "Many founders test three creators at one third of the budget each to compare angles. Want to split it?" Not a rule; shown once per offer. The text also names the trade-offs: several smaller slots test more hooks and audiences; one larger slot gives one creator more depth; splitting adds coordination work.
- **Public tool** at `/tools/creator-roi-calculator`: no sign-in, no storage, same maths, assumptions printed on the page, and a "Post an offer" call to action. SEO-indexable.

## 7.8 Campaign Results and the Funnel Leak Finder

Steps shown in order (each with a source label and a lower-bound note): **Content** (views), **Engagement** (self-reported or API likes/comments where available), **Traffic** (outbound clicks), **Acquisition** (signups), **Commercial** (paid customers, net revenue). A sixth level, **Repeatability**, is the founder's own record: the winner flag, notes and the rebook decision.

- Per-step rate appears only when the step has ≥ C-41 (50) events.
- **Leak Finder:** among consecutive steps that each have ≥ 50 events, name the largest relative drop and print one canned suggestion from a fixed table (for example: views to clicks → "Match the link headline to the video hook"; clicks to signups → "Check that the destination page matches the promise in the video"; signups to paid → "Review pricing page and trial length"). Never compares to an industry average; says "this is a pattern, not a diagnosis".
- **Compare table:** deal × angle × format × views × clicks × signups × customers × cost per outcome ("—" until ≥ 3 outcomes).
- **Winner flag** with a copy-URL button and a reminder of the usage rights and ad-code on file (so winners can be amplified by the founder through the platform's own tools; we do not run ads).
- **Founder notes** (≤500 chars) carried to rebook and duplicate.
- **Halo note:** "Some viewers search your name instead of clicking."
- **Emails:** Day 7 and Day 14 summaries (US-15).

## 7.9 Seeded "Claim and Publish"

1. An operator script takes a CSV of about 15 target founders (name, email, product URL, one-liner) and creates draft offers using the nearest startup-type template, a wrapper preview and a claim token.
2. The founder receives one email with a preview of their offer and wrapper and a link `/claim/[token]`.
3. Opening the link asks for email verification (the token alone is not enough). After verification, ownership transfers, the founder lands in the builder with a draft, and the founding slot is reserved for them for 14 days.
4. Unclaimed drafts are deleted after C-44 days (default 14). Drafts are never public. The email says why they received it and offers one-click "don't contact me".
5. This is the only permitted manual outreach in V1 and is rate-limited to the 15 targets.

## 7.10 Platform adapters (behind flags)

Each adapter implements `fetchViews(handle|postUrl) → {views, fetchedAt, source}` against recorded fixtures: **YouTube** (live), **X** (flag), **TikTok Display API** (flag), **Instagram Graph** (flag). Rules: no scraping; creator OAuth where required; adapters never run unless their flag is on and an approved app exists; failure falls back to creator-reported plus evidence. Application reviews are submitted at D5–D6 once the public domain, privacy and terms pages exist.

## 7.11 Out of scope (V2 and beyond) and why

| Item | Why not now |
|---|---|
| Escrow, wallets, auto-payouts | Needs licensed payment partner and compliance; V1 must prove demand |
| Platform commission | No custody means no clean collection |
| Standalone CPM deals, smart retainers, profit-share administration | Distribution risk, operational edge cases, unverifiable profits |
| Make-good clauses | Open-ended obligations and disputes (V2) |
| Equity administration (percentages, vesting, paperwork) | Legal exposure; label only (F-37) |
| LLM-generated briefs, media kits, hooks, matching | No LLM in the money path and no data yet; templates instead |
| Iframe sandbox demo ("Mode A") | Security, performance and support cost; the wrapper plus video covers the job |
| $0-pay "view floor" deals | Conflicts with guaranteed base pay |
| Automatic creator cooldown or suspension | Unfair at low volume; reliability events only |
| Creator ROI leaderboard, public tiers | Meaningless at low volume |
| $40 first-video subsidy, referral credits | Cash burn before proof |
| Account warming, comment pods, creator "armies" | Platform-rule risk and low quality |
| 13-screen onboarding quiz | One question is enough |
| Creator community and chat | Moderation load |
| Video upload and hosting | Storage and transcoding; links suffice |
| Mobile apps, multi-seat teams, dark mode, multi-currency | Not needed to prove the loop |
| Fake creator identities, fake engagement, comment pods, account warming, mass account creation | Platform-rule risk and fraud; never |
| Hidden sponsorships; AI-generated testimonials; unverified ROI badges | Deceptive; never |
| Mandatory scripts | Briefs give context and boundaries only |
| Automatic penalties without notice, context or appeal | Reliability events only; any future restriction needs a transparent, appealable policy and human review |
| Public composite scores on small samples | Misleading at low volume |

---

---

# 8. User journeys and flows

## 8.1 Flow principles

1. **One primary action per screen**, named with a verb the user would say out loud ("Publish offer", "Accept Maya", "Mark as paid").
2. **Say what happens next** before the click and confirm it after.
3. **Never lose input.** Drafts autosave. Errors keep what the user typed.
4. **Name the fear, then remove it.** Founders fear wasted money. Creators fear unpaid work. Copy speaks to that directly and truthfully.
5. **No dead ends.** Every empty, expired or error state offers a next step.

## 8.2 Founder critical path

| # | Screen | User action | System response | Copy (exact intent) |
|---|---|---|---|---|
| 1 | Landing | Clicks "Post an offer" | Email field appears inline | "Get customers from creators who already speak to your audience. First offer is free." |
| 2 | Email | Enters email | Magic link sent; confirmation screen with resend (after 30 s) | "Check your inbox. The link works for 15 minutes." |
| 3 | Builder | Pastes product URL | Name/logo suggested if the page exposes standard metadata; user can edit | "We'll show creators exactly where they're sending people." |
| 4 | Builder | Picks objective (signups / trials / purchases / UGC assets / traffic) | Pay-block suggestions adapt | "What counts as a win?" |
| 5 | Builder | Chooses deliverable type | Usage-rights defaults adapt | "Are creators posting to their audience, or making content for your channels?" |
| 6 | Builder | Sets pay: base, optional bonus, caps | Live plain-language summary under the form: "You'll pay $500 for 5 videos. Up to $500 more if a video reaches 500,000 views. The most you can pay is $1,000." | "You can never owe more than your cap." |
| 7 | Builder | Sets deliverables and dates | Dates validate against today + at least 3 days | "Give creators enough time to do good work." |
| 8 | Builder | Sets usage rights and disclosure | Disclosure checked by default and locked on | "Posts must say they're paid. It protects you and the creator." |
| 9 | Builder | Writes audience/problem and must-show/no-go | 4 helper chips ("show your product in the first 15 seconds") | "Tell creators what to prove, not what to say." |
| 10 | Preview | Reviews the creator's view | Shows exactly what creators see | "This is what creators will see." |
| 11 | Publish | Clicks "Publish offer" | Founding slot or Polar checkout | Free: "You're Founding Partner #12 of 30." Paid: "Publish for $39 — live for 30 days." |
| 12 | Offer live | Sees "Your offer is live" | Share card and link, pixel setup nudge | "Add one line of code so we can count your signups." |
| 13 | Applicants | Reviews, accepts | Deal created; creator emailed | "Maya is in. She'll post by 18 December." |
| 14 | Deal | Watches progress | Status per deliverable; draft approvals; auto-approve notice | "Nothing for you to do until Friday." |
| 15 | Results | Day 7 email | Clicks and conversions so far | "38 signups so far. Rebook Maya?" |
| 16 | Statement | Day 14 | One total, itemised | "Here's what you owe. No surprises." |
| 17 | Pay | Pays off-platform, marks paid | Creator notified | "Marked as paid. Maya will confirm." |
| 18 | Receipt | Sees receipt and "Rebook" | Receipt created on acknowledgement | "Maya brought 41 verified signups. Rebook her?" |

## 8.3 Creator critical path

| # | Screen | User action | System response | Copy |
|---|---|---|---|---|
| 1 | Public board | Browses, filters | Offers with pay, slots, usage rights | "Paid offers from startups that want customers, not just views." |
| 2 | Offer page | Reads terms | "How you get paid" section in plain language, founder record count, slots | "If a video reaches 250,000 views, the bonus is $250. Max bonus: $500." |
| 3 | Apply | Taps "Apply" | Email + magic link | "30 seconds. No profile to build first." |
| 4 | Application | Fills 4 fields | Handle verification offered inline | "Verify your channel to stand out." |
| 5 | Submitted | Sees confirmation | Email copy of the application | "Sent. The founder usually replies within X days." (shown only if there is data) |
| 6 | Accepted | Opens deal | Deliverables, dates, links, must-show, disclosure | "You're in. Here's exactly what to make." |
| 7 | Deliver | Optional draft, then post URL | Window starts | "Post it, paste the link, and we'll track the rest." |
| 8 | Evidence | At window end, add views if needed | Checklist; screenshots optional | "Add what we couldn't see. We'll label it as yours." |
| 9 | Statement | Opens the statement | Same one the founder sees | "This is exactly how your amount was calculated." |
| 10 | Confirm | Clicks "I received it" or "There's a problem" | Receipt created | "Receipt created. Show it to the next founder." |
| 11 | Share | Toggles "Make public" | Share card | "Your first verified result." |

## 8.4 Key logic, step by step

### 8.4.1 Publishing and paying for a listing

```
Founder        App            DB                     Polar (MoR)
  | Publish ->  |               |                          |
  |             | validate Terms (Appendix E validator)    |
  |             | if founding slot free:                   |
  |             |   claim slot (unique counter) -> offer.live
  |             | else:                                    |
  |             |   offer.pending_payment -> create checkout ->|
  |<- redirect -|                                          |
  | pays on Polar page --------------------------------->  |
  |             |<------ webhook order.paid (event_id) ----|
  |             | insert webhook_events (unique provider,event_id)
  |             | if duplicate -> 200, stop
  |             | offer.live, listing_ends_at = now+30d, audit row
  |<- email: live ----------------------------------------|
  | (cron every 15 min: reconcile pending_payment offers against Polar)
```

### 8.4.2 Attribution: click to conversion

```
Creator post -> Visitor taps /try/{code}
   App: log click (hashed IP, UA class, unique within 30 min)
   -> redirect or wrapper -> startup site with ?bp_ref={click_token}&utm_*
Startup site: p.js stores bp_ref (cookie + localStorage) for the attribution window
Visitor signs up -> page calls bd.track('signup')  OR  startup server POSTs signed event
   App: verify origin/HMAC -> idempotency (site,event_id) -> integrity rules
   -> store conversion_event {deliverable, verification: pixel|server, excluded_reason?}
```

### 8.4.3 Settlement and payment handshake

```
Cron tick (every 5 min)
  for each deal where settle_after <= now and status = measuring:
     take metric snapshots (YouTube API) -> evidence step if non-API platforms
     if creator-reported items need founder decision: status = awaiting_founder_review (3 days)
  for each deal ready to settle:
     statement = computeSettlement(terms_snapshot, metrics, decision)   // pure
     insert settlements v1 + audit; status = statement_issued; email both
Founder pays off-platform -> mark_paid(amount, method, reference) -> status = paid_marked
Creator -> acknowledge -> status = completed -> receipt created
       -> dispute      -> status = disputed (recorded, not mediated)
       -> 7 days silence -> status = completed_unacknowledged
```

## 8.5 Email catalog (all transactional unless noted)

| ID | Trigger | To | Subject | Key line |
|---|---|---|---|---|
| E-01 | Magic link | Anyone | "Your Brasspin sign-in link" | "Works for 15 minutes." |
| E-02 | Offer live | Founder | "Your offer is live" | "Share this link; creators can apply now." |
| E-03 | Checkout abandoned (24 h) | Founder | "Finish publishing your offer" | "Your draft is saved." |
| E-04 | First application on an offer | Founder | "New application for [offer]" | One digest per day max, not per applicant. |
| E-05 | Application accepted | Creator | "You're in: [offer]" | Deliverables and dates. |
| E-06 | Application declined | Creator | "Update on [offer]" | Kind, standard. |
| E-07 | Application auto-closed | Creator | "[Offer]: no response yet" | "This founder didn't respond within 7 days." |
| E-08 | Draft submitted | Founder | "Draft ready to review" | One click to approve. |
| E-09 | Deliverable due soon / due today | Creator | "Due [date]: [offer]" | Link to workspace. |
| E-10 | Deliverable overdue | Both | "Past due" | Grace period and options. |
| E-11 | Day 7 results | Founder | "[Creator]: [n] signups so far" | "Rebook?" button. |
| E-12 | Day 14 final results | Founder | "Final results for [offer]" | Link to statement. |
| E-13 | Evidence request | Creator | "Add your views for [offer]" | What we could and could not see. |
| E-14 | Founder review of creator-reported numbers | Founder | "Review the creator's numbers" | Accept or exclude within 3 days. |
| E-15 | Statement issued | Both | "Your statement is ready" | One total. |
| E-16 | Marked paid | Creator | "Payment marked as sent" | "Confirm when it arrives." |
| E-17 | Payment reminder (7 d) / overdue (14 d) | Founder | "Payment due" | One button. |
| E-18 | Dispute raised | Both | "A problem was reported" | "Brasspin doesn't mediate. Please resolve directly." |
| E-19 | Receipt created | Both | "Receipt ready" | Share link. |
| E-20 | Listing expiring (3 d) | Founder | "Your offer ends soon" | "Run it again." |
| E-21 | Zero-applicant extension | Founder | "We extended your offer free" | "No applications yet. Here's 30 more days." |
| E-22 | Creator alerts digest (marketing) | Subscribers | "New paid offers this week" | Unsubscribe link. |

**Copy rules:** sentence case, under 90 characters in subjects, plain words, one action. No exclamation marks except for genuine wins.

## 8.5.1 v1.1 email additions

| ID | Trigger | To | Purpose | Single action |
|---|---|---|---|---|
| E-23 | Bonus tier first reached (batched, C-45) | Creator + founder | "A bonus unlocked: $X (provisional)" with the meter | View progress |
| E-24 | Deal completed | Both | Ask for the three one-tap chips (§F-32) | Give feedback (3 taps) |
| E-25 | Seeded draft created | Target founder | "We pre-filled an offer for [product]" with preview and wrapper | Claim and publish |
| E-26 | Stripe sync failing (IR-22) | Founder, then creator | "We lost sight of your Stripe data on [date]" | Reconnect |
| E-27 | Promo code needed after accept | Founder | "Create a code for [creator] and enter it here" | Enter code |
| E-28 | Kit updated | Creator | "Your kit changed: [what]" | Open kit |
| E-29 | First post logged | Founder | "[Creator] posted. Here is the link and what we will measure." | View results |

Rules: E-23 and E-24 respect C-45 and one send per event; E-25 includes one-click "don't contact me" and the reason for the contact; all E-2x emails have a plain-text version.

## 8.6 Psychological copy principles

- **Be specific, not hyped.** "Maya brought 41 verified signups" beats "Amazing results!"
- **Name the loss, give control.** "You can never owe more than $1,000" answers the fear of open-ended bonuses.
- **Show the other person.** "This is exactly what Maya sees" makes both sides accountable.
- **Protect dignity in negatives.** Declines, lapses and disputes are matter-of-fact and kind.
- **Honest limits.** "Some visitors use blockers, so counts can be lower than reality." We say it where the number appears.

## 8.7 Edge-case catalog (cross-cutting)

| ID | Situation | Behaviour |
|---|---|---|
| EC-01 | Magic link opened on another device | Works once; first device that opens it gets the session |
| EC-02 | Email typo at sign-in | Message "We sent a link to x@y. Wrong address? Start over." |
| EC-03 | Founder publishes with unreachable product URL | Warn, allow, label "link not checked" |
| EC-04 | Offer end date before dates of deliverables | Block with "Offer must stay live until applicants can start." |
| EC-05 | Terms set total cap below base | Block with specific message |
| EC-06 | Founder tries to edit pay on a live offer with active deals | Allowed only for future acceptances; banner explains |
| EC-07 | Founder deletes account with active deals | Blocked until deals are completed or cancelled |
| EC-08 | Creator deletes account with active deals | Blocked; they must cancel the deals first |
| EC-09 | Same creator applies to two offers from the same founder | Allowed |
| EC-10 | Founder is also the creator on their own offer | Blocked ("You can't apply to your own offer") |
| EC-11 | Creator posts after the measurement window already started for others | Window per deliverable; settle_after = last post + window |
| EC-12 | Creator never posts | Lapse (US-13); no statement |
| EC-13 | Post is removed during window | Flag IR-12; founder notified; snapshot uses last verified value if any |
| EC-14 | Pixel installed after clicks have already happened | Conversions only count from install time; receipt states the install date |
| EC-15 | Founder uninstalls pixel mid-campaign | Flag IR-13; statement states "pixel disconnected on [date]" |
| EC-16 | Clicks but zero conversions | Statement shows clicks, conversions = 0; base still paid |
| EC-17 | Conversions but zero clicks | Excluded: unknown or missing ref |
| EC-18 | Creator reports views much higher than API shows | API value used for verified; creator number shown as reported |
| EC-19 | Founder never reviews creator-reported views | Excluded after 3 days; "would add $X" shown |
| EC-20 | Disagreement on a deliverable's approval | Founder can request one fix; otherwise auto-approve at 3 days |
| EC-21 | Statement says $0 bonus and creator disagrees | Dispute or acknowledge; no mediation |
| EC-22 | Founder pays more than the statement | Creator sees amount; acknowledgement unchanged |
| EC-23 | Listing payment refunded on Polar | Offer paused, operator alert |
| EC-24 | Polar webhook with bad signature | 400, no state change, logged |
| EC-25 | Clock skew on signed events | Reject beyond 5 minutes |
| EC-26 | Duplicate click storms (prefetch, link preview) | Bot/dedupe rules; uniqueness window 30 min |
| EC-27 | Creator in sanctioned or unsupported country | Terms prohibit use where unlawful; no payment from us anyway; operator may suspend |
| EC-28 | Illegal or prohibited content in an offer or post | Report button, operator unpublish, audit logged |
| EC-29 | DSR (data access/deletion) request | Manual runbook in §11.4 within 30 days |
| EC-30 | Operator error (voided wrong receipt) | `/ops` void is reversible for 24 hours; audit logged |
| EC-31 | Founder enables a customer or revenue ladder, then disconnects Stripe mid-window | Ladders keep data up to the disconnect date; IR-22 notice to both; statement shows the date; founder may reconnect (data backfills for the gap if Stripe still returns it) |
| EC-32 | Promo code is posted on a coupon site and used by people the creator never reached | Counted as redeemed (we measure redemption); statement note; founder may exclude a purchase with a reason during founder review (logged) |
| EC-33 | Customer buys with the code then gets refunded after the statement | No clawback in V1; terms displayed before apply say so |
| EC-34 | Tier reached, then refund drops the value below the tier before settlement | Meter drops and says "provisional"; the unlock email is not retracted but the next email notes the change |
| EC-35 | Creator edits hook line to something that breaks the founder's no-go list | Founder can reset the line in one click; "Report this page" is on the link page; no automatic check in V1 |
| EC-36 | Wrapper destination returns 4xx/5xx | The page still shows; the button shows "Temporarily unavailable"; founder is alerted by T19 |
| EC-37 | Wrapper visitor has JavaScript off | Views and outbound clicks are counted; plays and copies are not; results note explains |
| EC-38 | Link shared in a messaging app that prefetches | Open Graph only; no view counted (IR-01) |
| EC-39 | Founder uses a code on two creators by mistake | Blocked with the conflicting deal named (IR-18) |
| EC-40 | Seeded founder's email bounces | Draft stays unclaimed and expires at C-44; operator sees it in `/ops` |
| EC-41 | Two creators claim the same social handle | First verified claim wins; the second sees "Already claimed"; operator alert |
| EC-42 | Founder sets a bonus more than 5 × base | Warning, not a block ("This pays well above the base; creators may read it as uncertain pay") |
| EC-43 | Founder with no price (free product) sets a revenue ladder | Warning; allowed; revenue ladders count only payments we can see |
| EC-44 | Founder in the EU asks about consent | Pixel supports `data-require-consent`; the wrapper sets no cookies; founders own their notices (O-6) |
| EC-45 | Statement is viewed while the Stripe sync is stale | Banner "Data last synced [time]" and a refresh button for the founder |

---
## 8.8 v1.1 flows

### 8.8.1 Escalator creation (founder)
Builder → Pay → choose preset → edit ladders → read the sticky summary ("You will pay… up to… most…") → if a customer or revenue ladder exists, choose the verified source (Connect Stripe, or get a server-event key) → preview as creator (ladder, simulator, link page) → publish.

### 8.8.2 Connect Stripe and attribute (founder)
Settings → Connect Stripe → paste restricted read-only key → we dry-run reads → "Stripe connected" → on accepting a creator, enter the code created in Stripe → T17 polls → purchases appear as "Verified · Stripe" with hold dates → progress meters update.

### 8.8.3 Link page and funnel (both)
Accept → link and kit generated → creator edits the hook line → posts → visitors view, play, copy, click → founder sees "640 → 310 → 210 → 180" within a minute → optional pixel or Stripe adds signups and paying customers.

### 8.8.4 Results to rebook (founder)
Results page → read the funnel and leak finder → mark Winner → write a note → "Rebook" or "Run it again" (notes carried).

### 8.8.5 Claim and publish (seeded founder)
Email E-25 → open `/claim/[token]` → verify email → land in builder with the draft → edit → publish (founding slot reserved).

### 8.8.6 Sequence: tier unlock

```
T17 poll Stripe ---> purchases(qualifying) ---> T18 escalatorProgress
                                             |
                       new tier? --yes--> bonus_unlocks(qualifying) --> E-23 (batched)
                                             |
        hold passes (C-37) --> bonus_unlocks(verified) --> statement at window end --> payable
```

---

# 9. User experience and design standards

## 9.1 The standard: "if Apple designed it"

We borrow the discipline, not the look.

1. **Clarity.** Every screen answers: where am I, what can I do, what happens next.
2. **Deference.** The interface gets out of the way of the content: terms, numbers, and the people involved.
3. **Depth through hierarchy.** One primary action per screen, a calm secondary, everything else quiet.
4. **Restraint.** Few colours, few type sizes, generous space. If we need decoration to make a screen work, the screen is wrong.
5. **Craft in the details.** Alignment, tabular numbers, no jank, no layout shift, instant feedback.
6. **Respect.** Never trick, nag or hide. Say plainly what we know and what we do not.

**Hard rules**

- 8-pixel spacing grid. Content max width 720 px for forms, 1,080 px for lists.
- Touch targets ≥ 44 × 44 px. Body text ≥ 16 px on mobile.
- Money is always shown with two decimals and thousands separators (`$1,250.00`), in tabular numerals, and right-aligned in tables. Compact forms (`$1.2k`) appear only in charts. Negative amounts use a true minus.
- Every screen defines **empty, loading, error and success** states before it is built.
- Motion is 120, 200 or 320 ms ease-out. Springs are allowed only when critically damped (no overshoot); nothing bounces. Honour `prefers-reduced-motion`.
- Never use a spinner longer than 400 ms without a skeleton or progress text.
- Forms validate inline on blur, never wipe input on error, and put the cursor on the first error.
- WCAG 2.2 AA minimum: contrast 4.5:1 for text, visible focus rings, full keyboard operation, labels on every field, no colour-only meaning.
- Mobile first. The creator side is 70%+ mobile by assumption (to be checked); the founder side is desktop-first but fully usable on a phone.

## 9.2 Design tokens (V1, light theme only; full system in FES-001 §6–§8)

The tables below are the **summary**. FES-001 holds the complete OKLCH tokens, the measured contrast tables and `tokens.css`. The palette was chosen after measuring three candidates on WCAG contrast and colour-blind separation; an ink primary button with a deep berry brand (`#752468`) on warm neutrals had no failing pair and stays clear of the status colours. Violet was tested first but replaced because it is the default look of AI-generated software. Green, amber and rose-red are **reserved for money and verification status** and always carry an icon and a text label. There is no fourth hue.

| Token | Value | Use |
|---|---|---|
| `paper` | `#FBFAF7` | Page background |
| `surface` | `#FFFFFF` | Cards, inputs, sheets |
| `sunken` | `#F6F4F0` | Table headers, wells |
| `line` / `line-strong` | `#E5E3DD` / `#CDCAC3` | Hairlines / stronger dividers |
| `field-edge` | `#89867E` | Input borders (meets 3:1) |
| `ink` / `ink-soft` / `ink-muted` | `#1A1813` / `#45423B` / `#66635C` | Text |
| `primary` | `#1A1813` (hover `#302D28`) | Primary button fill (ink), label `#FBFAF7` |
| `brand` | `#752468` (hover `#661359`) | Brand berry: links (underlined), focus ring, selected controls, logo |
| `verified` | `#006B40` | Verified and confirmed money |
| `provisional` | `#987000` | Not final yet |
| `disputed` | `#BC1F4B` | Errors and disputes |
| Radius | 12 px controls, 16 px cards, 20 px sheets; concentric inside cards | |
| Shadow | One soft key shadow, cards and sheets only | |
| Fonts | Geist Sans (UI, headings), Geist Mono (all numbers), Instrument Serif (a few editorial moments only) | |
| Type scale, spacing, line heights | See FES-001 §7 and §8 | |
| Dark theme | Tokens defined and contrast-tested; **ships in Wave 2** (D-37, pending) | |

Contrast of every text/background pair is verified in FES-001 §6 and again in the checking step (§10.13).

## 9.3 Verification labels (a design system element)

Every metric shows a small label. Colour is never the only signal.

| Label | Meaning | Style |
|---|---|---|
| **Verified · pixel** | Conversion captured by the founder's pixel on a registered domain | Green dot + text |
| **Verified · server** | Signed server event | Green dot + text |
| **Verified · YouTube API** | Public view count read via YouTube Data API | Green dot + text |
| **Creator-reported** | Entered by the creator; excluded unless the founder accepts | Amber dot + text |
| **Under review** | Flagged by integrity rules; excluded for now | Grey dot + text |

### 9.3.1 v1.1 labels

| Label | Used for | Rule |
|---|---|---|
| **Verified · Stripe** | Paid customers, net revenue | Only from the restricted-key sync; includes sync time |
| **Founder-signed** | Server-event conversions or revenue | Valid HMAC from the founder's key |
| **Link page** | Views, plays, copies, outbound clicks | Brasspin-measured; lower bound |
| **Provisional** | Progress meters, unlock emails | Final only on the statement |
| **Held** | Purchases within the refund hold | Shows hold end date |
| **Illustration, not a forecast** | Simulator, calculator, economics check | Always visible next to the result |
| **Creator-reported** | Unverified views, audience, newsletter figures | Never counts toward commercial ladders |
| **Open to equity discussion** | Offer label | Label only; legal note on hover: "Not part of this agreement" |

### 9.3.2 Evidence classes (the shared vocabulary)

Every number or acknowledgement carries one class in the database and one label on screen. Labels in §9.3 and §9.3.1 map to classes as follows.

| Evidence class | Meaning | Screen label |
|---|---|---|
| `platform_verified` | From an approved platform API or an authenticated platform source | Verified · YouTube (or the platform) |
| `server_verified` | From an authenticated startup integration: signed server events, or the founder's read-only Stripe connection | Founder-signed · Verified · Stripe |
| `brasspin_recorded` | A page event Brasspin recorded itself | Link page |
| `instrumented_client_event` | Browser script or pixel; lower confidence than a server event | Pixel |
| `creator_reported` | Entered or uploaded by the creator (screenshots are never platform-verified) | Creator-reported |
| `founder_reported` | Entered by the founder (for example a payment declaration) | Founder-reported |
| `creator_confirmed` | The creator acknowledged receipt of payment | Creator-confirmed |
| `unverified` | Source or integrity insufficient | Unverified |

### 9.3.3 Trust badges: what we allow and what we never say

**Permitted:** verified domain; founder email or domain verification; demo available; founder-declared traction clearly labelled as declared; verified net revenue from a read-only connection with consent; creator-confirmed completed deals; the terms as published.

**Never permitted:** a "funds verified" badge or any badge implying Brasspin holds money; a revenue tier inferred from public claims; a composite creator or founder score in V1; an ROI badge from unverified numbers.

**Claims we never make in copy:** "tamper-proof", "unfakeable", "bank-verified", "guaranteed ROI", "paid instantly". A receipt hash shows that the stored receipt has not changed since it was issued; it cannot prove that every underlying claim is true.

## 9.4 Screen inventory

| ID | Screen | Purpose | Key UI | Primary action |
|---|---|---|---|---|
| S-01 | Landing | Two doors: founders and creators | Hero, two cards, live offers strip, founding counter | "Post an offer" / "Browse offers" |
| S-02 | Sign-in | Magic link | Email field, status | "Send me a link" |
| S-03 | Public board `/offers` | Discovery | Filter chips, offer cards (pay, slots, formats, rights), alerts signup | Open offer |
| S-04 | Offer page `/offers/[slug]` | Decide to apply | Startup block, terms in plain language, deliverables, usage rights, founder record, slots, "How you get paid" explainer | "Apply" |
| S-05 | Offer builder | Create offer | Single scrollable form, sticky summary, autosave indicator | "Preview" |
| S-06 | Preview/publish | Confirm | Creator's-eye view; cost line | "Publish" |
| S-07 | Checkout return | Confirm payment | Status polling with timeout message | "Go to my offer" |
| S-08 | Founder dashboard | Run everything | Offers, applicants waiting, deals, tasks ("3 things need you") | Open next task |
| S-09 | Applicants | Choose | Cards with pitch, product-use answer, verification labels, reliability counts | "Accept" |
| S-10 | Application form | Apply | 4 fields, verification option | "Send application" |
| S-11 | Creator dashboard | Run deals | Applications, active deals, statements | Open next task |
| S-12 | Deal workspace | Shared source of truth | Deliverable list, status chips, tracking links, copy button, draft/post inputs, activity timeline | Context-specific |
| S-13 | Pixel setup | Connect measurement | Snippet, domains, verify button, event log (last 20 events, counts only) | "Verify installation" |
| S-14 | Wrapper `/try/[code]` | Superseded in detail by S-22 and §7.4; the thin page of v1.0 is the minimum fallback | Startup logo and name, one line, Continue button, optional coupon, "Powered by Brasspin" | "Continue" |
| S-15 | Statement | The calm moment | Itemised lines, inputs, sources, total, "Would add $X if accepted", versions | Founder: "Mark as paid" · Creator: "I received it" |
| S-16 | Receipt `/r/[id]` | Proof | Facts, labels, limitations, share card, public toggle | "Share" |
| S-17 | Creator profile `/c/[handle]` | Proof Record | Counts first, averages after 3 receipts, verified handles, public receipts | "Invite to an offer" (V1.1) |
| S-18 | Founder public page `/s/[slug]` | Startup trust | Startup info, live offers, settled-deal count | "View offers" |
| S-19 | Settings | Account, email prefs, data export, delete | Simple lists | — |
| S-20 | Ops console | Operator only | Disputes, flags, voids, unpublish, audit log | — |
| S-21 | Legal | Terms, Privacy, Content rules, Cookie notice | Plain language | — |
| S-22 | Link page `/try/[code]` (full) | Wrapper per §7.4 | Creator identity, hook, demo, code pill, CTA, disclosure | Copy code; open demo; go |
| S-23 | Link page editor (creator) | Edit hook, preview, copy link | Live preview, character count, tip | Save |
| S-24 | Escalator builder | Pay step | Presets, ladder tables, sticky summary, warnings | Add tier; choose source |
| S-25 | Earnings ladder + simulator | Offer page, creator side | Ladder rows; sliders; itemised illustration | Move sliders; apply |
| S-26 | Progress meter | Deal workspace | One bar per ladder; next unlock; source label; "Provisional" | Open statement preview |
| S-27 | Creator Kit | Deal workspace tab | Blocks with Copy buttons; "Kit updated" note | Copy; download as text |
| S-28 | Stripe connect | Settings | Key paste, dry-run result, scope list, disconnect | Connect; disconnect |
| S-29 | Campaign Results | Founder per offer | Funnel with labels, leak finder, compare table, notes | Mark winner; rebook |
| S-30 | Winner and notes drawer | Results | Copy post URL; rights reminder; note box | Save |
| S-31 | Claim page `/claim/[token]` | Seeded founder | Preview of the pre-filled offer and wrapper; verify email | Claim |
| S-32 | `/formats` index and format page | Public | Format beats, hooks, "post an offer" | Start an offer |
| S-33 | `/tools/creator-roi-calculator` | Public | Inputs, assumptions printed, results | Post an offer |
| S-34 | Feedback chips | Receipt page and email landing | Three chips | Submit |
| S-35 | Proof Vault editor | Builder advanced | Link rows with types | Add/remove |
| S-37 | Install sheet | In-app install guidance (iOS steps, Android prompt) | Short steps, dismiss | "Add to Home Screen" |
| S-38 | Offline page | Shown when an uncached page cannot load | Plain sentence, retry | "Try again" |
| S-39 | Update banner | A new version is ready | One line | "Refresh" |
| S-40 | Command palette | Desktop jump-to (UI only) | Search over the user's own screens | Open |
| S-36 | Verified revenue badge | Startup page | Band or figure; last sync | Toggle (settings) |

## 9.5 The five moments we obsess over

1. **First publish.** The offer goes live, we show the creator's view, a share link, and the founding counter. Quiet confetti-free confirmation. Under 3 minutes to get here.
2. **The creator's first look at an offer.** Pay, deadline, rights and "How you get paid" are visible without scrolling on a phone.
3. **The statement.** The single most important page. One number at the top. The math below, in order. Same page for both. No jargon.
4. **The receipt.** A page a creator is proud to link. Honest labels. A strong share card.
5. **The empty and error states.** These are where trust is won or lost. Each has a human sentence and a next step.

## 9.6 Component rules

- **Buttons:** one primary per view; destructive actions are secondary and require confirmation with a plain-language consequence ("This reopens the spot and can't be undone").
- **Status chips:** word + shape, never colour alone.
- **Tables on mobile:** become stacked cards.
- **Toasts:** only for success; errors stay inline where they happen.
- **Confirmations:** show what changed ("Maya is in. Email sent.") and offer an undo when safe.

---

## 9.7 v1.1 component rules

- **Ladder rows:** the amount is the loudest element; threshold is secondary; the next unlock is highlighted; reached tiers are marked with a check and text "Reached", not by color alone.
- **Progress meter:** a bar plus a sentence ("3 more paid customers to unlock $150"); numbers are tabular; the source label sits under the number; provisional state is a text label.
- **Code pill:** monospace, 44 px high tap target, Copy button announces "Copied" via live region.
- **Simulator:** sliders have numeric inputs beside them; keyboard operable; the result updates without layout shift; "Illustration, not a forecast" is adjacent to the total.
- **Funnel:** steps are a list first (readable by screen readers), with the bars as decoration; every bar has a text value and a source label.
- **Link page:** one column, primary button above the fold on a 360 px wide screen, no layout shift when the video poster loads.
- **Kit blocks:** each has a visible Copy button with a text label; copied state is announced.
- **Empty and error states:** each new screen has a defined empty ("No data yet. Links update within a minute of the first visit.") and an error state; none shows a blank chart.

---

## 9.8 Installable app (PWA) policy

The product must feel like an app on a phone and work well on desktop. Detailed behaviour is in FES-001 §13. The rules that bind the product:

1. **Installable:** web manifest, icons, standalone display, theme colours. In-app install guidance appears only after the user's first publish, application or confirmed deal.
2. **Offline policy:** the shell and public pages load offline with a clear offline page. **Private deal data is not cached unless the user opts in** ("Keep my deals on this device", off by default, purged on sign-out). Evidence files, payment proofs and contact details are never cached.
3. **No queued consequential actions:** publishing, applying, marking paid, acknowledging and accepting terms require a connection and are never replayed later without the user knowing.
4. **Local drafts:** form values only, in `localStorage`, keyed by user and draft, cleared on sign-out. Never credentials, evidence or payment details. No sensitive data in analytics events.
5. **Push notifications:** Wave 2 at the earliest. On iOS they work only for installed Home Screen apps (16.4+) after a user gesture, so email stays the primary channel.

# 10. Technical stack, architecture and specifications

> **Stack decision (D-01).** The default below is **Next.js + TypeScript + PostgreSQL**. The product spec, data model, state machines, API contracts and settlement engine are stack-independent. If the founder prefers Django/Python, only §10.2 and §10.16 change; everything else (including the settlement reference code) ports one-to-one. Package names and versions must be verified against the registry on Day 1 before install.

## 10.1 Architecture overview

A **modular monolith**: one deployable web app, one database, one scheduled tick. No microservices, no queues, no custom infrastructure.

```
                    Browser (founder / creator / visitor)
                                  |
                     HTTPS  Next.js app (App Router, Node runtime)
        +-------------------------+----------------------------+
        |  UI (RSC + client)   Route handlers (/api/*)   /try/[code]
        |                         |                             |
        |      /lib/domain  (pure logic, no I/O)                |
        |        settlement | state machines | integrity rules  |
        |                         |                             |
        |      /lib/services (I/O: db, email, polar, youtube)   |
        +-------------+-----------+-----------+-----------------+
                      |           |           |
                PostgreSQL    Resend      Polar (MoR)     YouTube Data API
                (primary)     (email)     (checkout +     (public views,
                              Cloudflare   webhooks)       channel check)
                              R2 (evidence)
   Scheduler: Vercel Cron -> POST /api/cron/tick every 5 minutes
   Observability: Sentry (errors) · PostHog (product events) · structured logs
   Startup sites: p.js  ->  POST /api/track/event   (and signed server events)
```

**Principles**

1. **Pure core, thin shell.** All business rules live in `/lib/domain` as pure functions. I/O is in `/lib/services`. This makes the money path and state machines unit-testable without a database.
2. **Everything time-based is a tick.** One endpoint, called every 5 minutes, selects due rows by timestamp and applies transitions idempotently. Not many cron jobs, not a queue.
3. **Append-only for trust data.** Settlements, confirmations, receipts and audit rows are never updated in place (new version rows instead).
4. **Idempotency everywhere money or events are involved**: unique constraints on `(provider, event_id)`, `(site, event_id)`, `(application_id)`.
5. **Explicit over clever.** No ORM magic for transitions; each transition is a named function.

## 10.2 Stack and dependency allowlist

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript 5 (strict) | One language, shared validation |
| Web | Next.js 15 (App Router), React 19 | Public SEO pages + app in one |
| Styling and UI kit | Tailwind CSS 4 + shadcn/ui (`new-york`, built on Radix UI primitives), `lucide-react` icons, `tw-animate-css` | Fast, accessible; components are copied in and governed by FES-001 §9 |
| UI helpers | Vaul (sheets), cmdk (command palette), Sonner (toasts), `motion` (springs), `next-themes` | Approved list only; each used in the kit components, never ad hoc |
| Forms and client data | React Hook Form + Zod resolver, TanStack Query, `nuqs` (URL state), minimal Zustand, `date-fns`, `react-dropzone`, `browser-image-compression` | See FES-001 §4 |
| Fonts | Geist Sans, Geist Mono, Instrument Serif via `next/font` (self-hosted at build) | Open licence |
| PWA | Serwist (service worker), `app/manifest.ts` | FES-001 §13 |
| Validation | Zod | Shared client/server schemas; Terms schema mirrors Appendix E |
| Database | PostgreSQL 16 (Neon or equivalent managed Postgres, pooled connections) | Relational integrity for money and state |
| ORM/migrations | Drizzle ORM + drizzle-kit | Typed SQL, versioned migrations |
| Auth | Auth.js v5 (email magic link via Resend + Google) | Do not hand-roll auth |
| Email | Resend + React Email | Simple, templated, outbox pattern on top |
| Payments (listing) | Polar (hosted checkout + webhooks) via `@polar-sh/sdk` | Merchant of Record; seller can be an individual (decision) |
| File storage | Cloudflare R2 via S3-compatible SDK, presigned URLs, private bucket | Evidence screenshots only |
| Image cards | `next/og` | Share cards |
| Errors / analytics / logs | Sentry · PostHog · pino (JSON) | Observe product and safety |
| Hosting | Vercel (Pro plan if needed for 5-minute cron) | Fastest path; fallback: GitHub Actions scheduled workflow calling the tick |
| Uptime | UptimeRobot (free) on `/api/health` and `/try/healthcheck` | Cheap alerting |
| Testing | Vitest + fast-check · Playwright + `@axe-core/playwright` · MSW | See §10.15 |
| Lint/format | ESLint, Prettier | Consistency |

**Not allowed without an ADR:** Redux/state libraries (use server components + React state), GraphQL, tRPC, websockets, queue systems, Docker/Kubernetes, ORMs other than Drizzle, UI kits other than shadcn/ui on Radix + Tailwind, component libraries or icon sets outside FES-001 §4, any LLM SDK in runtime code.

**Repo layout**

```
/app                 routes (public, /(founder), /(creator), /api)
/lib/domain          settlement/, states/, integrity/, validation/    (pure)
/lib/services        db/, email/, polar/, youtube/, storage/, track/  (I/O)
/lib/config.ts       every constant from §10.3
/db/schema.ts        Drizzle schema   /db/migrations/
/emails              React Email templates (E-01..E-22)
/tests               unit/, property/, integration/, e2e/
/docs                this PRD, ADRs, runbooks, OPEN_QUESTIONS.md
AGENTS.md            the rules in §1.4
```

## 10.2.1 Stack options considered (resolves D-01)

Three stacks were proposed across the working documents. The decision criterion is **reliably shipping one builder plus AI coding agents in 14 days**, not preference.

| Option | Strengths | Costs and risks for a 14-day solo build | Verdict |
|---|---|---|---|
| **A. Next.js 15 + TypeScript full stack, Postgres (Neon), Drizzle, Auth.js, one app** (this document) | One language, one repo, one deploy; shared types between settlement engine, API and UI; easy for AI agents to keep consistent | Row-level security and auth are ours to wire; one more vendor (Neon) | **Default** |
| **B. Next.js + Supabase (Postgres, Auth, RLS, Storage) on Vercel** (Gemini PERD) | Auth, RLS and storage come packaged; still one language | Tighter vendor coupling; edge and cron limits depend on the Vercel plan; RLS policies must still be tested | **Acceptable alternate** if the founder prefers managed auth and storage. The domain code (`/lib/domain/*`) is unchanged. |
| **C. Next.js frontend + Django/DRF backend + Celery/Redis** (ChatGPT PERD) | Strong admin and ORM; mature background jobs | Two languages, two deployments, a queue to operate; slows a 14-day build; duplicate types | **Not for V1**; revisit if the product outgrows one app |

The architecture remains a **modular monolith** (no microservices). Whichever option is chosen, three rules hold: settlement, integrity and state transitions live in pure domain modules with their own tests; the browser never holds provider secrets; and every state change writes an audit row.

**Hosting rule.** Do not run a commercial product on a hobby or free hosting tier whose terms forbid commercial use (for example Vercel Hobby; confirm the current terms). Choose a plan that permits commercial use and supports the 5-minute tick (cron frequency is plan-dependent; verify), or run the tick from a small always-on worker.

## 10.3 Configuration constants

All values live in `/lib/config.ts`. Changing one is a one-line change, never a refactor.

| ID | Constant | Value | Notes |
|---|---|---|---|
| C-01 | `FOUNDING_COHORT_SIZE` | 30 | Founders, first listing free |
| C-02 | `LISTING_PRICE_CENTS` | 3900 | USD |
| C-03 | `LISTING_DAYS` | 30 | |
| C-04 | `ZERO_APPLICANT_EXTENSION_DAYS` | 30 | Once per offer |
| C-05 | `APPLICATION_AUTO_CLOSE_DAYS` | 7 | |
| C-06 | `DEFAULT_MEASUREMENT_DAYS` | 14 | Allowed: 7, 14, 30 |
| C-07 | `ATTRIBUTION_WINDOW_DAYS` | 14 | Allowed: 7, 14, 30; also cookie lifetime |
| C-08 | `OVERDUE_GRACE_DAYS` | 3 | |
| C-09 | `LAPSE_AFTER_DAYS_PAST_DUE` | 7 | |
| C-10 | `FOUNDER_REVIEW_DAYS` | 3 | Decide on creator-reported numbers |
| C-11 | `ACK_WINDOW_DAYS` | 7 | Creator confirm/dispute |
| C-12 | `PAYMENT_REMINDER_DAYS` | 7 | After statement |
| C-13 | `PAYMENT_OVERDUE_DAYS` | 14 | Logged to Pay Record |
| C-14 | `MAX_SLOTS_PER_OFFER` | 10 | |
| C-15 | `MAX_ANGLE_CARDS` | 3 | |
| C-16 | `MIN_BASE_CENTS` | 2500 | No exemption (R6); every offer has a base of at least this |
| C-17 | `MAX_TOTAL_CAP_CENTS` | 1,000,000 | $10,000 |
| C-18 | `MAX_DELIVERABLES_PER_DEAL` | 30 | |
| C-19 | `EVIDENCE_LIMITS` | 5 files · 5 MB · png/jpeg/webp | EXIF stripped |
| C-20 | `CLICK_DEDUPE_MINUTES` | 30 | |
| C-21 | `BOT_BURST_CLICKS` | 50 per ip_hash per 10 min | |
| C-22 | `CONVERSION_RATE_FLAG` | 0.40 (min 30 unique clicks) | |
| C-23 | `DRAFT_REMINDER_HOURS` | 48 | |
| C-24 | `MAGIC_LINK_TTL_MINUTES` | 15 | |
| C-25 | `SESSION_DAYS` | 30 | Rolling |
| C-26 | `SNAPSHOT_RETRY_HOURS` | 24 | Hourly retries |
| C-27 | `RESULTS_EMAIL_DAYS` | [7, 14] | After first post |
| C-28 | `RECORD_MIN_DEALS_FOR_RATES` | 3 | Show averages only after this |
| C-29 | `PIXEL_CLOCK_SKEW_SECONDS` | 300 | Signed events |
| C-30 | `PIXEL_RATE_LIMIT_PER_MIN` | 120 per site | 429 beyond |
| C-31 | `AUTO_APPROVE_DAYS` | 3 | Founder silence on posted deliverable |
| C-32 | `FIX_WINDOW_DAYS` | 3 | Creator resubmit after fix request |
| C-33 | `PENDING_PAYMENT_EXPIRY_DAYS` | 7 | |
| C-34 | `MAX_DOMAINS_PER_PIXEL_SITE` | 3 | |
| C-35 | `MIN_DEADLINE_LEAD_DAYS` | 3 | Dates must be at least this far out |
| C-36 | `DEMO_VIDEO_HOSTS` | youtube.com, youtu.be, loom.com, vimeo.com, own R2 mp4 | Allowlist for link-page demo video |
| C-37 | `REFUND_HOLD_DAYS` | 14 | Purchases count toward commercial ladders after this hold; configurable per offer 7/14/30 |
| C-38 | `STRIPE_POLL_MINUTES` | 15 | Per connected founder |
| C-39 | `HOOK_LINE_MAX_CHARS` | 90 | Creator-edited wrapper headline, plain text |
| C-40 | `SUBHEAD_MAX_CHARS` | 120 | Founder wrapper subheadline |
| C-41 | `RESULTS_MIN_EVENTS` | 50 | A step-to-step rate and the leak finder need this many events at both steps |
| C-42 | `COST_PER_OUTCOME_MIN` | 3 | Alias of C-28; averages need at least this many outcomes |
| C-43 | `FEEDBACK_MIN_RESPONSES` | 3 | Public feedback counts appear at this many responses |
| C-44 | `CLAIM_TOKEN_DAYS` | 14 | Seeded drafts and claim links expire |
| C-45 | `TIER_EMAIL_MAX_PER_DEAL_PER_DAY` | 1 | Unlock emails are batched |
| C-46 | `SPLIT_NUDGE_MIN_CENTS` | 25000 | $250; shown once per offer |
| C-47 | `FEATURED_BOOST_PRICE_CENTS` | 9900 | Behind flag `featured_boost`, off at launch |
| C-48 | `MAX_PROOF_LINKS` | 8 | Per offer |
| C-49 | `LEVEL_THRESHOLDS` | [1, 5, 15] | Confirmed receipts for Verified finisher, Proven, Trusted |
| C-50 | `STRIPE_STALE_HOURS` | 48 | No successful sync for this long raises IR-22 |
| C-51 | `WRAPPER_RATIO_FLAG` | outbound clicks > unique views × 1.0, or code copies > unique views × 1.0 | IR-20 |
| C-52 | `LATE_EVENT_GRACE_HOURS` | 48 | In-window events received up to this long after the window ends still count; `settle_after` = last window end + this |
| C-53 | `TERMS_CONFIRM_HOURS` | 72 | Creator must confirm frozen terms; then the slot reopens |
| C-54 | `EXTENSION_MAX_DAYS` | 7 | Per deliverable, one request |
| C-55 | `EXTENSION_AUTO_GRANT_HOURS` | 48 | Founder silence auto-grants up to 3 days; logged, no penalty |
| C-56 | `FOUNDER_RESPONSE_TARGET_HOURS` | 24 | A recommendation shown in the builder, not an SLA; reminder to the founder at day 3 and day 6 |

## 10.4 Data model

### 10.4.1 Entity relationships

```
users 1--1 creators          users 1--* startups (V1: exactly 1 per founder)
startups 1--* offers 1--* applications *--1 creators
applications 1--0..1 deals   deals 1--* deliverables 1--* deliverable_posts 1--* metric_snapshots
deliverables 1--1 tracking_links 1--* click_events
startups 1--0..1 pixel_sites 1--* conversion_events *--0..1 tracking_links
deals 1--* settlements (versioned) 1--* payment_confirmations
deals 1--0..1 receipts          offers 1--* offer_payments
all state changes -> audit_log   integrity_flags attach to any entity
```

The five core objects from product planning map to tables: **campaign = `offers`**, **creator = `creators`**, **deal = `deals`**, **content_asset = `deliverables` + `deliverable_posts`**, **campaign_result = `metric_snapshots` + `conversion_events` + `settlements`**.

### 10.4.2 Schema (PostgreSQL, authoritative)

Enums are `text` with `CHECK` constraints (easier migrations). Money is `integer` cents. All timestamps are `timestamptz` in UTC.

```sql
create extension if not exists citext;

-- Auth.js adapter tables (accounts, sessions, verification_tokens) are created
-- by the adapter schema and are not repeated here. `users` is the shared table.

create table users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  email_verified_at timestamptz,
  name text,
  is_founder boolean not null default false,
  is_creator boolean not null default false,
  status text not null default 'active' check (status in ('active','suspended')),
  adult_attested_at timestamptz,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table startups (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references users(id),
  slug text not null unique,
  name text not null check (char_length(name) between 2 and 80),
  website_url text not null,
  pitch text check (char_length(pitch) <= 120),
  logo_key text,
  country text,
  founding_partner_number int unique,                 -- 1..30, null if not founding
  created_at timestamptz not null default now()
);
create unique index startups_one_per_owner on startups(owner_user_id);

create table pixel_sites (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null unique references startups(id),
  site_id text not null unique,                       -- public id, e.g. 'bp_site_9f3k...'
  domains text[] not null check (cardinality(domains) between 1 and 3),
  secret_enc bytea not null,                          -- AES-256-GCM, for HMAC server events
  verified_at timestamptz,
  last_event_at timestamptz,
  created_at timestamptz not null default now()
);

create table creators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id),
  handle text not null unique check (handle ~ '^[a-z0-9-]{3,30}$'),
  display_name text not null,
  bio text check (char_length(bio) <= 280),
  niches text[] not null default '{}',
  languages text[] not null default '{}',
  country text,
  created_at timestamptz not null default now()
);

create table social_accounts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id),
  platform text not null check (platform in ('youtube','tiktok','instagram','x')),
  handle text not null,
  platform_user_id text,                              -- e.g. YouTube channelId when verified
  verification text not null default 'self_reported'
     check (verification in ('self_reported','code_verified','oauth_verified')),
  verify_code text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (platform, handle)
);

create table offers (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null references startups(id),
  slug text not null unique,
  status text not null default 'draft' check (status in
    ('draft','pending_payment','live','paused','filled','expired','closed')),
  title text check (char_length(title) between 5 and 100),
  product_url text,
  objective text check (objective in ('signups','trials','purchases','ugc_assets','traffic')),
  deliverable_type text check (deliverable_type in
    ('ugc_production','sponsored_distribution','affiliate','hybrid')),
  audience_problem text check (char_length(audience_problem) <= 600),
  must_show text check (char_length(must_show) <= 400),
  no_go text check (char_length(no_go) <= 400),
  angle_cards jsonb not null default '[]' check (jsonb_array_length(angle_cards) <= 3),
  content_formats text[] not null default '{}',
  target_regions text[] not null default '{}',
  target_languages text[] not null default '{}',
  platforms text[] check (cardinality(platforms) >= 1),
  min_followers int,
  follower_min_is_required boolean not null default false,
  beginner_friendly boolean not null default false,
  usage_rights jsonb,                                 -- {organic_repost, paid_ads_days, spark_code, cross_post, collab_post}
  terms jsonb,                                        -- Terms (Appendix E), validated by Zod + validateTerms
  measurement_days smallint not null default 14 check (measurement_days in (7,14,30)),
  attribution_days smallint not null default 14 check (attribution_days in (7,14,30)),
  slots_total smallint check (slots_total between 1 and 10),
  slots_filled smallint not null default 0 check (slots_filled between 0 and 10),
  require_draft_link boolean not null default false,
  disclosure_required boolean not null default true check (disclosure_required),
  link_mode text not null default 'wrapper' check (link_mode in ('wrapper','direct')),
  coupon_code text,
  is_founding_listing boolean not null default false,
  listing_starts_at timestamptz,
  listing_ends_at timestamptz,
  extension_used boolean not null default false,
  created_at timestamptz not null default now(),
  check (slots_filled <= slots_total),
  -- R3 (ADR-004): the eleven columns above are nullable only while the offer is a draft.
  constraint offers_published_complete_check check (
    status = 'draft' or (
      title is not null and product_url is not null and objective is not null
      and deliverable_type is not null and audience_problem is not null
      and must_show is not null and no_go is not null and platforms is not null
      and usage_rights is not null and terms is not null and slots_total is not null
    )
  )
);
create index offers_live on offers(status, listing_ends_at);

create table offer_payments (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  polar_checkout_id text unique,
  polar_order_id text unique,
  amount_cents int not null,
  currency text not null default 'USD',
  status text not null check (status in ('created','paid','refunded','failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  creator_id uuid not null references creators(id),
  pitch text not null check (char_length(pitch) <= 500),
  uses_product text not null check (uses_product in ('yes','no','tried')),
  uses_note text check (char_length(uses_note) <= 200),
  work_links text[] not null default '{}',
  platform text not null,
  social_account_id uuid references social_accounts(id),
  active_deals_self_reported text check (active_deals_self_reported in ('0-2','3-5','6+')),
  status text not null default 'submitted' check (status in
    ('submitted','accepted','declined','withdrawn','auto_closed')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (offer_id, creator_id)
);

create table deals (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  application_id uuid unique references applications(id),   -- null for free rebooks
  rebooked_from_deal_id uuid references deals(id),
  startup_id uuid not null references startups(id),
  creator_id uuid not null references creators(id),
  status text not null default 'awaiting_confirmation' check (status in
    ('invited','active','measuring','awaiting_founder_review','statement_issued',
     'paid_marked','completed','completed_unacknowledged','disputed','cancelled','lapsed')),
  terms_snapshot jsonb not null,
  terms_hash text not null,
  founder_decision_accept_reported boolean,                -- null until decided
  measurement_days smallint not null,
  attribution_days smallint not null,
  settle_after timestamptz,                                -- last post + measurement window
  review_deadline timestamptz,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index deals_due on deals(status, settle_after);

create table deliverables (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  seq smallint not null,
  title text not null,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in
    ('pending','draft_submitted','changes_requested','draft_approved',
     'posted','fix_requested','approved','rejected','lapsed','cancelled')),
  draft_url text,
  first_posted_at timestamptz,
  approved_at timestamptz,
  fix_requested_at timestamptz,
  overdue_flagged_at timestamptz,
  unique (deal_id, seq)
);

create table deliverable_posts (            -- cross-posts of the SAME deliverable
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references deliverables(id),
  platform text not null check (platform in ('youtube','tiktok','instagram','x','other')),
  url text not null,
  platform_post_id text,
  owner_verified boolean not null default false,
  posted_at timestamptz not null,
  disclosure_attested boolean not null,
  unique (deliverable_id, url)
);

create table tracking_links (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null unique references deliverables(id),
  code text not null unique check (code ~ '^[0-9A-HJKMNP-TV-Z]{8}$'),   -- Crockford base32
  destination_url text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table click_events (
  id bigserial primary key,
  link_id uuid not null references tracking_links(id),
  occurred_at timestamptz not null default now(),
  ip_hash text not null,                                   -- sha256(ip + daily salt)
  ua_class text not null check (ua_class in ('browser','bot','preview','unknown')),
  is_unique boolean not null,
  excluded_reason text
);
create index click_events_link on click_events(link_id, occurred_at);

create table conversion_events (
  id bigserial primary key,
  site_id text not null,
  startup_id uuid not null references startups(id),
  link_id uuid references tracking_links(id),
  event_id text not null,
  event_type text not null check (event_type in ('signup','trial','purchase','verify','ping')),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  source text not null check (source in ('pixel','server')),
  user_ref text,
  email_sha256 text,
  value_cents int,
  excluded_reason text,                                    -- null = counted
  unique (site_id, event_id)
);
create index conversion_events_link on conversion_events(link_id, event_type) where excluded_reason is null;

create table metric_snapshots (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references deliverable_posts(id),
  taken_at timestamptz not null default now(),
  views bigint not null check (views >= 0),
  source text not null check (source in ('api','creator_reported')),
  verification text not null check (verification in ('verified','creator_reported')),
  raw jsonb
);

create table evidence_uploads (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references deliverables(id),
  uploader_user_id uuid not null references users(id),
  file_key text not null,
  mime text not null,
  bytes int not null check (bytes <= 5242880),
  created_at timestamptz not null default now()
);

create table settlements (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  version smallint not null,
  terms_hash text not null,
  inputs jsonb not null,                                   -- metrics + decision used
  inputs_hash text not null,
  lines jsonb not null,
  base_cents int not null,
  bonus_cents int not null,
  total_cents int not null,
  excluded_would_add_cents int not null default 0,
  revision_reason text,
  issued_at timestamptz not null default now(),
  unique (deal_id, version)
);

create table payment_confirmations (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references settlements(id),
  kind text not null check (kind in
    ('founder_marked_paid','creator_acknowledged','creator_disputed','auto_unacknowledged')),
  actor_user_id uuid references users(id),
  method text,
  reference text,
  amount_cents int,
  reason text,
  created_at timestamptz not null default now()
);

create table receipts (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null unique references deals(id),
  settlement_id uuid not null references settlements(id),
  is_public boolean not null default false,
  allow_search_engines boolean not null default false,
  show_spend boolean not null default false,               -- founder controls
  payload jsonb not null,                                  -- canonical receipt data
  content_hash text not null,
  voided_at timestamptz,
  created_at timestamptz not null default now()
);

create table reliability_events (
  id bigserial primary key,
  subject_type text not null check (subject_type in ('creator','founder')),
  subject_id uuid not null,
  kind text not null check (kind in
    ('missed_deadline','cancelled_after_accept','no_response_7d','payment_overdue',
     'dispute_raised','completed_on_time','completed_late')),
  deal_id uuid references deals(id),
  occurred_at timestamptz not null default now()
);

create table alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  niches text[] not null default '{}',
  consent_at timestamptz not null,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  token text not null unique
);

create table notifications_outbox (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,                    -- e.g. 'E-15:deal:<id>:v1'
  to_email citext not null,
  template text not null,
  payload jsonb not null,
  send_after timestamptz not null default now(),
  status text not null default 'queued' check (status in ('queued','sent','failed','suppressed')),
  attempts smallint not null default 0,
  sent_at timestamptz,
  provider_message_id text
);

create table webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  payload jsonb not null,
  unique (provider, event_id)
);

create table integrity_flags (
  id uuid primary key default gen_random_uuid(),
  rule_code text not null,                                 -- 'IR-10'
  severity text not null check (severity in ('low','medium','high')),
  entity_type text not null,
  entity_id uuid not null,
  details jsonb not null default '{}',
  status text not null default 'open' check (status in ('open','cleared','confirmed')),
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid references users(id),
  entity_type text not null,
  entity_id uuid not null,
  reason text not null check (char_length(reason) <= 500),
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table audit_log (
  id bigserial primary key,
  actor_user_id uuid,
  actor_kind text not null check (actor_kind in ('user','system','operator')),
  action text not null,                                    -- 'deal.transition', 'settlement.issue'
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  request_id text,
  created_at timestamptz not null default now()
);
-- Append-only: revoke update/delete on audit_log, settlements, payment_confirmations,
-- receipts (except is_public/show_spend/allow_search_engines/voided_at), click_events,
-- conversion_events from the application database role.
```

### 10.4.3 Data-flow summary

| Data | Written by | Read by | Retention |
|---|---|---|---|
| Offers, applications, deals | App on user action | Both parties, public (offers only) | Until account deletion + 24 months for records tied to settlements |
| Clicks | `/try/[code]` | Founder, creator (counts), settlement | 24 months, then aggregated |
| Conversion events | `/api/track/event` | Founder, creator (counts), settlement | 24 months |
| Snapshots/evidence | Jobs and creators | Parties, settlement | 24 months |
| Settlements, confirmations, receipts, audit | App/system | Parties; operator | 7 years (accounting/legal; confirm with advisor) |
| Raw IPs | Never stored | n/a | n/a (only a daily-salted hash) |

### 10.4.4 Migrations

- `drizzle-kit generate` produces SQL files committed to `/db/migrations`. Each PR that changes the schema includes its migration.
- Forward-only. Destructive changes use expand → backfill → contract across two deploys.
- CI runs all migrations on an empty database and compares to `schema.ts`.
- Production migrations run in the deploy pipeline before the new version receives traffic.
- A seed script creates a demo startup, two offers, two creators and a settled deal for staging and e2e.

### 10.4.4 v1.1 schema additions

These extend the tables above. Migrations are additive; existing columns keep their meaning.

```sql
-- Offer additions
alter table offers
  add column wrapper_headline text check (char_length(wrapper_headline) <= 120),      -- founder default hook/subhead
  add column wrapper_subheadline text check (char_length(wrapper_subheadline) <= 120),
  add column demo_video_url text,                                                      -- host must be in C-36
  add column cta_label text not null default 'Try it' check (char_length(cta_label) <= 24),
  add column suggested_cta text check (char_length(suggested_cta) <= 160),
  add column product_in_first_15s boolean not null default false,
  add column experiment_mode boolean not null default false,
  add column payout_schedule text not null default 'on_completion' check (payout_schedule in ('on_completion','batch')),
  add column payout_batch_size smallint check (payout_batch_size between 2 and 10),
  add column equity_discussion boolean not null default false,                         -- label only; never in Terms
  add column proof_links jsonb not null default '[]' check (jsonb_array_length(proof_links) <= 8),
  add column uses_promo_codes boolean not null default false,
  add column coupon_text text check (char_length(coupon_text) <= 80),
  add column is_featured boolean not null default false,
  add column featured_until timestamptz,
  add column commercial_source text check (commercial_source in ('stripe','server')); -- required if Terms has a customer or revenue ladder

-- Deal additions
alter table deals
  add column angle_index smallint,                       -- which angle card the deal uses (null = creator's own)
  add column promo_code text,                            -- unique among a founder's deals (partial unique index below)
  add column hook_line text check (char_length(hook_line) <= 90),
  add column link_mode text not null default 'wrapper' check (link_mode in ('wrapper','direct')),
  add column founder_note text check (char_length(founder_note) <= 500),
  add column kit_version int not null default 1;
create unique index deals_promo_unique on deals(startup_id, lower(promo_code)) where promo_code is not null and status not in ('cancelled');

-- Click/telemetry events: extend with a kind
alter table click_events
  add column kind text not null default 'outbound_click'
    check (kind in ('view','video_play','coupon_copied','outbound_click','direct_click'));
-- IR-02 and IR-10 count only kinds 'outbound_click' and 'direct_click' as clicks.
-- 'view' rows carry is_unique per C-20; other kinds are append-only and not deduplicated.

-- Stripe connection (one per startup)
create table stripe_connections (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null unique references startups(id),
  key_ciphertext bytea not null,                         -- restricted read-only key, envelope-encrypted
  key_last4 text not null,
  status text not null check (status in ('active','invalid','revoked')),
  verified_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  show_verified_revenue boolean not null default false,
  revenue_display text not null default 'band' check (revenue_display in ('band','exact')),
  created_at timestamptz not null default now()
);

-- Verified purchases carrying a creator's code (from Stripe or signed server events)
create table purchases (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  startup_id uuid not null references startups(id),
  source text not null check (source in ('stripe','server')),
  external_id text not null,                              -- payment intent / invoice / event id
  customer_ref text not null,                             -- hashed customer identifier
  amount_cents int not null check (amount_cents >= 0),    -- net of tax
  refunded_cents int not null default 0 check (refunded_cents >= 0),
  currency text not null default 'usd' check (currency = 'usd'),
  occurred_at timestamptz not null,
  hold_until timestamptz not null,                        -- occurred_at + REFUND_HOLD_DAYS
  status text not null default 'qualifying' check (status in ('qualifying','verified','refunded','disputed','excluded')),
  excluded_reason text,
  unique (startup_id, source, external_id)
);
create index purchases_deal on purchases(deal_id, status);

-- Bonus lifecycle (derived, one row per ladder tier reached)
create table bonus_unlocks (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  ladder text not null check (ladder in ('views','customers','revenue')),
  tier_index smallint not null,
  amount_cents int not null,
  state text not null check (state in ('pending','qualifying','verified','disputed','payable','paid')),
  first_reached_at timestamptz not null default now(),
  notified_at timestamptz,
  unique (deal_id, ladder, tier_index)
);

-- Feedback (private; counts public after C-43)
create table deal_feedback (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references deals(id),
  from_role text not null check (from_role in ('founder','creator')),
  chip_1 boolean, chip_2 boolean, chip_3 boolean,
  created_at timestamptz not null default now(),
  unique (deal_id, from_role)
);

-- Claim tokens for seeded drafts
create table claim_tokens (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers(id),
  token_hash text not null unique,
  target_email_hash text not null,
  expires_at timestamptz not null,
  claimed_by uuid references users(id),
  claimed_at timestamptz,
  suppressed boolean not null default false
);

-- Creator capability
alter table creators
  add column formats text[] not null default '{}',
  add column audience_countries text[] not null default '{}' check (cardinality(audience_countries) <= 3),
  add column active_deals_band text check (active_deals_band in ('0-2','3-5','6+')),
  add column languages text[] not null default '{}';

-- Founder reply-time (derived; refreshed by tick)
alter table startups add column median_reply_hours numeric(6,1);

-- Proof signals (derived; YouTube computed, others self-reported)
alter table social_accounts add column median_views_last10 int, add column median_views_source text
  check (median_views_source in ('youtube_api','creator_reported'));

-- Wrapper preview and tools produce no rows by design.
```

Row-level security: `stripe_connections`, `purchases`, `bonus_unlocks` follow the founder/creator visibility rules of `deals`; `key_ciphertext` is never selectable by the application role except through the sync job's service role. `deal_feedback` rows are readable only by the author until C-43 counts are aggregated into a view.

### 10.4.5 v1.2 schema deltas

```sql
-- v1.2 deltas
alter table deals drop constraint deals_status_check,
  add constraint deals_status_check check (status in
    ('invited','awaiting_confirmation','expired_unconfirmed','active','measuring','awaiting_founder_review',
     'statement_issued','paid_marked','completed','completed_unacknowledged','disputed','cancelled','lapsed'));
alter table deals add column confirm_by timestamptz, add column confirmed_at timestamptz;   -- F-47
alter table deals alter column status set default 'awaiting_confirmation';                   -- R9 (ADR-010)

-- Per-click attribution token (replaces deliverable-level bp_ref)
alter table click_events add column click_token text unique;                                   -- minted on outbound/direct clicks only
alter table conversion_events add column click_token text references click_events(click_token);
create unique index conversion_dedupe on conversion_events(link_id, click_token, event_type) where click_token is not null;
-- A conversion's link_id is resolved from click_token. IR-03 applies when the token is missing or unknown.

-- Readable link slugs instead of 8-character codes
alter table tracking_links drop constraint tracking_links_code_check,
  add check (code ~ '^[a-z0-9][a-z0-9-]{2,39}$');   -- e.g. alex-supademo; collisions get a numeric suffix

-- Offer additions (Campaign Launch System)
alter table offers
  add column product_state text check (product_state in ('live','beta','waitlist','limited')),
  add column known_limitations text check (char_length(known_limitations) <= 400),
  add column account_type text not null default 'creator_own' check (account_type in ('creator_own','dedicated','series')),
  add column payment_due_days smallint not null default 14 check (payment_due_days in (7,14,30)),
  add column rights_detail jsonb not null default '{}',          -- {platforms, duration_days, territory, edit_allowed, starts_at, ends_at, whitelisting_agreed}
  add column fit_answers jsonb,                                  -- the five fit-check answers; advisory only
  add column publish_authority_ack_at timestamptz;                -- founder confirmed the right to publish claims and assets
alter table applications add column comprehension_note text check (char_length(comprehension_note) <= 200);

-- Extension requests (F-45)
create table deadline_extensions (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null unique references deliverables(id),
  requested_days smallint not null check (requested_days between 1 and 7),
  status text not null check (status in ('requested','granted','declined','auto_granted')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz
);

-- Evidence class (shared vocabulary across snapshots, events and purchases)
-- values: platform_verified, server_verified, brasspin_recorded, instrumented_client_event,
--         creator_reported, founder_reported, creator_confirmed, unverified   (mapping in §9.3.2)
alter table metric_snapshots add column evidence_class text;
alter table conversion_events add column evidence_class text;
alter table purchases add column evidence_class text;
```

### 10.4.6 v1.3 schema deltas

**None required for V1.** If F-49 is later approved: `alter table creator_profiles add column pay_preference text check (pay_preference in ('flat','flat_bonus','performance','none'));`. The receipt "Hide amounts" option affects only the downloaded share image; public receipt amounts continue to follow the existing spend-visibility setting (F-19).

## 10.5 State machines

Every transition is a named function, validates the guard, writes the row and an audit row in one transaction, and enqueues any email through the outbox (idempotency key = template + entity + version).

### 10.5.1 Offer

```
draft --publish(free slot)--------------------------> live
draft --publish(paid)--> pending_payment --webhook paid--> live
pending_payment --7 days--> draft (checkout expired)
live --pause (founder|operator|refund)--> paused --resume--> live
live --slots_filled = slots_total--> filled
live|filled --listing_ends_at passes--> expired   (or extend once if 0 applications)
live|paused|filled --founder closes--> closed
```

| From → To | Actor | Guard | Side effects |
|---|---|---|---|
| draft → live | Founder | validateTerms ok; free slot claimed OR no payment needed; pixel verified if conversion bonus | slug final; listing dates set; E-02 |
| draft → pending_payment | Founder | validateTerms ok; no free slot | Polar checkout created |
| pending_payment → live | Webhook | event verified; amount = 3900 | `offer_payments.paid`; E-02 |
| live → expired | Tick | `listing_ends_at <= now` and (applications > 0 or extension used) | E-20 earlier at −3 days |
| live → live (extended) | Tick | `listing_ends_at <= now`, 0 applications, `extension_used = false` | `listing_ends_at += 30d`, `extension_used = true`, E-21 |

### 10.5.2 Application

```
submitted --accept--> accepted (deal created)
submitted --decline--> declined
submitted --withdraw--> withdrawn
submitted --7 days no founder action--> auto_closed  (+ reliability event no_response_7d for founder)
```

### 10.5.3 Deal

```
(application accepted) --> awaiting_confirmation --creator confirms within 72 h (C-53)--> active
awaiting_confirmation --72 h--> expired_unconfirmed   (slot reopens; no reliability event)
(invited) --creator accepts--> active          (free rebooks only)
active --all deliverables terminal--> measuring
measuring --settle_after passed--> awaiting_founder_review   (if creator-reported items)
                                  \--> statement_issued      (if none)
awaiting_founder_review --decision or 3 days--> statement_issued
statement_issued --founder marks paid--> paid_marked
paid_marked --creator acknowledges--> completed  (receipt created)
paid_marked --creator disputes--> disputed
disputed --creator resolves--> completed                (R9, R26; writes an audit row and a signed receipt)
disputed --founder resolves--> completed_unacknowledged (R9, R26; writes an audit row and a signed receipt)
paid_marked --7 days--> completed_unacknowledged
active --cancel (either, before any post)--> cancelled
active --all deliverables lapsed/cancelled--> lapsed
```

### 10.5.4 Deliverable

```
pending --(require_draft)--> draft_submitted <--> changes_requested --> draft_approved
pending|draft_approved --post logged--> posted
posted --founder approves | 3 days silence--> approved
posted --founder requests fix (once)--> fix_requested --creator resubmits--> posted
fix_requested --3 days--> rejected
pending|changes_requested --due + 3 days grace + founder cancel | +7 days auto--> lapsed
```

**Rule for founder-caused delay:** if a draft sat unreviewed longer than the reminder window, the due date extends by the idle time (logged), and no creator reliability event is recorded.

### 10.5.5 Statement and payment

```
settlement v1 issued
   -> founder marks paid -> creator acknowledges | disputes | silence (7 days)
   -> founder may "revise" with a reason -> the next version supersedes the previous one -> creator must acknowledge it (no cap on versions, R14)
```

## 10.6 API contracts

### 10.6.1 Conventions

- Base path `/api/v1`. JSON in and out. `application/json; charset=utf-8`.
- Auth: session cookie (httpOnly, Secure, SameSite=Lax). CSRF (R25, replaces the per-request token): every mutating request is checked for an allowed `Origin` and an allowed `Sec-Fetch-Site`, on top of `SameSite=Lax` cookies.
- **Idempotency:** `POST` endpoints that create things accept `Idempotency-Key`; repeats within 24 hours return the original result. The header is **required** (R15) on `POST /offers/{id}/publish` and on `POST /deals/{id}/statement/mark-paid`, `/acknowledge`, `/dispute` and `/revise`; a request without it returns `422 validation_error` with `field: "Idempotency-Key"`, `rule: "required"`.
- **Pagination:** cursor-based: `?limit=20&cursor=...`; response `{ items, next_cursor }`.
- **Money:** integer cents, field names end with `_cents`.
- **Time:** ISO 8601 UTC strings.
- **Errors:**

```json
{ "error": { "code": "validation_error", "message": "Base pay must be at least $25.",
  "details": [{ "field": "terms.baseCents", "rule": "min" }], "request_id": "req_8f2a" } }
```

| HTTP | `code` | When |
|---|---|---|
| 401 | `unauthorized` | Not signed in |
| 402 | `payment_required` | Listing needs payment |
| 403 | `forbidden` | Signed in but not allowed |
| 404 | `not_found` | Missing or not visible to you |
| 409 | `state_conflict` | Invalid transition; `details.allowed` lists valid actions |
| 422 | `validation_error` | Schema/rule violation |
| 429 | `rate_limited` | `Retry-After` header set |
| 500 | `internal_error` | Always logged to Sentry with `request_id` |

### 10.6.2 Endpoint catalogue

| Area | Method + path | Who | Purpose |
|---|---|---|---|
| Auth | `POST /auth/signin` (Auth.js) | Anyone | Magic link |
| Me | `GET /me` | Signed in | Roles, startup, creator, counts |
| Startup | `PUT /startups/me` | Founder | Create/update profile |
| Offers | `POST /offers` | Founder | Create draft |
| | `PATCH /offers/{id}` | Owner | Edit draft; limited edits when live |
| | `POST /offers/{id}/validate` | Owner | Run full validation, return plain-language summary |
| | `POST /offers/{id}/publish` | Owner | Free slot or checkout URL |
| | `POST /offers/{id}/pause` · `/close` · `/duplicate` | Owner | |
| | `GET /offers` | Public | Filters: `niche, format, region, language, beginner, pay_type, platform` |
| | `GET /offers/{slug}` | Public | Offer detail |
| Applications | `POST /offers/{id}/applications` | Creator | Apply |
| | `GET /offers/{id}/applications` | Owner | List |
| | `POST /applications/{id}/accept` · `/decline` · `/withdraw` | Owner / creator | |
| Deals | `GET /deals` · `GET /deals/{id}` | Parties | |
| | `POST /deals/{id}/cancel` | Parties | Only before any post |
| | `POST /deals/{id}/rebook` | Founder | Free direct deal |
| | `POST /deals/{id}/accept-invite` · `/decline-invite` | Creator | |
| Deliverables | `POST /deliverables/{id}/draft` | Creator | Paste draft link |
| | `POST /deliverables/{id}/draft/approve` · `/changes` | Founder | |
| | `POST /deliverables/{id}/posts` | Creator | Add a live post (can be called per cross-post) |
| | `POST /deliverables/{id}/approve` · `/fix` · `/resubmit` | Founder / creator | |
| | `POST /deliverables/{id}/reported-metrics` | Creator | Views per post |
| | `POST /deliverables/{id}/evidence/presign` | Creator | Presigned upload URL |
| Review | `POST /deals/{id}/review-reported` | Founder | Accept or exclude |
| Statement | `GET /deals/{id}/statement` | Parties | Latest + history |
| | `POST /deals/{id}/statement/mark-paid` | Founder | |
| | `POST /deals/{id}/statement/acknowledge` · `/dispute` | Creator | |
| | `POST /deals/{id}/statement/revise` | Founder | Requires `Idempotency-Key`; no limit on versions (R14) |
| Receipts | `PATCH /receipts/{id}/visibility` | Creator (public/search), Founder (`show_spend`) | |
| Pixel | `POST /pixel/site` · `POST /pixel/site/rotate-secret` · `GET /pixel/status` | Founder | |
| Alerts | `POST /alerts/subscribe` · `GET /alerts/confirm` · `GET /alerts/unsubscribe` | Public | |
| Reports | `POST /reports` | Signed in | |
| Public pages | `GET /offers/{slug}` · `/r/{id}` · `/c/{handle}` · `/s/{slug}` · `/try/{code}` | Public | HTML |
| Ingest | `POST /api/track/event` | Public (origin/HMAC checked) | |
| Webhooks | `POST /api/webhooks/polar` | Polar (signature verified) | |
| Scheduler | `POST /api/cron/tick` | Cron (bearer secret) | |
| Health | `GET /api/health` | Public | DB ping, version |

### 10.6.3 Key request/response contracts

**Create offer (draft)** — `POST /api/v1/offers`

```json
{
  "title": "Make 5 short videos showing how [Product] saves 3 hours a week",
  "product_url": "https://example.com",
  "objective": "signups",
  "deliverable_type": "sponsored_distribution",
  "platforms": ["youtube", "tiktok"],
  "audience_problem": "Solo founders waste hours on invoicing.",
  "must_show": "The invoice created in under 60 seconds.",
  "no_go": "No claims about tax advice.",
  "angle_cards": [{ "hook": "I stopped sending invoices manually", "reference_url": null }],
  "usage_rights": { "organic_repost": true, "paid_ads_days": 0, "spark_code": false, "cross_post": true, "collab_post": false },
  "terms": {
    "currency": "USD", "deliverablesTotal": 5, "baseCents": 50000, "totalCapCents": 100000,
    "bonus": { "capCents": 50000,
      "views": { "mode": "best_deliverable_only", "minViewsGate": 1000,
        "tiers": [ { "thresholdViews": 100000, "amountCents": 10000 },
                   { "thresholdViews": 250000, "amountCents": 25000 },
                   { "thresholdViews": 500000, "amountCents": 50000 } ] } } },
  "measurement_days": 14, "attribution_days": 14, "slots_total": 2,
  "deliverable_schedule": [{ "seq": 1, "due_at": "2026-12-28T12:00:00Z" }],
  "require_draft_link": false, "link_mode": "wrapper"
}
```

Response `201`: `{ "id": "...", "status": "draft", "slug": "make-5-short-videos-x7k2", "summary": "You'll pay $500.00 for 5 videos. Up to $500.00 more if a video reaches 500,000 views. The most you can pay is $1,000.00." }`

**Publish** — `POST /api/v1/offers/{id}/publish`

- Free slot: `200 { "status": "live", "founding_partner_number": 12 }`
- Needs payment: `402 { "error": { "code": "payment_required" }, "checkout_url": "https://…polar…", "amount_cents": 3900 }`

**Apply** — `POST /api/v1/offers/{id}/applications`

```json
{ "pitch": "I make dev tool walkthroughs; 40k views avg on YouTube.", "uses_product": "tried",
  "uses_note": "Used the free tier last month.", "work_links": ["https://youtube.com/..."],
  "platform": "youtube", "active_deals_self_reported": "0-2" }
```

Response `201 { "application_id": "...", "status": "submitted" }`. `409 state_conflict` if offer not live or slots full; duplicate returns the existing application with `200`.

**Accept** — `POST /api/v1/applications/{id}/accept` → `201 { "deal_id": "...", "terms_hash": "sha256...", "deliverables": [] }` (R17: tracking links are created when the creator confirms the terms, US-05 and F-47, not at accept)

**Log a post** — `POST /api/v1/deliverables/{id}/posts`

```json
{ "platform": "youtube", "url": "https://www.youtube.com/watch?v=abc123",
  "disclosure_attested": true }
```

Validation: https; platform host allowlist; `disclosure_attested` must be true when the offer requires it. Response `201 { "post_id": "...", "owner_verified": true }`.

**Ingest event** — `POST /api/track/event`

```json
{ "site": "bp_site_9f3k...", "ref": "7K3M9QXA", "type": "signup",
  "event_id": "b4c2…uuid", "occurred_at": "2026-12-20T10:15:00Z",
  "user_ref": "u_1042", "test": false }
```

Pixel path: browser `Origin` must match a registered domain. Server path: header `X-BD-Signature: t=1766225700,v1=<hex>` where `v1 = HMAC_SHA256(secret, t + "." + rawBody)` and `|now − t| ≤ 300s`; optional `email_sha256` allowed only on this path. Responses: `202 { "status": "counted" | "stored_excluded" | "duplicate" }`; `401/403/429` per rules.

**Mark paid** — `POST /api/v1/deals/{id}/statement/mark-paid`

```json
{ "method": "paypal", "reference": "TXN-7788", "amount_cents": 75000 }
```

**Acknowledge / dispute** — `POST .../acknowledge` (empty body) → `200 { "deal_status": "completed", "receipt_id": "..." }` · `POST .../dispute` with `{ "reason": "not_received" | "wrong_amount" | "other", "note": "≤ 300 chars" }`.

**Get statement** — `GET /api/v1/deals/{id}/statement`

```json
{ "version": 1, "status": "statement_issued", "currency": "USD",
  "lines": [ { "code": "BASE", "label": "Base pay for approved deliverables", "cents": 50000 },
             { "code": "VIEW_BONUS", "label": "View milestone bonus", "cents": 25000 } ],
  "base_cents": 50000, "bonus_cents": 25000, "total_cents": 75000,
  "excluded_would_add_cents": 25000, "inputs_hash": "…",
  "inputs": { "approved_deliverables": 5, "views": [ { "deliverable": 2, "best_views": 480000, "verification": "verified" } ],
              "conversions": { "verified": 0, "creator_reported": 0 } },
  "payment": { "state": "awaiting_payment", "due_by": "2027-01-04T00:00:00Z" } }
```

### 10.6.5 v1.1 endpoint additions

| Method and path | Auth | Purpose | Notes |
|---|---|---|---|
| `GET /try/[code]` | none | Wrapper or direct redirect | Not under `/api/v1`; response p95 per §11.1 |
| `POST /api/v1/try/[code]/event` | none | `video_play`, `coupon_copied` | Rate-limited; bot-filtered; 204 |
| `PATCH /api/v1/deals/{id}/hook` | creator | Edit hook line (C-39) | Stripped to plain text; audit row |
| `GET /api/v1/deals/{id}/kit` | deal parties | Creator Kit blocks | Deterministic; ETag by `kit_version` |
| `GET /api/v1/deals/{id}/progress` | deal parties | Ladder progress via `escalatorProgress` | Includes source labels and hold state |
| `POST /api/v1/simulate` | none | Earnings simulator | Pure `computeSettlement`; no storage; rate-limited |
| `POST /api/v1/stripe/connect` | founder | Validate and store restricted key | Dry-run reads; never stores a key that fails validation |
| `DELETE /api/v1/stripe/connect` | founder | Disconnect and delete key | Purchases already recorded stay |
| `POST /api/v1/deals/{id}/promo-code` | founder | Set or change the code | Unique per founder (IR-18) |
| `GET /api/v1/offers/{id}/results` | founder | Funnel, compare table, leak finder | Never computed with fewer than C-41 events per step |
| `PATCH /api/v1/deliverables/{id}/winner` | founder | Mark or unmark winner | |
| `PATCH /api/v1/deals/{id}/note` | founder | Founder note (500) | |
| `POST /api/v1/deals/{id}/feedback` | deal parties | One-tap chips | One row per party |
| `POST /api/v1/economics-check` | founder | Max-CPM and break-even from typed assumptions | Pure; no storage |
| `GET /claim/[token]` and `POST /api/v1/claim` | none, then email-verified | Ownership transfer | Single use; hashed token |
| `GET /api/v1/stripe/revenue-badge/{startup}` | public | Verified net revenue band or figure | Only if `show_verified_revenue` |

Server events (US-08) accept `value_cents` (integer, USD, net of tax) and an optional `customer_ref`; accepted events with `value_cents` and a known `bp_ref` create `purchases` rows with `source = server`.

## 10.7 Settlement engine (specialized logic)

**Where:** `/lib/domain/settlement`. Reference implementation: Appendix E. It is a **pure function**: `computeSettlement(terms, metrics, decision) → Settlement`. No I/O, no clocks, no randomness, no LLM.

### 10.7.1 Rules (authoritative)

1. **Currency and units:** USD, integer cents.
2. **Base:** if every deliverable is approved, `base = baseCents`. Otherwise `base = floor(baseCents × approved ÷ deliverablesTotal)`.
3. **Views per deliverable:** take the **single highest eligible post** among its cross-posts. Views never add across platforms.
4. **Eligible views:** `verified` always; `creator_reported` only if the founder accepted creator-reported numbers.
5. **Minimum-views gate:** a deliverable below `minViewsGate` earns **no view bonus**; the base is never gated.
6. **Tiers are not cumulative.** A deliverable's view bonus is the amount of the highest tier whose threshold it reached.
7. **Modes:** `best_deliverable_only` pays the largest single deliverable's tier amount; `per_deliverable` pays the sum of every deliverable's tier amount.
8. **Conversion bonus:** `min(countable conversions, maxPaidConversions) × perConversionCents`. Countable = `verified` + (`creatorReported` if accepted).
9. **Caps order:** (a) bonus cap on total bonus; (b) total cap on `base + bonus`. Each reduction appears as its own statement line.
10. **Creator-reported numbers not accepted** are excluded, and the statement shows `excluded_would_add_cents` (what the total would be if accepted).
11. **Inputs hash:** SHA-256 of canonical JSON of terms, metrics and decision, stored with the statement.
12. **Customer ladder (v1.1):** the bonus is the amount of the highest tier whose `threshold` (paid customers) is ≤ `metrics.paidCustomers`. Tiers are non-cumulative. Only verified or founder-signed counts are ever passed in.
13. **Revenue ladder (v1.1):** the same, with `threshold` in cents against `metrics.netRevenueCents` (after refunds and chargebacks).
14. **Ladders add** (views + conversions + customers + revenue). The **bonus cap** applies to their sum first, then the **total cap** to base + bonus; each reduction is its own line.
15. **Monotonicity:** more views, customers or revenue never lowers the total (property test).
16. **Progress:** `escalatorProgress(terms, metrics, accept)` returns current value, tier reached, remaining to the next tier and the next amount for each ladder; it is the only source for the live meter and the simulator labels.

### 10.7.2 Decision tree

```
START: deal reaches settle_after
 |-- any deliverable approved? -- no --> deal.lapsed (no statement)
 |-- any creator_reported numbers that would change the result?
 |       yes --> status awaiting_founder_review (3 days)
 |               founder accepts -> decision.accept = true
 |               founder excludes or silent -> decision.accept = false
 |-- any conversion flagged 'under review'? -> excluded from counts, listed on statement
 |-- run computeSettlement(terms_snapshot, metrics, decision)
 |-- insert settlements(version = 1) + audit_log -> statement_issued -> E-15 to both
```

### 10.7.3 Verified worked examples (these are the engine's real outputs, covered by tests)

| Case | Terms | Inputs | Result |
|---|---|---|---|
| **A: best deliverable, creator-reported excluded** | Base $500 for 5; tiers $100/$250/$500 at 100k/250k/500k; gate 1,000; bonus cap $500; total cap $1,000 | d1: TikTok 120k + Instagram 90k (cross-posts, verified); d2: 480k; d3: 8k; d4: 500; d5: YouTube 1.2M creator-reported (not accepted) | Base **$500.00**, bonus **$250.00** (d2 hits the 250k tier), total **$750.00**; "would add $250.00" |
| **B: same, founder accepts d5** | same | d5 counts: 1.2M reaches the 500k tier | Bonus **$500.00**, total **$1,000.00** (equals total cap) |
| **C: partial delivery** | Base $500 for 5 | 3 approved | Base **$300.00**; plus bonus **$250.00** → **$550.00** |
| **D: conversion bonus capped** | Base $200 for 1; $5 per signup, max 40 paid; bonus cap $150; total cap $350 | 52 verified signups | Conversion bonus raw $200 → capped line −$50 → bonus **$150.00**, total **$350.00** |
| **E: below the gate** | Base $500 for 1; gate 1,000 | 900 views | Bonus **$0.00**, total **$500.00** (base is never gated) |
| **F: per-deliverable mode** | As A with `per_deliverable` | Same views | d1 120k → $100; d2 480k → $250 → bonus **$350.00** (under the $500 cap) |
| **G: Performance Escalator (customer and revenue ladders)** | Base $150 for 1; +$150 at 10 paid customers; +$400 at $1,000 net revenue; total cap $700 | 12 verified paid customers; $1,200.00 net revenue after refunds | Base **$150.00**; customer bonus **$150.00**; revenue bonus **$400.00**; total **$700.00** (exactly the cap) |
| **H: Just short** | Same as G | 9 customers; $999.99 | Base **$150.00**; bonus **$0.00**; total **$150.00** |
| **I: One ladder only** | Same as G | 10 customers; $999.99 | Base $150 + customer $150 = **$300.00** |
| **J: Ladders add, tiers do not** | Customers tiers $100 at 5 and $200 at 10; revenue tier $300 at $500; bonus cap $400; total cap $1,000; base $100 | 12 customers; $600 revenue | Customer ladder pays **$200** (highest tier, not $300); revenue **$300**; raw bonus $500 → cap line **−$100** → bonus **$400**; total **$500.00** |
| **K: Creator-reported never counts** | Same as G | Creator reports 20 customers; verified shows 0 | Total **$150.00** (the engine only receives verified counts; the statement page adds a note "Creator-reported customers are not counted") |

### 10.7.4 Measurement window rules

1. **Start.** A deliverable's window starts at the UTC time its first post URL is logged. It ends at start + `measurement_days`. The start is inclusive and the end is exclusive.
2. **Time zones.** Everything is stored in UTC. Screens show the viewer's local time with the UTC time beside it.
3. **Late events.** An event whose `occurred_at` falls inside the window and that arrives up to `LATE_EVENT_GRACE_HOURS` (C-52) after the window ends still counts. Settlement runs only after that grace.
4. **Out-of-window events** are excluded and appear in the event log with the reason `out_of_window`.
5. **No extension of the measurement window.** Posting deadlines may be extended (F-45); the measurement window is fixed in the terms both parties confirmed.
6. **Terms integrity.** A statement is issued only if the hash of the stored terms snapshot equals the deal's `terms_hash` (INV-13). A mismatch blocks settlement and alerts the operator.
7. **Duplicates** count once: by `event_id` per site, by `(link, click_token, event_type)`, and by `(site, user_ref, event_type)` when a `user_ref` is sent.
8. **Invalid evidence** is excluded or labelled; it is never silently accepted.

## 10.8 Tracking and pixel specification

### 10.8.1 Click path

`GET /try/{code}`:

1. Look up `tracking_links` by code (case-insensitive). If revoked/unknown → friendly page, no click recorded.
2. Classify user agent: known crawlers, link-preview fetchers and prefetch headers → `bot`/`preview` (no unique click).
3. Compute `ip_hash = sha256(ip + daily_salt)`. Salt rotates every 24 hours and is not stored with the hash.
4. `is_unique` = no click for this `(link, ip_hash)` in the last 30 minutes.
5. Respond first (wrapper page or `302`), then insert the click with `after()`.
6. On the outbound hop (wrapper button or direct mode) mint an opaque `click_token` (128-bit random, base64url) and store it on the click row. Destination URL = `destination_url` + `bp_ref={click_token}&utm_source=brasspin&utm_medium=creator&utm_campaign={offer_slug}&utm_content={link_slug}`.

### 10.8.2 `p.js` behaviour (target < 3 KB gzipped)

1. On load: read `bp_ref` from the URL. If present: store in a first-party cookie (`SameSite=Lax; Secure; Max-Age=attribution window`) **and** in `localStorage` with a timestamp.
2. Expose `window.bd = { track(type, opts), consent(boolean) }`.
3. `bd.track('signup' | 'trial' | 'purchase', { eventId?, userRef? })` reads the stored `bp_ref`, generates a UUID `event_id` if absent, and sends the event with `navigator.sendBeacon` (fallback `fetch keepalive`).
4. Optional attribute `data-auto-path="/welcome"`: auto-fires `signup` when the path matches.
5. Optional `data-require-consent="true"`: stores and sends nothing until `bd.consent(true)`.
6. Verify mode: if `?bp_verify={token}` is present, send a `verify` event. The dashboard watches for it.
7. No fingerprinting, no third-party requests, no PII. Optional `userRef` is an opaque id the founder chooses.

Install snippet shown in S-13:

```html
<script async src="https://[APP_ORIGIN]/p.js" data-site="bp_site_XXXX"></script>
<!-- On your signup-confirmation page: -->
<script>window.bd && bd.track('signup', { userRef: 'USER_ID' })</script>
```

### 10.8.3 Honest limits (also shown on receipts)

Script-set cookies can be shortened or blocked by browsers and privacy tools, so a pixel can miss conversions; server events are more accurate. We attribute **within a stated window**; we do not claim causation. Founders can under-report: mitigations are the event log (counts and timestamps) visible to the creator, the pixel-before-publish rule, and the founder Pay Record.

### 10.8.4 Keys and event-contract hygiene

- Each pixel site and server-event key is scoped to registered domains (C-34) and an environment (`production` or `test`); test events never count.
- Keys can be rotated and revoked at any time; the old key keeps working for 24 hours after rotation unless the founder revokes it. Rotations and revocations write audit rows.
- Event payloads carry no customer personal data by default. `user_ref` is an opaque id the founder chooses; `email_sha256` is optional and used only for IR-07.
- The conversion event contract is signed with HMAC-SHA256 over the canonical body, with the timestamp window of C-29, replay protection by `event_id`, and idempotency per site.
- **Attribution constraint.** Brasspin cannot set a cookie on an unrelated startup domain by redirecting a visitor. The startup's own page or backend must capture `bp_ref` (the pixel does this for founders who install it) and send it back with the event. We never claim perfect cross-domain attribution.

## 10.9 Integrity engine (error and fraud detection)

Deterministic rules in `/lib/domain/integrity`. Each rule has a unit test with one positive and one negative example. Rules run (a) inline on ingest, (b) on the tick before settlement. Effects: **reject** (not stored), **exclude** (stored, not counted), **flag** (counted, operator alerted), **hold** (excluded until cleared).

| ID | Rule | Effect |
|---|---|---|
| IR-01 | Click from known bot, link-preview fetcher or prefetch | Exclude click from unique count |
| IR-02 | ≥ 50 clicks from one `ip_hash` within 10 min (C-21) | Exclude burst; flag low |
| IR-03 | Conversion with unknown or missing `bp_ref` | Store, exclude `unknown_ref` |
| IR-04 | Conversion timestamp earlier than the link's first click | Exclude `time_travel`; flag medium |
| IR-05 | Event marked `test`, from localhost, or domain not registered for test | Exclude `test` |
| IR-06 | Duplicate `event_id` or same `(site, user_ref, type)` | Return duplicate; count once |
| IR-07 | `email_sha256` equals founder's or creator's email hash, or the email domain equals the founder's registered domain | Exclude `self_referral` |
| IR-08 | Browser `Origin` not in registered domains, or bad HMAC/timestamp | Reject 403/401 |
| IR-09 | New view snapshot lower than the previous by > 5% | Keep latest verified, flag low |
| IR-10 | ≥ 30 unique clicks and conversions ÷ unique clicks > 0.40 (C-22) | Hold conversions; flag high |
| IR-11 | Post URL's channel differs from the creator's verified handle | `owner_verified = false`; views stay creator-reported |
| IR-12 | Post not public at snapshot time | Flag medium; use last verified value |
| IR-13 | ≥ 20 unique clicks but no pixel ping within 3 days; or pixel silent after prior pings | Warn founder; note on statement |
| IR-14 | Founder-marked payment amount ≠ statement total | Show warning to creator |
| IR-15 | Disposable email domain at signup | Flag low |
| IR-16 | Events per site > 120/min (C-30) | 429 |
| IR-17 | Purchase's hashed customer equals the founder's, the creator's, or a previous purchase on a different deal of the same founder within the window (self-redemption) | Exclude `self_redemption`; flag medium |
| IR-18 | Promo code reused on another active deal of the same founder | Reject at accept (409) |
| IR-19 | Refund, chargeback or dispute on a purchase | Reduce `refunded_cents`; chargebacks exclude the purchase; a verified tier reached only through it returns to `qualifying` until the hold ends |
| IR-20 | Link-page counts impossible: outbound clicks or code copies > unique views (C-51), or ≥ 20 code copies with 0 plays and 0 unique views | Exclude the excess; flag medium |
| IR-21 | Commercial ladder input whose source is `creator_reported` | Engine ignores it; statement shows "not counted" (never a flag, always a rule) |
| IR-22 | Stripe connection invalid/revoked, or no successful sync for C-50 hours during a window | Founder and creator notified; statement shows the date coverage stopped; commercial ladders use data up to that date |

**Invariant checks (nightly job)** raise an operator alert on violation:

| ID | Invariant |
|---|---|
| INV-01 | `offers.slots_filled` equals count of non-cancelled deals for the offer |
| INV-02 | Every `settlements.total_cents` equals the sum of its `lines` |
| INV-03 | `settlements.total_cents ≤ terms_snapshot.totalCapCents` |
| INV-04 | Every `completed` deal has exactly one receipt |
| INV-05 | No deal sits in a state past its deadline by more than 1 hour (stuck-state detector) |
| INV-06 | Every live paid offer has exactly one `paid` payment (unless founding or extension) |
| INV-07 | `webhook_events` unprocessed for more than 15 minutes |
| INV-08 | `notifications_outbox` queued older than 1 hour |
| INV-09 | Statement inputs hash recomputes to the stored value |
| INV-10 | No `audit_log` gaps for state transitions (each transition has a row) |
| INV-11 | For every deal: `sum(bonus_unlocks verified/payable/paid amounts)` is consistent with the latest `escalatorProgress` for the same inputs |
| INV-12 | No `purchases` row has a source other than `stripe` or `server`; none is counted toward a ladder while `status` is `qualifying` and the statement is not yet issued |
| INV-13 | A statement is issued only if the hash of `terms_snapshot` equals `terms_hash` (mismatch blocks settlement and alerts the operator) |

## 10.10 Auth, roles and tenant isolation

**Roles:** `visitor` (public pages), `user` (signed in; may be founder and/or creator), `operator` (ops console; separate credential).

| Resource | Founder (owner) | Creator (party) | Other user | Visitor |
|---|---|---|---|---|
| Offer (live) | read/write own | read | read | read |
| Offer (draft) | read/write own | none | none | none |
| Applications for my offer | read | own only | none | none |
| Deal, deliverables, statement | read/write | read/write own | none | none |
| Click/conversion events | counts, per link | counts for own links | none | none |
| Receipt (private) | read | read | none | none |
| Receipt (public) | read | read/toggle | read | read |
| Pixel secrets | own | none | none | none |

**Enforcement:** (1) every route calls a central `can(user, action, resource)` policy function; (2) Postgres **row-level security** on tenant-owned tables as defence in depth, using `SET LOCAL app.user_id = '<uuid>'` per request transaction; (3) tests assert that user A cannot read or write user B's rows for every route.

**Sessions:** Auth.js with database sessions; cookies `__Host-` prefixed where possible; magic link tokens single-use and hashed at rest; sign-out invalidates the session row.

**Operator console:** separate route group `/ops`, requires operator credential + IP allowlist (founder's) and writes every action to `audit_log` with `actor_kind = 'operator'`.

## 10.11 Scheduler and jobs

`POST /api/cron/tick` (every 5 minutes, bearer secret, 55-second budget). The tick runs the steps below in order. Each step selects due rows by timestamp, locks them with `FOR UPDATE SKIP LOCKED`, applies the transition, and is safe to re-run.

| Step | Selects | Action |
|---|---|---|
| T1 | `applications.status = submitted` older than 7 days | → `auto_closed`; founder `no_response_7d` event |
| T2 | Deliverables due within 48 h / due today (not reminded) | E-09 |
| T3 | Deliverables past due (not flagged) | Flag overdue; E-10 |
| T4 | Deliverables past due + 3 days and founder cancelled; or past due + 7 days | → `lapsed`; creator `missed_deadline`; maybe deal `lapsed` / slot reopen |
| T5 | `posted` older than 3 days with no founder action | → `approved` |
| T6 | `fix_requested` older than 3 days | → `rejected` |
| T7 | Posts needing snapshots at their window end | YouTube API snapshot; retries hourly up to 24 h; evidence requests E-13 |
| T8 | Deals with `settle_after <= now` | → review or statement (see §10.7.2) |
| T9 | `awaiting_founder_review` past deadline | Decide `accept = false`; issue statement |
| T10 | `statement_issued` older than 7 / 14 days unpaid | Reminders E-17; `payment_overdue` event at 14 d |
| T11 | `paid_marked` older than 7 days | → `completed_unacknowledged`; audit |
| T12 | Day-7 and day-14 marks since first post | E-11, E-12 |
| T13 | Offers at listing end | Expire or extend (§10.5.1); E-20 3 days before; E-21 |
| T14 | `pending_payment` offers older than 15 min | Reconcile with Polar; > 7 days → `draft` |
| T15 | `notifications_outbox` queued and due | Send via Resend (max 3 attempts, exponential backoff) |
| T16 | Daily at 03:00 UTC | Invariant checks INV-01..12 |
| T17 | Every C-38 minutes | For each active Stripe connection: list paid invoices and charges with the creator codes, upsert `purchases`, apply refunds/disputes, compute `hold_until`, set `last_sync_at`; on auth failure set `invalid` and raise IR-22 |
| T18 | After T17 and after view snapshots | Recompute `bonus_unlocks` via `escalatorProgress`; for newly reached tiers insert the unlock and enqueue one batched E-23 per deal per day (C-45) |
| T19 | Hourly | Wrapper health: destination reachability checks (warn only); IR-20 evaluation |
| T20 | Daily 03:30 UTC | Expire claim tokens (C-44) and delete unclaimed seeded drafts; refresh `median_reply_hours`; refresh levels (C-49) |

## 10.12 Third-party integrations

| Service | Use | Boundary | Failure handling |
|---|---|---|---|
| **Polar** | Hosted checkout for $39 listings; `order.paid` and refund webhooks | Our app never sees card data. Webhook signature verified; event stored in `webhook_events` | Reconciliation in T14; operator alert if > 15 min lag. Polar supports Nigeria payouts via Stripe Connect Express [S8]; **fee schedule changed in 2026 (§3.8) so verify at checkout** [S7]. Fallback processors if Polar rejects the account: Paddle (Nigeria is not on its unsupported list [S18]) or another MoR. |
| **Resend** | Email | Sending domain with SPF, DKIM, DMARC | Outbox with retries; bounces/complaints suppress |
| **YouTube Data API** | Channel code check; public view counts | API key server-side; 10,000 units/day default quota, `videos.list` costs 1 unit [S9] | Hourly retries 24 h; fall back to creator-reported |
| **X API** (flagged) | Handle code check; post reads | Pay-per-use pricing [S12]; $0.005 per post read, $0.010 per user read | Off by default; enable per cost review |
| **TikTok Display API** (built in V1 behind a flag; on when approved) | Creator OAuth; video view counts | Requires app approval and creator consent; scopes `user.info.basic`, `video.list` [S10] | Submit review on Day 10 with the staging app; V1 uses self-reported + evidence |
| **Instagram API** (built in V1 behind a flag; on when approved) | Creator OAuth; insights | Professional (business/creator) accounts only; Advanced Access needs App Review for accounts we don't own [S11] | Same as TikTok |
| **Stripe (founder's own account, read-only)** | Restricted read-only key; list paid invoices/charges with creator promotion codes; refunds and disputes | Key envelope-encrypted; never write scopes; revocable; calls only from the sync job; rate limits respected | Day-1 spike (O-11); on failure, signed server events with `value_cents`; connection lapse raises IR-22 |
| **Cloudflare R2** | Evidence screenshots | Private bucket, presigned PUT (5 min) and GET (10 min), size/type enforced | Upload failure shows retry; no evidence is never fatal |
| **PostHog / Sentry** | Product events / errors | No PII in events | Fail silently; never block user flow |

**What we do not do:** no scraping of any platform page, no use of undocumented endpoints, no storing of creator OAuth tokens in V1 (nothing needs them).

## 10.13 AI policy and agent workflow

**AI in the product (V1): none.** Settlement, verification labels, integrity rules and state transitions are deterministic and auditable. No LLM touches money, identity or trust data.

**AI in the build.** Coding agents work from this document. The workflow is:

1. **Spec trace first.** Before coding a feature, the agent writes (in the PR description) the `F-`/`US-` IDs, the exact acceptance bullets, any config constants used, and every assumption it took from a default.
2. **Plan → test → implement → self-review.** Tests for pure logic are written first. The agent re-reads the acceptance criteria and states which test proves each one.
3. **Reasoning checklist** (agents answer these in the PR; this replaces hidden chain-of-thought with reviewable reasoning):
   - Which state machine transitions does this touch? Are guards and audit rows present?
   - Does it handle each edge case listed for the story?
   - Does any number come from config rather than a literal?
   - What happens if this runs twice? (idempotency)
   - What happens if the dependency (DB, email, API) is down?
   - Who is allowed to do this, and where is `can()` called?
4. **Rule-based logic first.** Where a rule can be written as a deterministic function, it is. We do not ask an LLM to decide anything the spec decides.
5. **Review by a second agent or human** against the "spec conformance" checklist in Appendix F before merge.

## 10.14 Observability and monitoring

| Area | What | Where |
|---|---|---|
| Errors | Unhandled exceptions with `request_id` | Sentry; alert on new issue |
| Logs | Structured JSON, no PII (user ids only) | Platform logs |
| Product events | `offer_published`, `application_submitted`, `deal_accepted`, `post_logged`, `pixel_verified`, `statement_issued`, `payment_marked`, `receipt_created`, `rebooked`, `listing_paid` | PostHog |
| Safety events | integrity flags by rule; disputes; voids | DB + weekly email |
| Uptime | `/api/health`, `/try/healthcheck` | UptimeRobot alert to the founder's phone |
| Job health | Last successful tick time; alert if > 15 min stale | Health endpoint + monitor |
| Money health | Payment webhook lag, reconciliation mismatches | INV-06/07 |
| Weekly operator email | North star, funnel, disputes, flags, stuck states | Resend, Monday 08:00 UTC |

**Alert severities:** P1 (page: payments broken, tick stale, data loss), P2 (same day: high integrity flag, dispute spike), P3 (weekly review).

### 10.14.1 Error classes and alert contents

Detect and alert on: invalid webhook signatures; duplicate events; unsafe or unreachable redirect destinations; tracking outage or a silent pixel; missing or unknown attribution tokens; settlement invariant failures; terms-hash mismatch; cross-tenant access attempts; notification failures; tick backlog; storage failures; receipt permission mismatches; Stripe sync failures (IR-22); and payment disputes.

Every alert states: severity, component, correlation id, affected record, timestamp, the **safe next action**, and whether a retry is safe. Email failure never rolls back business state.

## 10.15 Testing strategy

| Layer | Tool | What must be covered |
|---|---|---|
| Unit (pure) | Vitest | Settlement rules, validators, state transitions, integrity rules, config |
| Property | fast-check | Settlement: total ≤ cap, total ≥ base, sum of lines = total, deterministic (reference tests already written: 14 tests incl. seeded property tests; see the note below) |
| Integration | Vitest + real Postgres (CI service container), MSW for Polar/Resend/YouTube | Every route happy path + auth + validation; webhooks idempotency; tick steps T1–T20 |
| End-to-end | Playwright | The full loop: publish → apply → accept → post → clicks → conversion → statement → mark paid → acknowledge → receipt; run on mobile and desktop viewports |
| Accessibility | `@axe-core/playwright` | No serious/critical violations on S-01, S-03, S-04, S-05, S-12, S-15, S-16 |
| Contrast | Script | Every token pair in §9.2 meets 4.5:1 for text |
| Security | Tests + checklist | Cross-tenant access for every route; HMAC replay; XSS in user text; upload type abuse; rate limits |
| Performance | Lighthouse CI + k6 smoke | Budgets in §11.1 |
| Chaos-lite | Manual | Kill email provider; duplicate webhook; clock skew; DB failover test in staging |

**v1.1 reference tests (already written and green):** `settlement.test.ts` has 14 tests using Node's built-in `node:test` (run with `node --test settlement.test.ts`); they cover examples A–K, ladder validation, `escalatorProgress`, caps order and a 1,000-case seeded monotonic property test (more views, customers or revenue never lowers a payout). Application code and integration tests use Vitest; the pure engine tests may be kept in `node:test` or ported to Vitest without changing assertions.

**New v1.1 test obligations:** wrapper bot filtering and unique window; telemetry kinds and IR-02/IR-10 click counting; outbound URL builder (UTM, `bp_ref`, coupon); hook-line sanitising; Stripe adapter with recorded fixtures (invoice, charge without invoice, partial refund, chargeback, repeat payment); hold logic; IR-17..IR-22 positive and negative cases; tick T17/T18 idempotency; claim-token single use; feedback visibility threshold; Creator Kit determinism (same inputs, same blocks); leak-finder volume floors; simulator parity with the statement for the same inputs.

**Definition of Done (feature level):** acceptance criteria encoded as tests and green; edge cases for the story covered; audit rows present for state changes; config constants used; empty/loading/error/success states built; accessibility check passes; analytics events fire; copy comes from the spec; docs/ADR updated if any default was changed.

## 10.16 Deployment, hardening and maintenance

- **Environments:** `local`, `preview` (per PR), `staging` (seeded), `production`. Separate databases and secrets.
- **Secrets:** environment variables in the host's secret store; never in the repo. Rotation runbook for Polar, Resend, YouTube, cron, pixel-encryption keys.
- **Pipeline:** PR → lint, type-check, unit, property, integration → preview deploy → Playwright on preview → merge → migrate → deploy → smoke test (`/api/health`).
- **Hardening:** HTTPS only, HSTS; CSP (default-src 'self'; script allowlist; no inline except nonce); `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`; cookies `HttpOnly; Secure; SameSite=Lax`; rate limits; dependency audit in CI.
- **Backups:** managed Postgres point-in-time recovery enabled (verify the plan's retention); weekly logical dump to private storage; **restore drill once before launch**.
- **Runbooks (in `/docs/runbooks`):** tick stalled, webhook lag, email outage, void a receipt, handle a DSR, rotate secrets, roll back a deploy.
- **Support:** one inbox; auto-reply with links to the FAQ; operator handles only disputes-of-record, integrity flags, legal/abuse reports. Target: under 30 minutes a week at launch scale (assumption).

## 10.17 Architectural trade-offs (why we chose this)

| Decision | Alternative | Why we chose it | What we give up |
|---|---|---|---|
| Modular monolith | Microservices | One person, 14 days | Independent scaling (not needed) |
| 5-minute tick | Per-event queue/cron jobs | Simple, testable, idempotent | Up to 5 minutes of delay on transitions (acceptable) |
| Postgres only | Redis/queue | Fewer moving parts | Higher DB load later; fine at V1 scale |
| Pixel + server events | Stripe-only attribution | Works for trials and any billing system; we cannot be a Stripe Connect platform from Nigeria [S17] | Founders must install a snippet or send events |
| Creator-reported views accepted by founder | Scrape platforms | No ToS risk; honest labels | Less automation for TikTok/Instagram in V1 |
| Statement versions, not edits | Mutable statements | Audit trail | Slightly more complex UI |
| Counts before scores | Early reputation scores | Avoids misleading small samples | Less "gamified" |
| No in-app chat | Chat | No moderation load | Slightly more email |
| Polar (MoR) | Own Stripe | Individual seller can accept global payments | Higher fees; reliance on Polar's policies |

## 10.18 Riskiest implementation areas

| Area | Why risky | Mitigation |
|---|---|---|
| Settlement correctness | Wrong money = lost trust | Pure function, golden tests, property tests, inputs hash, v2 revision path |
| Webhook and idempotency | Double activation, missed payments | Unique constraints, reconciliation job, INV-06/07 |
| Pixel accuracy and abuse | Founders under-report, creators inflate | Event log visibility, rules IR-03–IR-10, pixel-before-publish, labels |
| State machine drift | Stuck deals | Single transition module, stuck-state invariant, audit |
| Time handling | Wrong deadlines | UTC only; tests with fixed clocks; DST test |
| Cross-tenant data leaks | Catastrophic | `can()` + RLS + automated cross-tenant tests |
| 14-day scope | Overrun | Cut order §15.3 |
| Email deliverability | Magic links not arriving | SPF/DKIM/DMARC before launch; test with major inbox providers; resend flow |

---

# 11. Non-functional requirements

## 11.1 Performance (targets; measure in staging with production data volumes)

| Area | Target |
|---|---|
| Public pages (`/offers`, offer page) | LCP ≤ 2.0 s on a mid-range phone on 4G; TTFB p95 ≤ 400 ms. FES-001 §20.1 adds JS, INP and CLS budgets per surface; where the two differ, the stricter figure applies. |
| App pages after sign-in | Interaction response ≤ 200 ms for local actions; server actions p95 ≤ 500 ms |
| API | p95 ≤ 300 ms (excluding third-party calls) |
| `/try/{code}` redirect | p95 ≤ 150 ms; never blocked by click logging |
| `POST /api/track/event` | p95 ≤ 200 ms; 99.9% availability target |
| `p.js` | < 3 KB gzipped; no layout shift; async |
| Tick | Completes in < 55 s; backlog never exceeds 2 ticks |

## 11.2 Availability and reliability

- Target 99.5% monthly for the web app and 99.9% for `/try/*` and `/api/track/event` (best-effort on managed infrastructure).
- If the ingest endpoint is down, clicks and events are lost: therefore it has its own uptime check and the pixel retries once.
- Every outbound email and webhook handler is idempotent.

## 11.3 Security

- OWASP ASVS Level 1 as the baseline; Level 2 for authentication, session and payments-adjacent code.
- Input validation with Zod at every boundary; output encoding; no raw HTML from users (plain text with auto-linking only).
- Rate limits: sign-in link 5/hour/email and 20/hour/IP; application 20/day/user; public pages 120/min/IP; ingest per C-30.
- File uploads: type sniffing (not just extension), size cap, EXIF stripped, private storage, never served from our origin.
- Secrets encrypted at rest (pixel secrets AES-256-GCM); keys in the host secret store.
- Dependency scanning in CI; lockfile committed; no postinstall scripts from unknown packages.
- Logging excludes tokens, emails in URLs and request bodies.
- Operator actions are audited; operator credential has MFA.

## 11.4 Privacy and data protection

- **Data we collect:** email, name/handle, social handles (user-supplied), application text, deal data, click hashes, conversion events (opaque ids), evidence images.
- **No raw IPs stored**; only a daily-salted hash. No fingerprinting. No third-party ad trackers.
- **Founders using the pixel are responsible for their own consent and notice obligations** on their sites; we provide a consent mode and copy for their privacy policy.
- **Rights:** access, correction, export, deletion via Settings; manual runbook within 30 days for anything not self-serve. Records tied to settlements are retained as in §10.4.3.
- **Public data:** public receipts are opt-in by the creator; the founder controls whether spend is shown.
- **Minors:** terms require 18+. We do not knowingly collect data from minors.

## 11.5 Legal and regulatory guardrails (confirm with a qualified lawyer before launch)

- **Advertising disclosure.** The FTC requires clear and conspicuous disclosure of a material connection, which includes being paid, and says it is the influencer's responsibility to make the disclosure [S6]. The 2023 revision of the Guides applies to creators of all sizes [S6b]. Brasspin therefore requires a disclosure attestation on every post and makes the disclosure requirement non-removable on offers. EU/UK rules also require disclosure of paid content; we apply the same standard globally.
- **No astroturfing.** Terms prohibit posing as an organic customer, fake reviews and coordinated fake comments.
- **Data protection.** We serve EU and US users from a Nigerian-resident individual operator: GDPR can apply to our processing of EU residents' data, and Nigeria's data protection law applies to us. We need a privacy policy, a lawful basis for each processing purpose, a process for rights requests, and a sub-processor list. (This is a flag for counsel, not legal advice.)
- **Payments.** We never touch creator payouts and never hold funds. The only money we receive is the $39 listing fee via Polar as Merchant of Record. Taxes on our income are the operator's responsibility.
- **Platform terms.** We use official APIs only. We do not scrape, automate platform accounts, or encourage bots, engagement pods or fake accounts.
- **Terms of Service must state:** Brasspin is not a party to deals, does not guarantee payment, does not mediate disputes, and records are informational, not legal proof.
- **Prohibited content and offers:** illegal products, adult content, hate, scams, financial promises, health claims.

## 11.6 Accessibility

WCAG 2.2 AA across all screens; full keyboard operation; visible focus; semantic headings; labels on all inputs; error summaries linked to fields; reduced-motion support; screen-reader tested on S-05 and S-15.

## 11.7 SEO

Server-rendered public pages; `title`, meta description and Open Graph per offer; structured data for offers (`JobPosting`-style is not appropriate; use `Offer`/`CreativeWork` schema judiciously, validated in Rich Results test); canonical URLs; sitemap with live offers; `noindex` for wrapper pages, expired offers, private receipts, and any page behind sign-in.

## 11.8 Scalability considerations

V1 target scale: 100 founders, 500 creators, 500 live offers, 10,000 clicks and 2,000 conversion events per day. Postgres with proper indexes handles this comfortably. The first scaling levers, in order: index review and connection pooling, moving `click_events` to monthly partitions, read replica for public pages, edge caching of offer pages. None is needed at launch.

---

---

## 11.9 v1.2 additions

- **Accessibility:** target WCAG 2.2 AA on every core journey (S-01, S-03, S-04, S-05, S-12, S-15, S-16, S-22 and the founder path).
- **Recovery objectives:** RPO 24 hours or better and RTO 8 hours or better, subject to the chosen database plan; point-in-time recovery where the plan supports it; a restore drill before paid launch (§15.1, D13).
- **Scalability order (when measured need appears):** correct queries and indexes → pagination → background jobs → retention and aggregation of raw events → database sizing and connection pooling → read replica → partition `click_events`.
- **Wrapper processing:** server processing before the destination responds p95 ≤ 300 ms for wrapper pages; direct redirects keep the tighter budget of §11.1.
- **Historical evidence** is retained through any tracking outage; analytics or email failure never rolls back business state.

---

# 12. Constraints and non-goals

## 12.1 Hard constraints

| # | Constraint | Consequence |
|---|---|---|
| K1 | One builder plus AI coding agents; 14 calendar days (1–14 Dec 2026) | Anything not in §7 as P0/P1 does not get built |
| K2 | Selling entity is an individual, not a registered company | Polar as Merchant of Record; no own Stripe account; no platform that requires a business entity |
| K3 | Brasspin never holds, moves or escrows creator money | No payouts, no wallet, no KYC of creators, no refunds of deal money |
| K4 | No routine manual work (target under 30 min/week of operator time) | No manual vetting, no manual matching, no hand-run payouts, no moderation queue beyond reports |
| K5 | USD only, integer cents | No multi-currency in V1 |
| K6 | Official APIs only | No scraping, no undocumented endpoints |
| K7 | No LLM in the money, identity or trust path | Deterministic logic only |
| K8 | Launch audience: indie hackers and founders in the EU and US | Copy, timezone display and pricing target them; other regions can sign up but are not marketed to |
| K9 | The ledger (settlement, handshake, receipts) is protected scope | If time runs out, cut other things first (§15.3) |
| K10 | Light theme only in V1 | Dark tokens exist from V1 (FES-001 §6.4); dark mode ships in Wave 2 if D-37 is confirmed, otherwise V2 |

## 12.2 Non-goals (explicitly not building in V1)

Escrow or payment processing between founder and creator · commission on deals · in-app chat or DMs · creator self-listing or storefronts · creator search or discovery by founders · contract e-signature · automated mediation or arbitration · reputation scores or rankings · mobile apps · multi-currency · team seats · API for third parties · agency accounts · AI matching or AI-written briefs · automated TikTok, Instagram or X verification (V1.1) · Stripe revenue cross-check (V1.1) · affiliate payouts · whitelabel.

**Rule:** if an agent thinks a non-goal "would be easy to add", it is still a non-goal. Log it in `/docs/OPEN_QUESTIONS.md` instead (AOR-3).

---

# 13. Assumptions, risks and mitigations

## 13.1 Assumptions

| ID | Assumption | If wrong |
|---|---|---|
| A1 | Indie founders will pay $39 to reach creators with a structured offer | H1 fails; revisit price or free-first model |
| A2 | Micro-creators will apply to structured offers without a platform-held escrow, if terms are explicit and the record is portable | H2 fails; add escrow in V2 |
| A3 | Founders will install a script or send server events when a conversion bonus is offered | Offers fall back to views and flat pay |
| A4 | Polar approves an individual seller for listing fees | Fallback processor (§10.12); delay up to a few days |
| A5 | YouTube public API quota (10,000 units/day) is enough for V1 volume | Request a quota increase; fall back to creator-reported |
| A6 | Founders pay creators when the statement is clear and the payment is logged in a visible record | Pay Record and overdue logic are the only levers; no enforcement |
| A7 | 14 days is enough for P0/P1 with agents | Cut order §15.3 |
| A8 | Operator time stays under 30 minutes a week at launch scale | Tighten automation; reduce launch volume |

## 13.2 Risk register

Likelihood and impact: L / M / H.

| ID | Risk | L | I | Mitigation | Early signal |
|---|---|---|---|---|---|
| R1 | Two-sided cold start: not enough creators | H | H | Founders bring their own creators via direct invite links and rebook; public board seeded with the founding cohort's offers; alerts list built before launch | < 10 applications in first 14 days |
| R2 | Founders don't pay creators | M | H | Statement + handshake + visible Pay Record; reminders; reliability events; clear "we do not mediate" copy so the promise is honest | > 20% of statements unpaid at day 14 |
| R3 | Verification gap on TikTok and Instagram undermines the "verified" claim | H | M | Labels say verified vs creator-reported everywhere; founder decides whether reported numbers count; V1.1 app review | Founders excluding most reported numbers |
| R4 | Pixel under-reporting by founders or blockers | M | M | Event log visible to creators; honest-limits copy; server events recommended; pixel-before-publish | Creator disputes about conversions |
| R5 | Creator inflation or fake accounts | M | M | IR-09–IR-12; owner check on YouTube; founder acceptance gate | Integrity flags per deal |
| R6 | Settlement bug causes a wrong statement | L | H | Pure function, golden and property tests, revision path, inputs hash | Any dispute citing amount |
| R7 | Polar rejects the account or flags listing fees | M | H | Apply on Day 1; fallbacks Paddle or another MoR; keep checkout isolated behind one service | Application status after 48 h |
| R8 | Platform API access (TikTok, Meta) denied or slow | H | L | Not required for V1 launch; submit Day 10 | App review status |
| R9 | Legal exposure: disclosure, GDPR, deal disputes | M | M | Locked disclosure; terms stating we are not a party; privacy policy; counsel review before launch | Complaint received |
| R10 | Scope creep from agents | H | M | AOR rules, spec-trace PRs, cut order, non-goal list | PRs touching non-listed files |
| R11 | Email deliverability | M | M | SPF/DKIM/DMARC; resend flow; plain-text parts | Magic-link failure reports |
| R12 | Single-builder bottleneck and burnout | M | H | Fixed scope; V1.1 queue; runbooks so ops are tiny | Day-7 checkpoint slips by > 1 day |
| R13 | Gaming: fake offers to harvest creators, spam | M | M | Founder must verify email, pixel for conversion offers, report button, operator can pause an offer | Reports per week |
| R14 | Quota or rate limits on third-party APIs | L | L | Snapshot retries; fall back to creator-reported | 429s in logs |
| R15 | Tax and bookkeeping for a Nigerian individual receiving Polar payouts | M | M | Consult a local accountant before first payout; keep all Polar statements | Payout delays |
| R16 | Trademark or domain conflict on the name "Brasspin" | M | M | Search before buying the domain; keep name behind `APP_ORIGIN` and a config constant | Search results on Day 1 |
| R17 | The v1.1 scope exceeds the 14-day capacity | H | H | Two waves, cut line (§15.3), Checkpoints 1–2, accelerators behind flags, daily scope review at 18:00 | Checkpoint 1 slips by > 1 day: freeze Wave 1 |
| R18 | Stripe attribution is not feasible as specified (restricted-key scopes, invoice-less checkouts, promo-code filtering) | M | M | Day-1 spike; fallback to signed server events; the creator experience does not change | Spike fails or gaps > 20% of test payments |
| R19 | Promo-code leakage inflates creator bonuses (public coupon sites) | M | M | Redemption counted honestly and stated; IR-17; founder may exclude a purchase with a logged reason; caps | > 20% of redemptions are flagged |
| R20 | Refunds and chargebacks after the statement erode founder trust | M | M | Refund hold (C-37); window defaults to 30 days for commercial ladders; terms say no clawback | Refund rate > 15% of bonus-bearing purchases |
| R21 | The link page adds friction and lowers click-through versus a direct redirect | M | M | Measure both (§7.4.6); direct mode available; decision at Gate B | Wrapper outbound-click rate per view < 25% |
| R22 | Escalators confuse creators or look like wage theft | M | H | Guaranteed base always shown first; plain-language summary; earnings simulator; no forecasts | Offer pages with ladders get fewer applications than flat offers by > 40% |
| R23 | Platform app reviews (TikTok, Meta, X) are delayed or denied | H | L | Adapters ship dark; creator-reported plus evidence remains the path; labels are honest | No approval by D45 |
| R24 | Equity-discussion label is read as an offer of securities | L | H | Label only with disclaimer; legal review (O-12); flag off until reviewed | Counsel advises against |
| R25 | Seeded outreach is treated as spam | M | M | One email, clear reason, one-click opt-out, 15 targets, preview shows value | Spam complaint rate > 2% |
| R26 | Public calculator or format pages mislead (look like forecasts) | L | M | Assumptions printed; "Illustration, not a forecast"; copy audit before launch | Any user cites it as a promise |
| R27 | Telemetry privacy (hashes, EU consent) | L | M | Daily-salted hashes, no cookies on the link page, consent mode on the pixel, retention in §10.4.3 | Counsel advice changes |
| R28 | Polar does not approve Brasspin's exact model (its policy covers digital goods and excludes entirely human services) | M | H | **Launch blocker for paid checkout:** get written approval for the exact model; do not describe the model inaccurately or route around the policy; fall back to Paddle or another merchant of record; ship founding-cohort listings (free) while approval is pending [S22] | No written approval by D4 |
| R29 | Discovery-only revenue trap: free rebooking caps revenue at $39 per new listing | M | M | Intentional wedge; validate repeat pull at Gates B and C, then test a paid repeat workspace or tracking tier | Repeat rate high but paid listings < 10 at Gate C |
| R30 | Founders or creators read bonus ladders or attribution as a guarantee of results | M | M | Copy rules in §9.3.3; "Illustration, not a forecast"; limitations on every receipt | A user cites Brasspin numbers as a promise |
| R31 | Both sides ghost after terms confirmation | M | M | Confirmation window and slot reopening (F-47); reminders; extension requests (F-45); reliability events without automatic penalties | Confirmation rate < 70% |

---

# 14. Success metrics

## 14.1 North star

**Confirmed Settlements per Week** (deals reaching `completed`, meaning a founder marked paid and the creator acknowledged). It is the only count that proves both sides trusted the record and that money moved.

Why not revenue or signups: revenue is capped by the $39 listing fee and is a lagging indicator; signups can be inflated. A confirmed settlement cannot happen without both a founder and a creator doing real work.

## 14.2 Supporting metrics

| Metric | Definition | Target (first 60 days after soft launch) |
|---|---|---|
| Listings published | Offers reaching `live` | ≥ 30 (30 founding + paid) |
| Paid listings | `offer_payments.paid` | ≥ 10 |
| Applications per live offer | Median | ≥ 3 |
| Time to first offer published | F-42 `time_to_first_offer_published` | median ≤ 3 min |
| Time to first application | `time_to_first_application` | median ≤ 48 h from publish |
| Offer fill rate | slots_filled > 0 | ≥ 40% of live offers reach ≥ 1 accepted creator in 14 days |
| Qualified applications per offer | applications with verified or complete profiles | ≥ 3 in 7 days |
| On-time delivery rate | deliverables posted by due date | ≥ 75% |
| Repeat offer within 30 days | `repeat_offer_within_30d` | ≥ 25% of founders with a settlement |
| Link-page funnel | views → plays → copies → outbound clicks | tracked, no target before Gate A |
| Wrapper vs direct | outbound click rate per view vs clicks per post | decision at Gate B |
| Escalator adoption | offers with customers/revenue/conversion ladders | ≥ 30% of offers use at least one ladder beyond views |
| Verified commercial share | Stripe or server | ≥ 50% of ladder-bearing deals have a verified source |
| Feedback response rate | `deal_feedback` | ≥ 40% of completed deals |
| Claim conversion | claim tokens | ≥ 4 of 15 seeded founders claim and publish |
| Acceptance rate | Accepted ÷ submitted | 20–40% (a healthy range, not a goal) |
| Offer → first post | Offers with ≥ 1 post logged | ≥ 50% of offers with an accepted application |
| Statement issued rate | Deals with posts that reach `statement_issued` | ≥ 80% |
| Paid-marked within 14 days | Founder marks paid within C-13 | ≥ 75% |
| Acknowledged | Creator acknowledges | ≥ 80% of paid_marked |
| Dispute rate | Disputed ÷ paid_marked | < 8% |
| Rebook rate | Founders rebooking a creator | ≥ 20% of completed deals |
| Public receipts | Opt-in public receipts | ≥ 25% of completed |
| Operator time | Hours per week | < 0.5 |
| Revenue | Listing fees collected | $390–$1,170 in the first 60 days (10–30 paid listings); the $1–3k/month goal needs 26–77 paid listings per month |

## 14.3 Validation gates

| Gate | Date | Pass condition | If it fails |
|---|---|---|---|
| **A: Is there demand?** | 29 Dec 2026 | ≥ 15 founders signed up, ≥ 10 offers live, ≥ 25 creator applications | Reduce scope: tighten niche; spend a week on direct outreach before adding anything |
| **B: Does the loop close?** | 14 Jan 2027 | ≥ 3 deals with statements issued, ≥ 1 completed settlement, zero wrong-amount disputes | Fix the handshake and statement before any growth work |
| **C: Is it a business?** | ~14 Feb 2027 | ≥ 10 paid listings in the trailing 30 days and ≥ 3 completed settlements per week | Re-examine pricing, add V1.1 verification, or stop and redirect time to Noema |

**Launch-announcement gate:** at least 10 genuine Founding Partner offers are live before the public announcement. The pixel and server-event path must have been verified on a live external domain, and the checkout path must be approved (see O-18).

**Pilot targets (first 60 days; goals, not forecasts):** 15–30 startups; about 30 creators; 15–20 real offers; at least 10 mutually confirmed deals; at least 5 completed campaigns; at least 3 founders who rebook or relist; at least 3 creators who take part in more than one offer. Report founder-marked-paid but not creator-confirmed deals separately from confirmed ones.

Gates are decisions, not forecasts. They exist so the founder can stop cleanly.

## 14.4 Hypotheses mapped to metrics

H1 (founders pay) → paid listings · H2 (creators apply to structured offers) → applications per offer · H3 (the statement reduces payment friction) → paid-marked within 14 days · H4 (the record builds trust) → rebook rate and public receipts · H5 (low operator load) → operator hours · H6 (viral loop via receipts) → signups sourced from `/r/` pages.

---

# 15. Timeline and milestones

## 15.1 Plan

Build window: **1–14 December 2026**. Soft launch: **15 December**. Order of risk: the money ledger first, the accelerators in value order, polish last.

**Honest sizing.** The Core ledger already filled the 14 days. The accelerators in §7.2.2 add roughly 21 builder-days by the §7.1 sizing (5 L, 6 M, 13 S) before parallelism from AI coding agents. They will not all land by 14 December. The plan therefore uses **two waves** and a **cut line** so the launch date holds and the product still arrives at its full ambition within about a week.

| Tier | Contents | Target |
|---|---|---|
| **Core** (protected) | F-01–F-06, F-08–F-12, F-14–F-21, F-22, F-46, F-47 | Launch, 15 Dec |
| **Wave 1 accelerators** | F-13 Launch Wrapper (full telemetry), F-25 escalator builder, ladder, simulator and meter, F-26 Creator Kit, F-27 Proof Vault (basic), F-30 Campaign Results (funnel, compare, winner, notes), F-34 Claim and Publish (script), F-35, F-36 labels, F-37, F-38, F-41, F-42, F-43, F-44, F-45 | By 14 Dec if the cut line allows; otherwise as listed in §15.3 |
| **Wave 2 accelerators** | F-24 Stripe attribution and F-33 badge, F-40 adapters (contracts + fixtures; flags), F-28 `/formats`, F-29 economics check and public calculator, F-31 full proof signals, F-32 feedback chips, Leak Finder, F-39 Featured Boost (dark) | 15–21 Dec |
| **Fast-follow (V1.1)** | §7.3 | Jan 2027 |

Commercial ladders are available at launch through **signed server events** (Wave 1). Stripe verification (Wave 2) adds a no-code route for founders who bill with Stripe.

| Day | Date | Focus | Exit criteria |
|---|---|---|---|
| D1 | Tue 1 Dec | Repo, CI, schema (core + v1.1 tables), auth, config, tokens. **Stripe API spike (2 h): confirm invoice/charge objects and promotion-code filters for a restricted key.** Apply: Polar (send the written request for approval of the exact model, O-18), Resend domain, Sentry, PostHog; open TikTok, Meta and X developer accounts and start business verification. Domain and trademark check | Sign-in works on preview; migrations run; Polar application submitted; spike result written to `/docs/SPIKES.md` |
| D2 | Wed 2 Dec | Startup profile, offer builder steps 1–3, validators, plain-language summary, proof-vault fields | US-01 criteria 1–3 pass |
| D3 | Thu 3 Dec | Builder terms with **escalator builder and presets**, economics check (private), preview, publish, founding slots, state machine | US-01 and part of US-02 green |
| D4 | Fri 4 Dec | Polar checkout + webhook + reconciliation; public board; offer page with earnings ladder; **Terms, Privacy and public domain live (draft)** so app reviews can be filed | US-02, US-03 green |
| D5 | Sat 5 Dec | Apply flow with angle pick, capability, just-in-time profile; founder inbox, accept, terms snapshot, promo code on accept. **Submit TikTok, Meta and X app reviews** | US-04, US-05 green |
| D6 | Sun 6 Dec | Deliverables, draft link, post logging, YouTube owner check; **Creator Kit** | US-06 green; kit scenario passes |
| D7 | Mon 7 Dec | Tracked links, **Launch Wrapper** with telemetry, hook editor, direct mode, bot filter. **Checkpoint 1** | US-07 green; Checkpoint 1 pass |
| D8 | Tue 8 Dec | Pixel, ingest, HMAC server events (with `value_cents`), verify flow, IR-01–IR-08, IR-17, IR-18, IR-20 | US-08 pixel/server scenarios green |
| D9 | Wed 9 Dec | Snapshots, evidence, founder review, YouTube adapter live, other adapters as contracts with fixtures behind flags; progress meter and T18 | US-09 green |
| D10 | Thu 10 Dec | Settlement integration (v1.1 engine), statement UI with ladders, simulator, handshake, receipts | US-10, US-11 green |
| D11 | Fri 11 Dec | Public receipts, overdue handling, lifecycle emails incl. E-23, tier unlock, feedback emails. **Checkpoint 2:** full loop e2e (including a customer ladder via server events) passes | US-12, US-13, US-15 green; Checkpoint 2 pass |
| D12 | Sat 12 Dec | Campaign Results, winner and notes, rebook and duplicate, Claim and Publish script, `/ops` minimum | US-14 green |
| D13 | Sun 13 Dec | Stripe adapter (T17), purchases, hold, badge **if Checkpoint 2 passed on D11**; accessibility, performance, security, invariants, runbooks, backup drill | Gates in §10.15 and §11 pass |
| D14 | Mon 14 Dec | Seed outreach drafts, legal pages final, launch checklist, final e2e, tag | Release candidate tagged |
| Launch | Tue 15 Dec | Soft launch to the prepared list (§3.11) | First 10 founders invited |
| D15–D21 | 15–21 Dec | Wave 2 remainder, in the order of §15.3 reversed; daily north-star check | Items shipped behind flags, then on |

## 15.2 Checkpoints

- **Checkpoint 1 (end D7):** publish, apply, accept, deliverables, tracked link **and** a working link page with outbound click counting. If missing, stop all Wave 1 work not on this path.
- **Checkpoint 2 (end D11):** the entire loop works on staging with settlement (views and server-event customers) and receipts. If missing, stop all other work until it does; Wave 2 moves entirely after launch.

## 15.3 Cut line and order (what goes first if time runs short)

1. `/formats`, public calculator, economics check polish (Wave 2 already).
2. Feedback chips (F-32) and reply-time badge.
3. Leak Finder (keep the funnel and compare table).
4. Adapters other than YouTube (keep contracts and fixtures so no rework later).
5. Stripe attribution (F-24, F-33): commercial ladders still work through server events.
6. Claim and Publish automation: fall back to the operator inserting 15 drafts through a script and emailing by hand.
7. Proof Vault types and angle templates (keep the plain proof-link list).
8. Experiment mode, capability fields beyond formats.
9. Link-page extras: video play and code-copy events, then the demo video (keep the page, hook, code and button).
10. Evidence upload (fall back to a link field).
11. **Never cut:** terms snapshot, settlement engine (incl. ladders already specified), handshake, receipts, audit log, disclosure attestation, tenant isolation tests, the tracked link with outbound-click counting, and the verified/self-reported labels.

## 15.4 After launch

| When | What |
|---|---|
| Weeks 1–2 | Onboard founders by hand (the one allowed manual effort), daily north-star watch, Wave 2 completion, bug fixing |
| Gate A–B | As §14.3, plus the wrapper-versus-direct decision (§7.4.6) at Gate B |
| V1.1 (Jan–Feb 2027) | §7.3 |
| V2 candidates | Escrow, dark mode, make-good, team seats, creator ROI leaderboard. Only if gates pass and demand is evidenced |

---

# Appendix A. Glossary

| Term | Meaning |
|---|---|
| Offer | A structured, paid promotion brief posted by a startup |
| Deal | An accepted application with a frozen terms snapshot |
| Deliverable | One piece of content owed under a deal; may be cross-posted |
| Post | One live URL of a deliverable on one platform |
| Terms | The pay structure: base, bonuses, caps, tiers |
| Statement | The computed amount owed, versioned, with line items |
| Handshake | Marked paid → acknowledged or disputed |
| Pay Record | A founder's history of on-time and overdue payments, private until 3 settlements |
| Receipt | The public or private summary of a completed deal |
| Founding Partner | One of the first 30 founders; first listing free |
| Verified | Obtained from an official API or a confirmed owner check |
| Creator-reported | Entered by the creator; counts only if the founder accepts it |
| Tick | The 5-minute scheduled job |
| MoR | Merchant of Record: the entity that sells and handles tax (Polar) |
| Hook & Proof Vault | The offer's hooks, demo and approved proof links (F-27) |
| Evidence class | The database label for how a number was obtained (§9.3.2) |
| Click token | Opaque per-click value passed as `bp_ref` so a conversion can be tied to one click |
| Launch Wrapper | The creator's link page: hook, demo, promo code, tracked button (§7.4) |
| Measurement ladder | Content → Engagement → Traffic → Acquisition → Commercial → Repeatability (§2.5) |
| Deal room | Alias for the deal workspace: terms, deliverables, links, evidence, statement, receipt |
| Terms confirmation | The creator's acceptance of the same frozen terms the founder accepted (F-47) |

# Appendix B. Decision log

| ID | Decision | Status |
|---|---|---|
| D-01 | Stack default: Next.js + TypeScript + Postgres (options in §10.2.1; see D-32) | **Default; founder may override** |
| D-02 | No escrow in V1 | Locked |
| D-03 | Revenue is a $39 per-offer, 30-day listing fee; no commission | Locked |
| D-04 | First 30 founders get their first listing free | Locked |
| D-05 | Selling entity is an individual | **Locked (founder)** |
| D-06 | Polar is Merchant of Record | **Locked (founder)** |
| D-07 | Re-hiring a past creator is free in V1 | **Locked (founder)** |
| D-08 | Auto-Settle with Verified Receipts is the signature feature | Locked |
| D-09 | YouTube verified via public API key; TikTok/Instagram self-reported in V1; X flagged | Locked |
| D-10 | "Signed and timestamped", never "tamper-proof" | Locked |
| D-11 | No LLM in the money path | Locked |
| D-12 | Creator reliability: events only, no automatic suspension | Locked |
| D-13 | Light theme only | Locked |
| D-14 | Name: Brasspin (decided 1 Dec 2026; replaces the working name BountyDash) | Pending domain and trademark check (Classes 9, 35, 42; Class 36 and Nigerian register) |
| D-15 | Launch Wrapper is "Mode B" (promo bridge + telemetry); iframe sandbox cut | **Locked** |
| D-16 | Performance Escalators: views, paid customers, net revenue and per-conversion ladders; non-cumulative tiers within a ladder; ladders add; bonus cap before total cap | **Locked** |
| D-17 | Customer and revenue ladders count only verified or founder-signed data | **Locked** |
| D-18 | Stripe attribution via founder-supplied restricted read-only key and per-creator promotion codes; fallback signed server events | **Default; Day-1 spike confirms** |
| D-19 | Social API adapters built in V1 behind flags; approvals external | **Locked** |
| D-20 | Creator Kit and "media kit" are deterministic templates; no LLM | **Locked** |
| D-21 | Two waves plus a cut line; staged accelerators through ~21 Dec | **Default; founder may override** |
| D-22 | Featured Boost built dark ($99), on after Gate A; sponsor slots and team plan later | **Default** |
| D-23 | "Cash + open to equity discussion" is a label only, off until legal review | **Default** |
| D-24 | Reliability: no automatic 14-day cooldown; events only | Locked |
| D-25 | Refund hold default 14 days; commercial-ladder windows default 30 days | **Default** |
| D-26 | Verified Net Revenue badge in V1 (P1), "Verified net revenue, last 30 days" | **Default** |
| D-27 | Receipt levels at 1/5/15 confirmed receipts, counts first | **Default** |
| D-28 | Wrapper vs direct default decided at Gate B from data | **Default** |
| D-29 | Polar written approval of the exact marketplace model is a launch blocker for paid checkout; fallback Paddle or another merchant of record | **Locked** |
| D-30 | Attribution uses a per-click opaque token (`bp_ref`), plus link slug in `utm_content` | **Locked** |
| D-31 | Mutual terms confirmation: creator confirms frozen terms before work starts | **Locked** |
| D-32 | Stack recommendation: option A (§10.2.1); option B accepted as alternate; option C rejected for V1 | **Default; founder confirms (O-1)** |
| D-33 | Prices ($39 listing, $99 boost) are validated at Gates A and C, not assumed | **Locked** |
| D-34 | Performance ladders are disabled for UGC-production deals; base is always paid in full for the approved asset | **Locked** |
| D-35 | Link-page footer cannot be removed in V1 | **Locked** |
| D-36 | Qualified-click milestone ladders deferred (gameable; weakest signal) | **Default** |
| D-37 | **Proposed revision of D-13:** dark tokens are defined now; dark mode ships in Wave 2; V1 still ships light only. D-13 remains Locked until the founder confirms | **Pending founder** |
| D-38 | Document precedence: FES-001 governs visuals, components and UI copy; this PRD governs behaviour, money, states, data and scope. Conflicts are resolved by editing both | **Locked** |
| D-39 | Offline and local storage policy (§9.8): offline cache of private deal data is opt-in and off by default; drafts hold form values only; consequential actions are never queued | **Locked** |
| D-40 | Offer columns are nullable while draft; a CHECK requires them once published (R3, ADR-004) | **Locked** |
| D-41 | V1 pay modes are Flat fee and Flat + bonus; no "Performance only"; no base exemption (R6, ADR-007) | **Locked** |
| D-42 | Deal status defaults to `awaiting_confirmation`; `disputed` exits to `completed` or `completed_unacknowledged` with a signed receipt (R9, ADR-010; R26, ADR-027) | **Locked** |
| D-43 | Bonus tier amounts are non-decreasing (R10, ADR-011) | **Locked** |
| D-44 | Founding Partner is the badge plus the free first listing (R12, ADR-013) | **Locked** |
| D-45 | Statement versions are sequential with no cap (R14, ADR-015) | **Locked** |
| D-46 | `Idempotency-Key` is required on publish and payment-adjacent POSTs (R15, ADR-016) | **Locked** |
| D-47 | Tracking links are created at creator confirmation (R17, ADR-018) | **Locked** |
| D-48 | The creator confirms terms within 72 h; the published offer is the founder's agreement (R22, ADR-023) | **Locked** |
| D-49 | CSRF uses `SameSite=Lax` plus `Origin` and `Sec-Fetch-Site` checks on every mutating request (R25, ADR-026) | **Locked** |

# Appendix C. Open items and defaults

If an item is still open when the agent reaches it, the agent uses the default and records it in `/docs/OPEN_QUESTIONS.md`.

| ID | Open item | Default | Owner / when |
|---|---|---|---|
| O-1 | Confirm the stack (D-01) | Next.js + TS + Postgres | Founder, before D1 |
| O-2 | Polar approval and acceptable-use fit for listing fees | Apply D1; fallback Paddle/other MoR | Founder, D1–D3 |
| O-3 | TikTok and Meta app review | Submit D10 with staging app | Founder |
| O-4 | Domain and trademark for "Brasspin" | Use `APP_ORIGIN` env var; keep name in config | Founder, D1 |
| O-5 | Google OAuth verification needed? | Not needed (YouTube uses an API key; Google sign-in is identity only) | Verify D1 |
| O-6 | EU consent for the pixel | Provide consent mode; founders own their notices | Counsel review before launch |
| O-7 | Accountant for Polar payouts | Consult before first payout | Founder |
| O-8 | Data retention periods (§10.4.3) | As stated; confirm with counsel | Founder |
| O-9 | Counsel review of Terms and Privacy | Use clearly marked templates until reviewed | Founder, before launch |
| O-10 | Polar fee schedule | 5% + 50¢ per Polar's newer plan; verify at checkout | Founder, D1 |
| O-11 | Exact Stripe objects and filters for invoice/charge + promotion-code attribution with a restricted key | Day-1 spike; fallback server events | Builder, D1 |
| O-12 | Legal review of the equity-discussion label | Flag off until reviewed | Founder, before enabling |
| O-13 | Refund-hold days | 14 | Founder, before D8 |
| O-14 | Featured Boost activation timing | After Gate A | Founder, 29 Dec |
| O-15 | Founding Partner perks beyond a free first listing | **Resolved (R12):** the badge only, plus the free first listing (D-04). Nothing implies priority; no discounted reposts | Founder |
| O-16 | Wrapper short domain (`APP_SHORT_ORIGIN`) | Use `APP_ORIGIN` until set | Founder, D4 |
| O-17 | Public feature-request board | Canny-style link or a Tally form | Founder, D12 |
| O-18 | Wording and scope of the written request to Polar (describe the product as a software listing for a self-service marketplace, zero escrow); response archived | Send D1; fallback Paddle | Founder, D1–D4 |
| O-19 | Hosting plan that permits commercial use and runs the 5-minute tick | Confirm with the host before D1 | Founder, D1 |
| O-20 | Polar naming on the paywall until written approval | Say "secure checkout" without naming Polar until O-18 is answered | Founder, before launch |
| O-21 | Counsel review of the disclosure explainers and the privacy wording | Use the FES-001 copy marked as template until reviewed | Founder, before launch |
| O-22 | Confirm the brand mark and domain (D-14) | Wordmark only, until confirmed | Founder, D1 |
| O-23 | Whether Wave 2 push notifications are worth the iOS install friction | Email only in V1 | Founder, after Gate A |

# Appendix D. Sources and evidence ledger

IDs match citations in §2, §3, §10 and §11. Deep links were captured during research; **re-verify each before relying on it publicly**, since platform policies and prices change.

| ID | Topic | Where to verify | Caveat |
|---|---|---|---|
| S1–S5 | Evidence on creator-payment friction, late payment and sponsorship-marketplace complaints (§2) | Sources cited in §2 | Anecdotal or survey-based; §2 lists what we are *not* claiming |
| S6 | FTC endorsement guidance: disclosure of material connection; influencer responsibility | ftc.gov, Endorsement Guides and FAQs | Not legal advice |
| S6b | FTC 2023 revision: applies to endorsers of all sizes | ftc.gov | Same |
| S7 | Polar pricing and fees | polar.sh pricing and docs | Legacy 4% + 40¢ vs newer 5% + 50¢; verify at checkout |
| S8 | Polar payout countries including Nigeria via Stripe Connect Express | polar.sh docs | Re-check before first payout |
| S9 | YouTube Data API quota: 10,000 units/day default; `videos.list` costs 1 unit | developers.google.com/youtube/v3 | Quota increases require an audit |
| S10 | TikTok Display API scopes and app review | developers.tiktok.com | Approval timing uncertain |
| S11 | Instagram API: professional accounts; App Review for Advanced Access | developers.facebook.com | Approval timing uncertain |
| S12 | X API pay-per-use pricing | docs.x.com | Prices change |
| S13–S16 | Market scan of competing creator and sponsorship platforms | Research notes | Competitor features change |
| S17 | Stripe Connect availability for platforms based in Nigeria | stripe.com global availability | Reason Stripe-only attribution was rejected |
| S18 | Paddle supported-country list | paddle.com help | Fallback only |
| S19 | SideShift pricing: self-serve plans from $299/month ($210/month billed annually) with creator payments separate | sideshift.app/pricing and plan pages | Prices change; checked 1 Dec 2026 |
| S20 | Insense pricing: plans from $400/month on annual billing ($500 billed quarterly); marketplace fee 7–20% by plan on creator payments | insense.pro/pricing | Prices change; checked 1 Dec 2026 |
| S21 | Lemon Squeezy wind-down announced 16 Nov 2026; payments stop 31 Mar 2027; migration to Stripe Managed Payments | lemonsqueezy.com announcement and migration page | Dates may change |
| S22 | Polar acceptable-use and account-review policy: digital goods and software; entirely human services not supported; Stripe prohibited list; first-payout review | docs.polar.sh (merchant-of-record) | Policy may change; written approval still required |

**Honest moats (restated):** the moat is not technology. It is the accumulated record of completed, acknowledged settlements and the habit of using the statement as the default way to close a deal. A competitor can copy a feature in a week and cannot copy the history.

# Appendix E. Reference implementation: settlement engine

This is the code the tests ran against (14 tests run with `node --test settlement.test.ts`, including examples A–K, ladder validation, `escalatorProgress` and a 1,000-case seeded monotonic property test). Agents must port it exactly if the stack changes; behaviour is defined by §10.7 and this file.

```ts
// Brasspin — settlement engine (reference implementation, pure function, no I/O).
// All money is integer cents (USD only in V1). Same inputs always give the same output.
import { createHash } from "node:crypto";

export type Cents = number;
export type Verification = "verified" | "creator_reported";
export type ConversionEvent = "signup" | "trial" | "purchase";

export interface ViewTier {
  thresholdViews: number; // inclusive
  amountCents: Cents; // absolute amount for reaching this tier (tiers do NOT add up)
}

export interface MilestoneTier {
  threshold: number; // inclusive; views are not used here (see ViewTier), this is customers or net revenue cents
  amountCents: Cents; // absolute amount for reaching this tier (tiers within one ladder do NOT add up)
}

export interface Terms {
  currency: "USD";
  deliverablesTotal: number; // N >= 1
  baseCents: Cents; // total base for all N deliverables
  totalCapCents: Cents; // hard ceiling on base + bonus, >= baseCents
  bonus: {
    capCents: Cents; // hard ceiling on all bonuses combined
    views?: {
      mode: "best_deliverable_only" | "per_deliverable";
      minViewsGate: number; // a deliverable below this earns no view bonus (base is never gated)
      tiers: ViewTier[]; // thresholds strictly ascending
    };
    conversions?: {
      event: ConversionEvent;
      perConversionCents: Cents;
      maxPaidConversions: number;
    };
    // Escalator ladders on commercial outcomes. Never creator-reported: only verified or founder-signed data.
    customers?: { tiers: MilestoneTier[] }; // threshold = number of paid customers
    revenue?: { tiers: MilestoneTier[] }; // threshold = attributable net revenue in cents (after refunds)
  };
}

export interface PostMetric {
  platform: "youtube" | "tiktok" | "instagram" | "x" | "other";
  views: number;
  verification: Verification;
}

export interface DeliverableMetrics {
  deliverableId: string;
  approved: boolean; // delivered, posted and accepted by the founder
  posts: PostMetric[]; // cross-posts of the SAME deliverable
}

export interface Metrics {
  deliverables: DeliverableMetrics[];
  conversions: { verified: number; creatorReported: number };
  paidCustomers?: number; // qualified paid customers after the refund-hold window (default 0)
  netRevenueCents?: Cents; // attributable net revenue after refunds and chargebacks (default 0)
}

export interface Decision {
  acceptCreatorReported: boolean; // founder's recorded decision at review
}

export interface Line {
  code:
    | "BASE"
    | "VIEW_BONUS"
    | "CONVERSION_BONUS"
    | "CUSTOMER_BONUS"
    | "REVENUE_BONUS"
    | "BONUS_CAP_ADJUSTMENT"
    | "TOTAL_CAP_ADJUSTMENT";
  label: string;
  cents: Cents;
}

export interface Settlement {
  lines: Line[];
  baseCents: Cents;
  bonusCents: Cents;
  totalCents: Cents;
  excludedCreatorReportedWouldAddCents: Cents; // shown to the founder, NOT paid
  inputsHash: string; // sha256 of canonical inputs, stored with the statement
}

export function validateTerms(t: Terms): string[] {
  const e: string[] = [];
  const isInt = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (t.currency !== "USD") e.push("currency must be USD");
  if (!Number.isSafeInteger(t.deliverablesTotal) || t.deliverablesTotal < 1) e.push("deliverablesTotal must be an integer >= 1");
  if (!isInt(t.baseCents)) e.push("baseCents must be a non-negative integer");
  if (!isInt(t.totalCapCents) || t.totalCapCents < t.baseCents) e.push("totalCapCents must be an integer >= baseCents");
  if (!isInt(t.bonus.capCents)) e.push("bonus.capCents must be a non-negative integer");
  const v = t.bonus.views;
  if (v) {
    if (!isInt(v.minViewsGate)) e.push("views.minViewsGate must be a non-negative integer");
    if (v.tiers.length === 0) e.push("views.tiers must not be empty");
    v.tiers.forEach((tier, i) => {
      if (!isInt(tier.thresholdViews) || !isInt(tier.amountCents)) e.push(`views.tiers[${i}] must use non-negative integers`);
      if (i > 0 && tier.thresholdViews <= v.tiers[i - 1].thresholdViews) e.push("views.tiers thresholds must be strictly ascending");
      if (i > 0 && tier.amountCents < v.tiers[i - 1].amountCents) e.push("views.tiers amounts must be non-decreasing");   // R10 (ADR-011)
    });
  }
  const c = t.bonus.conversions;
  if (c) {
    if (!isInt(c.perConversionCents)) e.push("conversions.perConversionCents must be a non-negative integer");
    if (!Number.isSafeInteger(c.maxPaidConversions) || c.maxPaidConversions < 1) e.push("conversions.maxPaidConversions must be an integer >= 1");
  }
  for (const [name, ladder] of [["customers", t.bonus.customers], ["revenue", t.bonus.revenue]] as const) {
    if (!ladder) continue;
    if (ladder.tiers.length === 0) e.push(`${name}.tiers must not be empty`);
    ladder.tiers.forEach((tier, i) => {
      if (!isInt(tier.threshold) || tier.threshold < 1 || !isInt(tier.amountCents)) e.push(`${name}.tiers[${i}] must use positive thresholds and non-negative integer amounts`);
      if (i > 0 && tier.threshold <= ladder.tiers[i - 1].threshold) e.push(`${name}.tiers thresholds must be strictly ascending`);
      if (i > 0 && tier.amountCents < ladder.tiers[i - 1].amountCents) e.push(`${name}.tiers amounts must be non-decreasing`);   // R10 (ADR-011)
    });
  }
  return e;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function tierAmount(views: number, tiers: ViewTier[]): Cents {
  let amount = 0;
  for (const tier of tiers) if (views >= tier.thresholdViews) amount = tier.amountCents;
  return amount;
}

function ladderAmount(value: number, tiers: MilestoneTier[]): Cents {
  let amount = 0;
  for (const tier of tiers) if (value >= tier.threshold) amount = tier.amountCents;
  return amount;
}

export interface LadderProgress {
  ladder: "views" | "customers" | "revenue";
  current: number; // best value reached (best deliverable's views, customers, or revenue cents)
  reachedTierIndex: number; // -1 when no tier reached yet
  reachedAmountCents: Cents;
  nextThreshold: number | null; // null when the top tier is reached
  remainingToNext: number | null;
  nextAmountCents: Cents | null;
}

// Used by the live progress meter and the earnings simulator. Pure; same eligibility rules as compute().
export function escalatorProgress(terms: Terms, metrics: Metrics, acceptCreatorReported: boolean): LadderProgress[] {
  const out: LadderProgress[] = [];
  const mk = (ladder: LadderProgress["ladder"], current: number, thresholds: number[], amounts: Cents[]): LadderProgress => {
    let idx = -1;
    thresholds.forEach((th, i) => { if (current >= th) idx = i; });
    const next = idx + 1 < thresholds.length ? idx + 1 : -1;
    return {
      ladder, current, reachedTierIndex: idx, reachedAmountCents: idx >= 0 ? amounts[idx] : 0,
      nextThreshold: next >= 0 ? thresholds[next] : null,
      remainingToNext: next >= 0 ? thresholds[next] - current : null,
      nextAmountCents: next >= 0 ? amounts[next] : null,
    };
  };
  const vt = terms.bonus.views;
  if (vt) {
    const bests = metrics.deliverables.filter((d) => d.approved).map((d) => {
      const el = d.posts.filter((p) => p.verification === "verified" || acceptCreatorReported).map((p) => p.views);
      return el.length ? Math.max(...el) : 0;
    });
    const best = Math.max(0, ...bests);
    out.push(mk("views", best >= vt.minViewsGate ? best : 0, vt.tiers.map((t) => t.thresholdViews), vt.tiers.map((t) => t.amountCents)));
  }
  const ct = terms.bonus.customers;
  if (ct) out.push(mk("customers", metrics.paidCustomers ?? 0, ct.tiers.map((t) => t.threshold), ct.tiers.map((t) => t.amountCents)));
  const rt = terms.bonus.revenue;
  if (rt) out.push(mk("revenue", metrics.netRevenueCents ?? 0, rt.tiers.map((t) => t.threshold), rt.tiers.map((t) => t.amountCents)));
  return out;
}

function compute(terms: Terms, metrics: Metrics, acceptReported: boolean) {
  const approved = metrics.deliverables.filter((d) => d.approved);
  const k = Math.min(approved.length, terms.deliverablesTotal);

  // Base: full base if all delivered, otherwise prorated by approved count, rounded down.
  const base = k >= terms.deliverablesTotal ? terms.baseCents : Math.floor((terms.baseCents * k) / terms.deliverablesTotal);

  // Views: per deliverable, take the single highest eligible post (cross-posts never add up).
  let viewBonus = 0;
  const vt = terms.bonus.views;
  if (vt) {
    const perDeliverable = approved.map((d) => {
      const eligible = d.posts.filter((p) => p.verification === "verified" || acceptReported).map((p) => p.views);
      const best = eligible.length ? Math.max(...eligible) : 0;
      return best >= vt.minViewsGate && best > 0 ? tierAmount(best, vt.tiers) : 0;
    });
    viewBonus = vt.mode === "best_deliverable_only" ? Math.max(0, ...perDeliverable) : perDeliverable.reduce((a, b) => a + b, 0);
  }

  // Conversions: count only what is allowed, pay up to the max.
  let convBonus = 0;
  const ct = terms.bonus.conversions;
  if (ct) {
    const n = metrics.conversions.verified + (acceptReported ? metrics.conversions.creatorReported : 0);
    convBonus = Math.min(n, ct.maxPaidConversions) * ct.perConversionCents;
  }

  // Commercial ladders: highest tier reached on each ladder; ladders add to each other. Verified/signed data only.
  const custBonus = terms.bonus.customers ? ladderAmount(metrics.paidCustomers ?? 0, terms.bonus.customers.tiers) : 0;
  const revBonus = terms.bonus.revenue ? ladderAmount(metrics.netRevenueCents ?? 0, terms.bonus.revenue.tiers) : 0;

  // Caps: bonus cap first, then total cap.
  const rawBonus = viewBonus + convBonus + custBonus + revBonus;
  const bonusAfterCap = Math.min(rawBonus, terms.bonus.capCents);
  const bonusCapAdj = bonusAfterCap - rawBonus; // <= 0
  const totalBeforeCap = base + bonusAfterCap;
  const totalAfterCap = Math.min(totalBeforeCap, terms.totalCapCents);
  const totalCapAdj = totalAfterCap - totalBeforeCap; // <= 0
  return { base, viewBonus, convBonus, custBonus, revBonus, bonusCapAdj, totalCapAdj, total: totalAfterCap, bonus: totalAfterCap - base };
}

export function computeSettlement(terms: Terms, metrics: Metrics, decision: Decision): Settlement {
  const errors = validateTerms(terms);
  if (errors.length) throw new Error(`Invalid terms: ${errors.join("; ")}`);

  const r = compute(terms, metrics, decision.acceptCreatorReported);
  const lines: Line[] = [{ code: "BASE", label: "Base pay for approved deliverables", cents: r.base }];
  if (terms.bonus.views) lines.push({ code: "VIEW_BONUS", label: "View milestone bonus", cents: r.viewBonus });
  if (terms.bonus.conversions) lines.push({ code: "CONVERSION_BONUS", label: "Conversion bonus", cents: r.convBonus });
  if (terms.bonus.customers) lines.push({ code: "CUSTOMER_BONUS", label: "Paid-customer milestone bonus", cents: r.custBonus });
  if (terms.bonus.revenue) lines.push({ code: "REVENUE_BONUS", label: "Attributed-revenue milestone bonus", cents: r.revBonus });
  if (r.bonusCapAdj !== 0) lines.push({ code: "BONUS_CAP_ADJUSTMENT", label: "Bonus cap applied", cents: r.bonusCapAdj });
  if (r.totalCapAdj !== 0) lines.push({ code: "TOTAL_CAP_ADJUSTMENT", label: "Total cap applied", cents: r.totalCapAdj });

  const wouldAdd = decision.acceptCreatorReported ? 0 : compute(terms, metrics, true).total - r.total;
  return {
    lines,
    baseCents: r.base,
    bonusCents: r.bonus,
    totalCents: r.total,
    excludedCreatorReportedWouldAddCents: wouldAdd,
    inputsHash: createHash("sha256").update(canonical({ terms, metrics, decision })).digest("hex"),
  };
}
```

# Appendix F. Agent kickoff prompt and spec-conformance checklist

## F.1 Kickoff prompt

> You are building Brasspin from `/docs/Brasspin_PRD.md`. Treat it as the only source of truth. Before writing code: (1) read §1.4 (agent operating rules), §10 and the user stories you are about to implement; (2) in your first message list the story IDs, features (F-xx), config constants (C-xx) and state transitions you will touch; (3) write tests from the Gherkin before the implementation; (4) never invent features, fields, copy, thresholds or endpoints. If something is not specified, use the default in Appendix C, or stop and add a question to `/docs/OPEN_QUESTIONS.md`. Never put an LLM call in runtime code. Do not add dependencies outside §10.2. Work in the order of §15.1.

## F.2 Spec-conformance checklist (run on every PR)

- [ ] PR names the US/F IDs and the Gherkin scenarios it satisfies
- [ ] Every acceptance bullet maps to a passing test
- [ ] Every edge case listed for the story has a test or a documented reason
- [ ] No literal numbers where a C-xx constant exists
- [ ] State changes go through the named transition function and write `audit_log`
- [ ] POST/event/webhook handlers are idempotent
- [ ] `can()` is called; cross-tenant test added
- [ ] Empty, loading, error, success states present
- [ ] Copy matches §8/§9 (no new wording invented)
- [ ] No new dependency; no non-goal added
- [ ] Axe check passes on touched screens
- [ ] Analytics events fire as listed in §10.14
- [ ] Any new number shown to a user carries a source label from §9.3 or §9.3.1
- [ ] Commercial ladders never read creator-reported data (IR-21); a test proves it
- [ ] Link-page changes keep: no cookies, no third-party request before play, bot filter, outbound-click counting
- [ ] Anything built behind a flag has its flag, its off-state test and its on-state test
- [ ] The simulator and the statement produce identical lines for identical inputs


### F.3 Implementation report (required with every PR)

| Field | Content |
|---|---|
| Requirement | Story and feature IDs and the acceptance scenarios covered |
| Files changed | Exact paths |
| Behaviour | What now works |
| Tests | Tests added and results |
| Security | Permission and validation checks |
| Data | Migrations and schema changes |
| Limitations | What was not implemented |
| Risks | Remaining dependencies |
| Status | READY, or BLOCKED with the reason |

**Prohibited for agents:** inventing business rules; claiming provider approval; claiming verification without evidence; adding escrow or wallets; uncapped bonuses; removing base protection; changing accepted historical terms; treating reported metrics as verified; fake integrations; scope expansion without founder approval.

---

# Appendix G. Idea disposition register

Every idea from the four research reviews (T1–T4), the founder's notes, and the wrapper and escalator critiques is listed with a decision and a reason. **Built** means in §7 with an ID. **Cut** means rejected with a reason. **Defer** means in §7.3 or V2.

| # | Idea | Source | Decision | Where / reason |
|---|---|---|---|---|
| 1 | Co-Branded Launch Wrapper, promo bridge with telemetry | WR, T1, T2 | **Built** | F-13, §7.4 |
| 2 | Wrapper iframe sandbox with interactive demo ("Mode A") | WR | **Cut** | Security and support cost; video + screenshots cover the job |
| 3 | Wrapper vs direct measurement | WR critique | **Built** | §7.4.6 |
| 4 | Wrapper preview for outreach | WR | **Built** | §7.4.7, F-34 |
| 5 | Performance Escalator: customers and revenue ladders | ESC | **Built** | F-04, F-25, §7.5 |
| 6 | Stripe-verified bonus tier (restricted key, promo codes) | ESC, T3 | **Built (Wave 2)** | F-24, §7.5.4, spike D1 |
| 7 | Earnings simulator, live progress meter, unlock notifications | ESC, T2 | **Built** | F-25 |
| 8 | Bonus lifecycle and refund hold | ESC critique | **Built** | §7.5.5, C-37 |
| 9 | View-floor $0 pay | ESC | **Cut** | Conflicts with guaranteed base pay |
| 10 | Creator Kit / media kit | T1, T2 | **Built (deterministic)** | F-26; no LLM |
| 11 | AI-written media kit, scripts, hooks | T1 | **Cut** | D-11 no LLM in the money path; templates instead |
| 12 | Proof Vault and angle templates | T1, T4 | **Built** | F-27 |
| 13 | Format library | T4 | **Built (Wave 2)** | F-28 |
| 14 | Offer Economics Check (Max-CPM, break-even) | T3, T4 | **Built** | F-29, §7.7 |
| 15 | Public ROI calculator | T4 | **Built (Wave 2)** | F-29 |
| 16 | Split-budget nudge for ≥ $250 | T3 | **Built** | C-46, F-03 |
| 17 | Campaign Results across the funnel | T1, T2, T4 | **Built** | F-30, §7.8 |
| 18 | Funnel Leak Finder | T4 | **Built (Wave 2)** | §7.8 |
| 19 | Winner flag with copy URL | T4 | **Built** | F-30 |
| 20 | Founder "what worked" notes | T4 | **Built** | F-30, US-14 |
| 21 | Halo-effect note | T4 | **Built** | §7.8 |
| 22 | Day-7 and Day-14 emails | T3 | **Built** | US-15 |
| 23 | Founder reply-time badge | T2 | **Built** | F-31, F-36 |
| 24 | Creator levels (Verified finisher / Proven / Trusted) | T2 | **Built** | F-36, C-49 |
| 25 | Average views of last 10 posts | T2 | **Built** | F-31 (YouTube computed, others self-reported) |
| 26 | Active-deals bandwidth | T2 | **Built** | F-31 |
| 27 | Creator capability profile | T2 | **Built** | F-36 |
| 28 | Two-sided structured feedback | T2 | **Built (Wave 2)** | F-32 |
| 29 | Seeded Claim and Publish | T1, T3 | **Built** | F-34, §7.9 |
| 30 | Verified Net Revenue / MRR badge | T3 | **Built (Wave 2)** | F-33; "net revenue", never "MRR" |
| 31 | Social API adapters (YouTube, X, TikTok, Instagram) | T1, T2 | **Built behind flags** | F-40; approvals external |
| 32 | Newsletter as a channel | T3 | **Built** | F-41 |
| 33 | Cash + open to equity discussion | WR/equity critique | **Built as label, flag off** | F-37, O-12 |
| 34 | Equity administration (percentages, vesting) | WR/equity critique | **Cut** | Legal exposure |
| 35 | Rev-share-only with "No guaranteed base pay" badge | T3 | **Removed (R6)**: V1 has Flat fee and Flat + bonus only | F-04 |
| 36 | Payout schedule labels, batch with proration | T3 | **Built** | F-38 |
| 37 | Interim statements | T3 | **Defer** | V1.1-4 |
| 38 | Featured Boost ($99) | T3 | **Built dark** | F-39, D-22 |
| 39 | Sponsor slots, $499 team plan | T3 | **Defer** | V1.1-8 / V2 |
| 40 | "Product in first 15 seconds" toggle, CTA/keyword field | T1, T4 | **Built** | F-03 |
| 41 | Creator "which angle" pick on application | T4 | **Built** | US-04 |
| 42 | Experiment mode | T4 | **Built** | F-35 |
| 43 | Onboarding role question | T3 | **Built** | F-01 (one question) |
| 44 | 13-screen onboarding quiz | T3 | **Cut** | One question is enough |
| 45 | Time-to-value events and repeat metrics | T3, T4 | **Built** | F-42, §14.2 |
| 46 | Feature-request link in the footer | T3 | **Built** | F-43 |
| 47 | Founding Partner perks | T3 | **Built (badge only, R12)** | O-15 |
| 48 | Pre-launch validation (waitlist, wrapper screenshot, pre-sale) | T3, T4 | **Built (process)** | §3.11 |
| 49 | `/vs/[competitor]` pages | T4 | **Defer** | V1.1-7, only with sourced claims |
| 50 | Automatic 14-day cooldown | T2 | **Cut** | D-24; reliability events only |
| 51 | Make-good clauses | T3 | **Defer** | V2 |
| 52 | Smart retainers, CPM-only, profit-share | T3 | **Cut / Defer** | §7.11 |
| 53 | Creator ROI leaderboard | T3 | **Defer** | V2; meaningless at low volume |
| 54 | $40 first-video subsidy | T3 | **Cut** | Cash burn before proof |
| 55 | Account warming, comment pods | T1 | **Cut** | Platform-rule risk |
| 56 | Mass-creator armies | T1 | **Cut** | Quality and control |
| 57 | Creator community | T3 | **Cut** | Moderation load |
| 58 | Escrow, wallet, commission | Brief | **Defer** | Locked off in V1 |
| 59 | Referral credits | T3 | **Defer** | V2 |
| 60 | Re-hiring a past creator free | Founder | **Built** | F-20 |

A second look is welcome: if an idea you remember is not in the table, say its name and it will be added here with a decision.

---

---

# Appendix H. Merge register (v1.2)

Every material idea from the two independent PERDs and what was decided. **Adopted** = taken as written or nearly so; **Merged** = combined with our version; **Kept ours** = ours was stronger; **Declined** = not taken, with the reason. "G" = Gemini's Master PERD; "C" = ChatGPT's PERD v1.1.

### H.1 Problem, solution and positioning

| # | Item | From | Decision | Where |
|---|---|---|---|---|
| 1 | Problem framed around cold-DM discovery, ghosting, untraceable performance | G, C | **Adopted** (rewrote §2) | §2.1–2.2 |
| 2 | Questions founders and creators must answer before committing | C §1.2 | **Adopted** | §2.3, §2.4 |
| 3 | Measurement ladder with a sixth "Repeatability" level and source tags | G §1, C §13 | **Merged** | §2.5, §7.8, §9.3.2 |
| 4 | Competitor pricing (SideShift, Insense) | G §2 | **Adopted, verified** against current pricing pages; not copied blindly | §2.3, §2.6, S19, S20 |
| 5 | Passionfroot "15% sourcing fee" | G §2 | **Declined**: could not be verified | n/a |
| 6 | Lemon Squeezy wind-down as "why now" | G §2 | **Adopted, verified** (announced 16 Nov 2026; payments stop 31 Mar 2027); reworded so attribution never depends on one billing vendor | §2.7, S21 |
| 7 | "AI tools flood supply of products needing distribution" | G §2 | **Adopted as a labelled thesis**, not a fact | §2.7 |
| 8 | Outcome-first hero copy "Get paid $150–$1,000 to demo AI & SaaS tools. Zero cold DMs." | G §9 | **Adopted**, shown only while live offers match the range | §3.0, F-06 |
| 9 | Five connected systems | C §5 | **Adopted**, mapped to feature IDs | §3.0 |
| 10 | Ten combined product principles | C §3.5 | **Merged** into our six | §3.3 |
| 11 | Product-distribution fit before volume | C §2.3, §7.1 | **Adopted** as an advisory check | F-44 |
| 12 | Persona objections ("Will anyone apply?", "How do I know they pay?") | G §5 | **Adopted** | §5 objections table |
| 13 | Research lessons with cautions per tranche (T1–T4) | C §3 | **Kept ours** in Appendix G; cautions folded into rules | App. G |

### H.2 Mechanics and rules

| # | Item | From | Decision | Where |
|---|---|---|---|---|
| 14 | Per-click opaque token handed to the startup as `bp_ref` (dedupe on link + token + event) | G §8, §10 | **Adopted**; stronger than a per-deliverable code | §10.8.1, D-30 |
| 15 | Live test ping before a conversion-bonus offer can publish | G US-08 | **Adopted and extended** to customer and revenue ladders | US-01, US-08 |
| 16 | Production vs distribution fairness: no ladders on UGC-production deals | G §1 | **Adopted** | §7.5.6, D-34 |
| 17 | Anonymized event log so founders cannot silently drop events | G §8 | **Adopted** | F-46, US-10 |
| 18 | Self-referral excluded by email domain as well as hash | G §8 | **Adopted** | IR-07 |
| 19 | Mutual acceptance of the same terms version | C §12.3 | **Adopted** (creator confirms frozen terms) | F-47, D-31 |
| 20 | Evidence classes (platform, server, client event, creator-reported, founder-reported, creator-confirmed, unverified) | C §9.6 | **Merged** with our labels; `brasspin_recorded` added | §9.3.2 |
| 21 | Measurement-window rules (start event, boundaries, time zone, late events) | C §9.5 | **Adopted** with a 48-hour late-event grace | §10.7.4, C-52 |
| 22 | Settlement blocked on terms-hash mismatch | C §9.10 | **Adopted** | INV-13 |
| 23 | Effective-rate display only when inputs are verified and labelled | C §9.11 | **Adopted** | F-31 |
| 24 | Wrapper states (draft → published → paused/expired/archived) and acceptance criteria | C §8 | **Adopted** | §7.4.8 |
| 25 | Clean, readable campaign URL (`/try/alex-supademo`) | G §8, C §8.6 | **Adopted** (replaced our 8-character code) | US-07, §10.4.5 |
| 26 | Non-removable "Powered by Brasspin" footer in V1 | G §8 | **Adopted** | D-35 |
| 27 | Creator extension request instead of silent lapse | C §12.6 | **Adopted** | F-45 |
| 28 | Deadline, reminders, factual missed-deadline record, no automatic cooldown | G, C | **Kept ours** (same direction) | F-12 |
| 29 | Trust-badge rules: permitted and never-permitted | C §10.3 | **Adopted** | §9.3.3 |
| 30 | Optional one-sentence product-comprehension question; never scored | C §11.2 | **Adopted** (optional field) | US-04 |
| 31 | Product state, limitations, account type, richer rights, authority acknowledgement | C §7.1 | **Adopted** | US-01, §10.4.5 |
| 32 | Budget-split guidance with trade-offs stated | C §7.4 | **Merged** with our nudge | §7.7 |
| 33 | Re-hire is a private offer, never on the public board | G US-15 | **Adopted** | US-14 |
| 34 | Qualified-click milestone bonus | C §9.3 | **Declined for V1**: weakest, most gameable signal | V1.1-10, D-36 |
| 35 | One primary bonus basis per offer | C §9.3 | **Merged**: presets default to one ladder; combinations are an advanced choice with the maximum shown | §7.5.2 |
| 36 | Stacking tiers off by default; caps visible | G, C | **Kept ours** (non-cumulative within a ladder; bonus cap then total cap) | §7.5.1 |
| 37 | Day-7 check-in capturing the 3–4 day conversion lag | G US-11 | **Kept ours** (Day 7 and 14 results emails) plus a first-post email | US-15, E-29 |
| 38 | Safari/ITP disclosure on receipts | G §8 | **Kept ours** (already specified) | §10.8.3 |
| 39 | Star ratings 1–5 | G schema | **Declined**: three yes/no chips shown as counts after 3 responses | F-32 |
| 40 | YouTube OAuth for channel verification | G US-05 | **Declined for V1**: public API key plus channel-description code needs no Google verification review (O-5); OAuth stays an option for authenticated analytics later | F-09 |

### H.3 Safety, legal and commercial

| # | Item | From | Decision | Where |
|---|---|---|---|---|
| 41 | Polar approval for the exact model is a launch blocker; individual seller does not remove the question | C §20.2 | **Adopted**; verified that Polar's policy covers digital goods and excludes entirely human services | D-29, R28, O-18, S22 |
| 42 | Prices ($39, $99, 10%) are hypotheses | C §20.1 | **Merged**: the founder's locked $39 stands, validated at Gates A and C | D-33 |
| 43 | Zero-applicant guarantee only when viable and precisely defined | C §14.4 | **Adopted**: defined as an extension, not a refund | §3.8 |
| 44 | Founding Partner: no permanent pricing promises | C §22.2 | **Adopted** | O-15 |
| 45 | Discovery-only LTV trap from free rebooking | G §13 | **Adopted** as risk | R29 |
| 46 | Rejected tactics list (fake identities, pods, warming, hidden sponsorship, mandatory scripts, automatic penalties, composite scores) | C §6.4 | **Adopted** | §7.11 |
| 47 | Receipt wording: hash proves unchanged, not true | C §18.6 | **Adopted** | §9.3.3 |
| 48 | "Never stage 'paid instantly'" in demos | C §22.4 | **Adopted** | App. I |
| 49 | No commercial production on a hobby hosting tier | C §17.2 | **Adopted** | §10.2.1, O-19 |

### H.4 Technical

| # | Item | From | Decision | Where |
|---|---|---|---|---|
| 50 | Supabase + Vercel stack | G | **Alternate**, not default | §10.2.1 |
| 51 | Django + Celery/Redis backend | C | **Declined for V1**: second language and deployment on a 14-day solo build | §10.2.1 |
| 52 | Modular monolith, no microservices | C §17.1 | **Adopted** (matches ours) | §10.2.1 |
| 53 | Key rotation and revocation; environment scoping; no customer PII by default | C §17.10 | **Adopted** | §10.8.4 |
| 54 | Alert contents (severity, correlation id, safe next action) | C §17.13 | **Adopted** | §10.14.1 |
| 55 | RPO 24 h, RTO 8 h; WCAG 2.2 AA; scalability order | C §19 | **Adopted** | §11.9 |
| 56 | 100% branch coverage on settlement, property tests | G §11 | **Kept ours** (14 tests plus monotonic property test) | §10.15 |
| 57 | Implementation report template; agent prohibitions | C §26 | **Adopted** | F.3 |
| 58 | Launch readiness checklist | C §28 | **Merged** with ours | App. I |
| 59 | Pilot targets; ≥10 founding offers live before announcement | C §21.6, G §14 | **Adopted** | §14.3 |
| 60 | Gemini's out-of-scope list (calculator, Stripe verification, Featured Boost, `/vs/` pages) | G §12 | **Partly declined**: kept as Wave 2 or dark features because engineering-only features are built under your rule; they are first on the cut line | §15.3 |

**Net result:** their documents were strongest on problem framing, guardrails, mutual terms, evidence vocabulary, wrapper states and checklists; ours stays strongest on the settlement engine, integrity rules, schema and API detail, escalator verification, Creator Kit, results and the delivery plan. The merged document keeps both.

---

# Appendix I. Launch readiness checklist

Tick every item before the public announcement. Unticked items are launch blockers unless marked "may follow".

### Product
- [ ] Anonymous offer browsing works; paused, filled and expired offers are not shown as open.
- [ ] Founder can register as an individual; email verification before publishing.
- [ ] Offer builder, templates, Hook & Proof Vault and distribution-fit check work; authority acknowledgement is required to publish.
- [ ] Multi-slot offers work; atomic slot locking is tested with two simultaneous accepts.
- [ ] Application, accept, **terms confirmation** and 72-hour expiry work.
- [ ] Deliverables, drafts, revisions, extension requests and post logging work.
- [ ] Link page works on mobile; outbound click gets its own click token; direct mode works.
- [ ] Performance Escalator is non-stacking within a ladder, capped, and base is protected; UGC-production offers have no ladders.
- [ ] Conversion, customer and revenue ladders cannot publish without a verified source.
- [ ] Measurement window, late-event grace and evidence labels work.
- [ ] Batch proration works (6 of 10 → 60% of base).
- [ ] Results page separates the six levels; event log matches the statement.
- [ ] Payment handshake distinguishes the founder's declaration from the creator's confirmation.
- [ ] Rebooking is free and private; expired rights are not copied.
- [ ] Digest and tier-unlock emails send once.

### Commercial and legal
- [ ] **Written Polar approval for the exact model** (or an approved fallback) in hand (D-29, R28).
- [ ] Seller-of-record responsibilities written down (individual seller; accountant consulted, O-7).
- [ ] Founder and creator terms, privacy notice and content rules published (O-9).
- [ ] Pixel consent guidance reviewed (O-6); wrapper sets no cookies.
- [ ] Sponsorship disclosure requirements clear in the brief and the kit.
- [ ] Rights, cancellation and direct-payment responsibility stated plainly.
- [ ] Equity-discussion label stays off until reviewed (O-12).

### Security and reliability
- [ ] Cross-tenant tests pass for every route.
- [ ] HMAC signature, replay and domain-check tests pass.
- [ ] Duplicate events do not count twice.
- [ ] Unsafe redirect destinations are blocked.
- [ ] Settlement invariants INV-01..13 pass; terms-hash mismatch blocks settlement.
- [ ] Receipt privacy tests pass.
- [ ] Admin actions write audit rows.
- [ ] Backups restored in a drill (RPO 24 h, RTO 8 h targets).
- [ ] Alerts fire with severity, correlation id and safe next action.
- [ ] No unresolved critical security issue.

### Marketplace
- [ ] At least 10 genuine Founding Partner offers live.
- [ ] Initial creators recruited; applications are relevant.
- [ ] Seeded drafts and wrapper previews sent to the 15 targets (F-34).
- [ ] First campaigns can complete without routine operator intervention.
- [ ] North star and supporting metrics are instrumented (§14).
- [ ] Launch demonstration is a real complete journey and does not claim instant payment.

---

# Appendix J. v1.3 reconciliation register (PRD ↔ FES-001 v1.1)

| # | Item | Resolution |
|---|---|---|
| 1 | PRD §9.2 tokens (blue, Inter) vs FES palette | FES palette adopted; PRD shows a summary and points to the FES |
| 2 | Money format: PRD two decimals vs FES compact/muted cents | Two decimals everywhere money is exact; muted-cents is styling only; compact only in charts |
| 3 | Motion: PRD "nothing bounces" vs FES springs | Critically damped springs only; no overshoot |
| 4 | Board and offer page LCP: PRD 2.0 s vs a looser FES figure | PRD figure governs; FES corrected |
| 5 | Builder objective and deliverable values | FES now uses the PRD enums exactly (`signups, trials, purchases, ugc_assets, traffic`; `sponsored_distribution, ugc_production, hybrid, affiliate`) |
| 6 | Creator alerts, brand-deals bucket, rebook, share cards | Already in the PRD (F-07, US-04, F-19, US-14); the FES specifies their UI |
| 7 | Creator pay preference | Not in the PRD: proposed as F-49, cut-first, needs approval |
| 8 | Creator booking link | Not in the PRD: proposed as F-48, needs approval |
| 9 | Offline and storage policy | New PRD §9.8 and D-39 |
| 10 | Dark mode | D-37 pending; D-13 and K10 unchanged for V1 |
| 11 | Frontend dependencies | Added to §10.2 allowlist |

*End of Brasspin PRD v1.3.*
