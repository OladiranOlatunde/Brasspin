// Founder dashboard copy. Interim home: the frontend lane cannot write src/content.
// FES-001 sections 12.4 and 14.4 word only "Share your offer" and the fallback line about an email; the rest is "unworded".
export const FOUNDER_COPY = {
  "fd.post": "Post an offer", // unworded here; same label as the empty-state action
  "fd.offers.title": "Your offers", // unworded

  "fd.task.applicants.one": "1 new application", // unworded
  "fd.task.applicants.many": "{n} new applications", // unworded
  "fd.task.applicants.detail": "For {offer}. Unanswered ones close on their own after {days} days.", // unworded
  "fd.task.applicants.action": "Review applications", // unworded
  "fd.task.pay.title": "Pay {creator} and mark it paid", // unworded
  "fd.task.pay.detail": "{pay} is due to {creator}. You pay them directly, then mark it paid here.", // unworded
  "fd.task.pay.action": "Open statement", // unworded
  "fd.task.review.title": "Review {creator}'s results", // unworded
  "fd.task.review.detail": "Check what they reported before the statement is issued.", // unworded
  "fd.task.review.action": "Review results", // unworded
  "fd.task.draft.title": "Finish your offer", // FES-001 section 14.6
  "fd.task.draft.detail": "{offer} is saved as a draft.", // unworded
  "fd.task.draft.action": "Continue", // unworded
  "fd.task.share.title": "Share your offer", // FES-001 section 14.4 F-6
  "fd.task.share.detail": "{offer} has {n} spots left. We'll email you when someone applies.", // second sentence is FES-001's fallback line
  "fd.task.share.action": "View offer page", // unworded

  "fd.quiet.spots": "Your offers have {n} spots left.", // unworded, after FES-001 section 12.4's example
  "fd.quiet.none": "Post an offer when you're ready.", // unworded

  "fd.offer.draft": "Draft", // unworded
  "fd.offer.pending_payment": "Waiting for payment", // unworded
  "fd.offer.live": "Live", // unworded
  "fd.offer.paused": "Paused", // unworded
  "fd.offer.filled": "Full", // unworded
  "fd.offer.expired": "Ended", // unworded
  "fd.offer.closed": "Closed", // unworded
  "fd.offer.until": "Listed until {date}", // unworded
} as const;

export type FounderCopyKey = keyof typeof FOUNDER_COPY;
