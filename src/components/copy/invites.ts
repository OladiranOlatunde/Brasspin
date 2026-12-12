// Invite-first deals copy, from docs/design/pricing-and-invite.md sections 5 to 7 (Designer PR Designer PR 119, 6 Dec 2026).
// {brand} is filled from BRAND.name. Strings the spec words are tagged "spec"; strings it only names, "unworded".
// ADR-038 (invite-first) is proposed until the founder approves it.
export const INVITES_COPY = {
  "invite.sample": "Sample invite. Nothing you press here is saved or sent.", // unworded
  // ---- the creator's screen (/invite/[token]) ----
  "invite.title": "You're invited to a paid deal", // spec
  "invite.from": "{founder} · {startup}", // spec (wireframe line)
  "invite.accept": "Accept invite", // spec
  "invite.accepting": "Accepting…", // unworded
  "invite.decline": "Decline invite", // spec
  "invite.no_fee": "You pay nothing to accept.", // spec
  "invite.direct": "The founder pays you directly.", // spec
  "invite.terms.title": "The terms", // unworded
  "invite.terms.base": "Base fee", // spec
  "invite.terms.cap": "Maximum total", // spec
  "invite.terms.make": "What you'll make", // spec
  "invite.terms.due": "Due", // spec
  "invite.terms.rights": "Usage rights", // spec
  "invite.terms.due.unset": "Set in the agreed terms", // unworded: the offer read gives no calendar date
  "invite.terms.payment": "Payment", // spec
  "invite.terms.bonus": "Bonus conditions", // unworded
  "invite.terms.bonus.none": "There are no bonus conditions. The base fee is the whole payment.", // unworded
  "invite.terms.bonus.cap": "All bonuses together are capped at {cap}.", // unworded
  "invite.terms.views.gate": "Bonus on views starts at {gate} views.", // unworded
  "invite.terms.views.best": "Only your highest-viewed deliverable counts toward views.", // unworded
  "invite.terms.views.each": "Views are counted on each deliverable.", // unworded
  "invite.terms.views.tier": "{threshold} views: {amount}", // unworded
  "invite.terms.conversions": "{amount} for each {event}, up to {max} paid.", // unworded
  "invite.terms.event.signup": "signup", // unworded
  "invite.terms.event.trial": "trial", // unworded
  "invite.terms.event.purchase": "purchase", // unworded
  "invite.terms.customers": "Paid customers", // unworded
  "invite.terms.revenue": "Net revenue", // unworded
  "invite.terms.tier.customers": "{threshold} paid customers: {amount}", // unworded
  "invite.terms.tier.revenue": "{threshold} in net revenue: {amount}", // unworded
  "invite.terms.verified": "Only verified or founder-signed numbers count toward this bonus.", // unworded, D-17
  "invite.terms.ugc": "This is paid for the approved asset. Views and results never change the base fee.", // unworded, D-34
  "invite.terms.rights.none": "The founder gets no usage rights.", // unworded
  "invite.terms.rights.repost": "The founder can repost your content.", // unworded
  "invite.terms.rights.ads": "The founder can use your content in ads.", // unworded
  "invite.terms.payment.days": "The founder pays you directly, {days} days after the statement.", // unworded
  "invite.terms.due.after": "{days} days after you confirm the terms", // unworded: due dates start when the creator confirms
  "invite.terms.rights.organic_repost": "The founder can repost your content on their own accounts.", // unworded
  "invite.terms.rights.paid_ads": "The founder can run your content as ads for {days} days.", // unworded
  "invite.terms.rights.spark_code": "The founder can ask you for a TikTok Spark code.", // unworded
  "invite.terms.rights.cross_post": "The founder can cross-post your content.", // unworded
  "invite.terms.rights.collab_post": "The founder can ask you to publish it as a collab post.", // unworded
  "invite.terms.payment.on_completion": "The founder pays you directly, after the deal is complete.", // unworded
  "invite.terms.payment.batch": "The founder pays you directly, in a batch after the deal is complete.", // unworded
  "invite.profile.title": "Add your name to accept", // unworded
  "invite.profile.error": "Check the highlighted fields.", // unworded
  "invite.load_failed.title": "We couldn't open this invitation", // unworded
  "invite.load_failed.body": "This is on our side. Try again in a moment.", // unworded
  "invite.terms.note": "A note from {founder}", // unworded
  "invite.expires": "This invitation expires on {date}.", // spec (email wording)
  "invite.loading": "Loading your invite…", // spec
  "invite.closed": "This invitation is no longer open. Ask the founder for a new link.", // spec
  "invite.closed.title": "This invitation is no longer open", // unworded
  "invite.closed.body": "Ask the founder for a new link.", // spec
  "invite.expired.known": "This invitation expired on {date}.", // spec
  "invite.expired.known.action": "Send a new invite", // spec
  "invite.revoked.known": "You cancelled this invitation.", // spec
  "invite.revoked.known.action": "Back to offer", // spec
  "invite.accepted.already": "You've already accepted this invitation.", // spec
  "invite.accepted.already.action": "Go to your deal", // spec
  "invite.accepted": "Invite accepted. Confirm the terms before you start work.", // spec
  "invite.accepted.action": "Review and confirm terms", // spec
  "invite.wrong": "This invitation was sent to {masked}. You're signed in with another account.", // spec
  "invite.wrong.action": "Switch account", // spec
  "invite.unavailable": "This deal isn't available to accept right now.", // spec
  "invite.unavailable.action": "Try again", // spec
  "invite.decline.title": "Decline this invite?", // spec
  "invite.decline.body": "You won't be able to accept this link afterwards.", // spec
  "invite.decline.cancel": "Cancel", // spec
  "invite.declined": "Invite declined. No work is expected from you.", // spec
  "invite.error": "We couldn't accept your invite.", // spec
  "invite.error.action": "Try again", // spec
  "invite.offline": "You're offline. Reconnect to accept this invite.", // spec
  "invite.changed": "This invite is no longer current. Ask the founder for a new link.", // spec
  "invite.signin.title": "Sign in to accept this invite", // unworded
  "invite.signin.action": "Email me a sign-in link", // unworded
  "invite.signin.busy": "Sending...", // unworded
  "invite.signin.error": "We couldn't send the link. Check your connection and try again.", // unworded
  "invite.signin.sent.title": "Check your email", // unworded
  "invite.signin.sent.body": "If you can sign in with {masked}, a link is on its way. Open it to come back to this invitation.", // unworded
  "invite.signin.sent.bodyPlain": "If you can sign in with the address this invitation was sent to, a link is on its way. Open it to come back to this invitation.", // unworded
  "invite.signin.sent.again": "Send it again", // unworded
  "invite.signin.hint": "Sign in with the address this invitation was sent to: {masked}.", // unworded

  // ---- the founder's screen ----
  "founder.invite.title": "Send an invite", // spec
  "founder.invite.lead": "Invite a creator directly. They'll see the work and pay before deciding.", // spec
  "founder.invite.email": "Creator email", // spec
  "founder.invite.email.helper": "The creator can read the offer without an account. They'll sign in to accept.", // spec
  "founder.invite.note": "A note to the creator (optional)", // unworded
  "founder.invite.note.helper": "Up to {max} characters.", // unworded
  "founder.invite.cta": "Send invite", // spec
  "founder.invite.sending": "Sending invite…", // spec
  "founder.invite.summary": "What the creator will see", // unworded
  "founder.invite.edit": "Edit offer", // spec
  "founder.invite.err.email.empty": "Enter the creator's email address.", // unworded
  "founder.invite.err.email.invalid": "Enter a valid email address.", // server message
  "founder.invite.err.note.long": "Keep the note to {max} characters.", // server message
  "founder.invite.empty.title": "Create an offer before inviting a creator.", // spec
  "founder.invite.empty.body": "An invite carries the terms of one offer.", // unworded
  "founder.invite.empty.action": "Create an offer", // spec
  "founder.invite.loading": "Loading your offer…", // spec
  "founder.invite.created": "Invite created. We're still checking email delivery.", // spec (delivery pending)
  "founder.invite.sent": "Invite sent to {email}.", // spec
  "founder.invite.failed": "Invite created, but the email wasn't sent.", // spec
  "founder.invite.failed.action": "Send again", // spec
  "founder.invite.duplicate": "An invite already exists for this email.", // spec
  "founder.invite.duplicate.action": "View invite", // spec
  "founder.invite.nocapacity": "This pass has no available deal capacity.", // spec
  "founder.invite.nocapacity.action": "View passes", // spec
  "founder.invite.error": "We couldn't send the invite. Your details are still here.", // spec
  "founder.invite.error.action": "Try again", // spec
  "founder.invite.denied": "You can't send invites for this offer.", // spec
  "founder.invite.denied.action": "Go to your offers", // spec
  "founder.invite.offline": "Reconnect to send the invite.", // spec

  "founder.invites.title": "Invites", // unworded
  "founder.invites.empty": "No invites yet.", // unworded
  "founder.invites.sent_count": "Sent {n} of {max}", // unworded
  "founder.invites.expires": "Expires {date}", // unworded
  "founder.invites.expired_on": "Expired {date}", // unworded
  "founder.invites.status.pending": "Waiting for the creator", // unworded
  "founder.invites.status.accepted": "Invite accepted", // spec
  "founder.invites.status.declined": "Declined by the creator", // unworded
  "founder.invites.status.revoked": "Invite cancelled", // spec
  "founder.invites.status.expired": "Invite expired", // spec
  "founder.invites.link.title": "Private link", // unworded
  "founder.invites.link.body": "Anyone with this link can read the terms. Only the invited email can accept. Share it only with the creator.", // unworded
  "founder.invites.link.copy": "Copy link", // unworded
  "founder.invites.link.copied": "Copied", // unworded
  "founder.invites.resend": "Send again", // spec
  "founder.invites.resend.done": "Sent again.", // unworded
  "founder.invites.resend.limit": "This invite has been sent the most times it can be.", // unworded
  "founder.invites.revoke": "Cancel invite", // unworded
  "founder.invites.revoke.title": "Cancel this invite?", // unworded
  "founder.invites.revoke.body": "The link stops working at once. The creator can't accept it. We keep a record that you cancelled it.", // unworded
  "founder.invites.revoke.confirm": "Cancel invite", // unworded
  "founder.invites.revoke.keep": "Keep invite", // unworded
  "founder.invites.revoked": "Invite cancelled.", // unworded
  "founder.invites.view_deal": "View deal", // spec
  "founder.invites.back": "Back to offer", // spec
  "founder.invites.error": "We couldn't update the invite. Try again.", // unworded
  "founder.invites.delivery.sent": "Email sent.", // unworded: handed to the sender, not "read" or "delivered"
  "founder.invites.delivery.pending": "We're still checking email delivery.", // unworded
  "founder.invites.delivery.not_sent": "The email wasn't sent. The address can't receive invitations.", // unworded
  "founder.invite.not_live.title": "This offer can't take invites right now", // unworded
  "founder.invite.not_live.body": "An invite needs a live offer with a spot open. Check the offer, then come back.", // unworded
  "founder.invite.load_failed.title": "We couldn't open this page", // unworded
  "founder.invite.load_failed.body": "This is on our side. Try again in a moment.", // unworded
  "founder.invite.promo": "Promo code for this creator", // unworded: only asked for when the offer uses promo codes
  "founder.invite.promo.helper": "Create the code first, then enter it here. Each creator gets their own.", // unworded
  "founder.invite.promo.required": "This offer uses a promo code for each creator. Enter the one you created for this creator.", // unworded
  "founder.invite.summary.make": "Deliverables", // unworded
  "founder.invite.summary.deliverables": "{n} deliverables", // unworded
  "founder.invite.summary.deliverables.one": "1 deliverable", // unworded
  "founder.invite.summary.rights.none": "The founder gets no usage rights.", // unworded
  "founder.invite.summary.rights.organic_repost": "You can repost the content on your own accounts.", // unworded
  "founder.invite.summary.rights.paid_ads": "You can run the content as ads for {days} days.", // unworded
  "founder.invite.summary.rights.spark_code": "You can ask the creator for a TikTok Spark code.", // unworded
  "founder.invite.summary.rights.cross_post": "You can cross-post the content.", // unworded
  "founder.invite.summary.rights.collab_post": "You can ask the creator to publish it as a collab post.", // unworded
  "founder.invite.summary.payment": "The creator sees the payment schedule on their own screen.", // unworded
} as const;

export type InvitesCopyKey = keyof typeof INVITES_COPY;
