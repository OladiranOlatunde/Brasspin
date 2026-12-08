// Receipt copy (FES-001 17.5, PRD US-12). Every string is generic: names, dates, counts and money come from the receipt.
// Keys tagged "unworded" are strings the spec implies but does not word.
export const RECEIPT_COPY = {
  "rc.title": "Receipt",
  "rc.sample": "Sample receipt. Nothing here is a deal record.", // unworded
  "rc.offer": "Offer",
  "rc.creator": "Creator",
  "rc.creator.unnamed": "The creator", // unworded: the creator has not opted in to being named
  "rc.founder": "Founder",
  "rc.deal.completed": "Deal completed {date}", // unworded
  "rc.deliverables": "Approved deliverables",
  "rc.deliverables.count": "{approved} of {total} approved", // unworded
  "rc.results": "Results",
  "rc.views": "Views",
  "rc.clicks": "Outbound clicks",
  "rc.signups": "Verified signups",
  "rc.customers": "Paid customers",
  "rc.revenue": "Net revenue",
  "rc.source.link_page": "Link page · lower bound",
  "rc.source.pixel": "Pixel",
  "rc.source.server_event": "Server event",
  "rc.source.stripe": "Stripe",
  "rc.source.youtube_api": "YouTube API",
  "rc.source.creator_reported": "Reported by creator",
  "rc.results.none": "No results are recorded on this receipt.", // unworded
  "rc.attrib": "Results counted from the link page and verified sources. Some browsers limit tracking, so real results can be higher.",
  "rc.window": "Attribution window: {days} days.", // unworded
  "rc.payment.record": "Payment record",
  "rc.paid.date": "Marked as paid {date}", // unworded
  "rc.timeliness.on": "Payment was marked within the agreed time.", // unworded
  "rc.timeliness.late": "Payment was marked after the agreed time.", // unworded
  "rc.amount": "Amount marked",
  "rc.amount.private": "Exact spend is hidden because the founder has not allowed public spend visibility.",
  "rc.confirmed": "Confirmed by {creator} on {date}",
  "rc.confirmed.unnamed": "Confirmed by the creator on {date}", // unworded
  "rc.hash": "Receipt {hash}",
  "rc.limit": "This receipt hasn't changed since it was issued. It doesn't prove every claim behind it.",
  "rc.footer": "Recorded on {brand}",
  // ---- sharing
  "rc.share.privacy": "Privacy and sharing",
  "rc.share.public": "Show this on my profile",
  "rc.share.search": "Let search engines list this receipt", // unworded: PRD US-12 "allow search engines"
  "rc.visibility.spend": "Allow exact spend to show on the public receipt",
  "rc.share.hide": "Hide amounts",
  "rc.share.hide.help": "The image you download won't show money figures. Your public link follows your receipt's spend setting.",
  "rc.share.title": "Share this receipt",
  "rc.share.copy": "Copy link",
  "rc.share.image": "Download image",
  "rc.share.x": "Post to X",
  "rc.share.linkedin": "Post to LinkedIn",
  "rc.share.link.copied": "Receipt link copied.",
  "rc.share.link.failed": "We couldn't copy the link.", // unworded
  "rc.share.image.saved": "Receipt image downloaded.",
  "rc.share.post.creator": "Got paid by {startup} for {n} approved deliverables. Receipt: {url}",
  "rc.share.post.founder": "{creator} brought {n} verified signups. Receipt: {url}",
  "rc.share.post.generic": "A completed deal with {startup}. Receipt: {url}", // unworded
  "rc.private": "This receipt is private until the creator chooses to show it on their profile.",
  "rc.public.on": "This receipt is public at {path}.", // unworded
  "rc.toggle.saved": "Saved.", // unworded
  "rc.toggle.error": "We couldn't save that. Try again.", // unworded
  "rc.toggle.forbidden": "Only the {party} can change this.", // unworded
  "rc.party.creator": "creator",
  "rc.party.founder": "founder",
  // ---- feedback
  "rc.feedback.title": "Share feedback",
  "rc.feedback.helper": "Optional. Your answers are yes or no only; there are no stars or written reviews.",
  "rc.feedback.delivered": "Delivered on time",
  "rc.feedback.easy": "Easy to work with",
  "rc.feedback.rebook": "Would rebook",
  "rc.feedback.paid": "Paid on time",
  "rc.feedback.clear": "Clear brief",
  "rc.feedback.again": "Would work together again",
  "rc.feedback.yes": "Yes",
  "rc.feedback.no": "No",
  "rc.feedback.saved": "Saved.", // unworded
  "rc.feedback.error": "We couldn't save that answer. Try again.", // unworded
  "rc.public.feedback": "Feedback counts",
  "rc.public.feedback.count": "{yes} of {total} said yes to working together again.", // unworded
  "rc.cta.rebook": "Work with {creator} again",
  "rc.cta.results": "Back to results",
  // ---- states
  "rc.loading": "Loading your receipt…",
  "rc.none.title": "No receipt for this deal",
  "rc.none.unacknowledged": "The creator did not acknowledge the statement in time, so no receipt is issued. A receipt is issued only when the creator acknowledges.", // unworded, founder ruling 7 Dec 2026
  "rc.none.disputed": "This deal is in dispute. A receipt can be issued when the dispute is resolved.", // unworded
  "rc.none.not_settled": "A receipt appears after the creator acknowledges the statement.", // unworded
  "rc.none.action": "Back to your deals", // unworded
  "rc.error.title": "We couldn't load this receipt", // unworded
  "rc.error.body": "This is on our side. Try again in a moment.", // unworded
  "rc.error.action": "Try again",
  "rc.permission.signed_out": "Sign in to see this receipt.", // unworded
  "rc.permission.signed_out.action": "Sign in",
  "rc.permission.not_yours": "We can't show you this receipt.", // unworded
  "rc.notfound.title": "This receipt isn't available", // unworded
  "rc.notfound.body": "The link may be wrong, or the receipt isn't public.", // unworded: one answer for unknown and not public
  "rc.withdrawn": "This receipt was withdrawn.", // PRD US-12
  "rc.offline": "You're offline. Reconnect to change sharing or answer feedback.", // unworded
} as const;
