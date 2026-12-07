# Invite-first messaging: invitation sequence, FAQ and non-delivery explainer

**Status:** editorial proposal for PR #119, 6 December 2026. Not live, not an approved policy, and no email has been sent. Founder decisions of 5 December override the older board-first $39/free-listing drafts. Invite ADR-038 (#112) and pass ADR-035 (#113) are proposals, not merged decisions. Render `{{brand}}` from `BRAND.name`; fetch prices, availability and frozen deal terms from server config and state. No product/provider names or legal identities may be invented.

## Publishing controls

- One clear primary invitation link in each email, plain-text alternative, no raw token in analytics, logs or external referrers. The invitation uses a **256-bit** random token and expires **seven days after its latest send**, distinct from the 15-minute sign-in link. Verified sender information and a working help channel are required before sending.
- The recipient's full email address is never shown to an unauthenticated token holder. In sign-in and wrong-account states display a server-provided masked hint such as `j***@example.com`, per proposed ADR-038.
- **Founder-approved outbox rule:** never persist a raw invite token in the outbox. Backend encrypts any token-bearing payload with AES-256-GCM, deriving the key from `INVITE_HASH_SECRET` (no new secret or dependency). The sender decrypts, sends, then blanks the payload; the service purges blanked payloads at expiry. QA must verify the actual persistence and lifecycle; this document does not implement them.
- Reminder and final-email timing require founder approval. No automatic sequence is authorized by this draft. Every resend creates a new token and invalidates the old one under the proposed ADR; check current invite state, suppression, rate limits and expiry before sending. A creator choosing “I don't know this person” or “Stop emails” must not receive more reminders when suppression is implemented.
- Conditions, bonus windows, rights and cancellation rules are visible on the invite page before Accept. Opening the link or signing in does not constitute acceptance.
- Dynamic subjects must reject newline/control characters and use a safe fixed fallback if too long. Escape HTML. In the actual message replace all curly-brace fields; never send a placeholder or the editorial instructions.
- The three messages are **drafts**, not an approved automatic drip campaign.

## Email 1 — the invitation

**Subject:** {founder_name} invited you to a paid creator deal

**Preheader:** See the work, pay and deadlines before deciding.

Hi {creator_name_or_there},

{founder_name} from {product_name} has invited you to make {deliverable_summary}.

Base fee: {base_fee}
Maximum total: {total_cap}
Due: {due_date}

See the full terms, including any bonus conditions and usage rights, before you decide. You pay nothing to accept. The founder pays you directly.

**Review invitation:** {current_invite_url}

This invitation is meant for {masked_invited_email}.
This invitation expires on {server_expiry_date}, seven days after the latest send.

If you don't know this person, ignore the invitation or use **I don't know this person** to stop further invitations where the feature is available.

{approved_sender_identity}
{approved_contact_channel}

## Email 2 — optional reminder (no schedule approved)

**Subject:** Your invitation from {founder_name} is still open

Hi {creator_name_or_there},

{founder_name} invited you to make {deliverable_summary}. The agreed terms on the current invitation are:

Base fee: {base_fee}
Maximum total: {total_cap}
Due: {due_date}

You can read everything before accepting. It's fine to say no.

**Review invitation:** {current_invite_url}

This invitation expires on {server_expiry_date}, seven days after the latest send.

This message is only sent if the invitation is still open and the address is eligible for a reminder. You can use **Stop emails** where supported.

{approved_sender_identity}
{approved_contact_channel}

## Email 3 — optional final note (no schedule approved)

**Subject:** Final note about {founder_name}'s invitation

Hi {creator_name_or_there},

This is the final reminder about the current invitation from {founder_name}.

The invitation is for {deliverable_summary}. Base fee: {base_fee}. Maximum total: {total_cap}. The complete terms are available before you decide.

If this isn't right for you, you can decline or leave it unanswered. No application is required.

**Review invitation:** {current_invite_url}

This invitation expires on {server_expiry_date}, seven days after the latest send.

There will be no more reminders about this invitation. Use **Stop emails** where supported.

{approved_sender_identity}
{approved_contact_channel}

**QA:** Token fixtures use 256 bits and seven-day invitation expiry; the auth link remains a separate 15-minute credential. A resend under proposed ADR-038 invalidates the earlier invitation link, so emails 2 and 3 must not reuse an obsolete token. The expired-link page stays safe. Test missing name, long subject, revoked/accepted/expired state, suppression, wrong account, delivery failure, plain text, escaping and no token leakage. Do not claim a 3-email automation exists or set dates not approved by the founder.

## Founder FAQ — proposed public copy

**Can I invite a creator I already know?**
Yes. Create an offer showing the work, fee, deadlines, conditions and usage rights, then send a private invitation. The creator can read it before signing in or accepting.

**Does the creator need to apply?**
No. A private invite has no application stage. They review the full offer and decide whether to accept.

**Does the creator need an account to read the invite?**
No. Sign-in is required before acceptance. Under the proposed invite ADR, the sign-in link goes to the invited address, and only that account can accept.

**What is the Campaign Pass?**
One launch with up to five deals for $49.00. If all five are used, that's $9.80 of pass cost per deal. Creator fees are separate.

**What is the Founding Annual Pass?**
A proposed $199.00 pass for 12 months, offered to 20 founder seats, with up to 10 active deals per offer. **Pending founder confirmation: seats vs deals.** Do not confuse seat count with the number of deals.

**How much is the Campaign Pass per deal if I use three?**
$16.33 per deal rounded half-up from $49.00 divided by three. You pay $49.00 for the pass, not a separate per-deal charge.

**Who pays the creator?**
Founders pay creators directly, according to the frozen terms. Marking payment sent does not mean the creator has confirmed receiving it.

**Does an invitation reserve a place?**
The proposed invite model holds an offer slot when an invitation is created. Limits, expiry and restoration must be confirmed in the backend before this is claimed as current functionality.

**What if the creator does not answer?**
An invitation can expire or be cancelled. The creator does not owe you work by receiving an email. Send another invitation only if allowed by the current offer and pass limits.

**Can a creator change the terms?**
No hidden changes. A founder must cancel an outstanding invitation and send a new one if the proposed frozen terms need changing. Both sides confirm the same terms before work.

**How do you check that a post is live?**
Only YouTube can receive an official API post-live check. When successful the label reads **“Live on YouTube, checked {date}”** using the recorded check date. Other platforms are **creator-reported**. That is not independent proof of their audience or results.

**What if a creator doesn't deliver?**
See the explainer below. The agreed terms and existing deadline rules govern what happens, but the product does not promise performance, delivery or reimbursement.

**Can I cancel my pass or get money back?**
**[FOUNDER PLACEHOLDER — define pass-specific refund rights, deadlines, exclusions, contact and impact on active deals. Approval required before this FAQ is published.]**

**Who is selling the pass?**
**[FOUNDER PLACEHOLDER — legal seller or merchant-of-record display name and verified contact. Founder and counsel approval required.]**

**Does the annual pass renew?**
**[FOUNDER PLACEHOLDER — whether another term can be purchased, price, timing and explicit consent. Do not imply recurring billing.]**

## Explainer — what happens if the creator doesn't deliver?

**Heading:** When work is late or not delivered

You agree the work, payment, dates and usage rights before the creator starts. That record is the first place to check when something goes wrong.

Receiving an invite does not mean the creator agreed to do the work. If an invitation expires or the creator doesn't confirm the frozen terms within the permitted time, the reserved place may reopen according to the deal rules.

For a deal that has been confirmed, the existing PRD describes a **three-day grace period after the deadline** and a **lapse seven days after the due date** if required progress is missing. These are specification rules, not claims that the current deployment enforces them. Verify the implementation before publishing this wording as active behaviour.

If the work is late, check the agreed due date and the evidence in the deal, and contact the creator directly. If you disagree about delivery or payment, the platform can record the reported issue and both sides' statements where implemented; it does not decide the dispute for you.

Founders pay creators directly, and the pass pays for using the campaign workflow. It does not promise a completed post, an audience outcome, or money back. Any purchase cancellation or refund rights must be in the founder-approved terms shown before checkout.

## Acceptance and QA handoff

- **Public closed-invite state:** Unknown, expired, revoked and consumed links all say “This invitation is no longer open. Ask the founder for a new link.” Do not reveal which condition applied.
- **Authenticated accepted state:** “You've already accepted this invitation. Go to your deal.” No duplicate acceptance.
- **Wrong account:** “This invitation was sent to {masked_invited_email}. You're signed in with another account.” Action: “Switch account.”
- **Founder status, expired:** “This invitation expired on {expiry_date}.” Founder may reissue if allowed.
- **Founder status, revoked:** “You cancelled this invitation.” No accept.
- **Email suppression:** No re-invite or reminder after suppression; no address enumeration in sender UI.
- **Legal:** No approved seller, refund or renewal language is asserted here; placeholders must be replaced before checkout.
- **Copy substring:** The customer-facing drafts avoid the prohibited substring. QA should check for false positives in financial words describing reversed charges; this PR does not modify or loosen that test. A separate PR discussion comment gives the exact regression example.
- **Review status:** Editorial only; no runtime UI, sign-in, email delivery, scheduling, checkout or usability verification performed.
