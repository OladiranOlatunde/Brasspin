// Statement, mark paid, acknowledge and dispute (PRD US-10, US-11; founder rulings of 7 Dec 2026, items 1, 2 and 11).
// {brand} is filled from BRAND.name. Strings the PRD or a ruling words are tagged "ruling"; the rest are "unworded".
// No string says the platform holds, moves or decides money: the founder pays the creator directly.
export const PAYMENT_HANDSHAKE_COPY = {
  // ---- shared
  "ph.sample": "Sample statement. Nothing you press here is saved or sent.", // unworded
  "ph.loading": "Loading the statement…", // unworded
  "ph.title": "Statement for {startup}", // unworded
  "ph.title.generic": "Statement", // unworded
  "ph.trust": "Payment happens directly between you and the creator. {brand} records the status and does not hold funds.", // PRD US-11
  "ph.offline": "You're offline. Reconnect to continue.", // unworded
  "ph.error.title": "We couldn't load this statement", // unworded
  "ph.error.body": "This is on our side. Try again in a moment.", // unworded
  "ph.error.action": "Try again", // unworded
  "ph.permission.title": "You don't have access to this deal", // unworded
  "ph.permission.body": "Sign in with the account that is part of this deal.", // unworded
  "ph.expired.title": "Your session ended", // unworded
  "ph.expired.body": "Sign in again to see this statement. Nothing you typed was sent.", // unworded
  "ph.expired.action": "Sign in", // unworded
  "ph.changed": "This deal changed while you were looking at it. We've loaded the latest.", // unworded
  "ph.action.error": "We couldn't do that. Nothing was changed. Try again.", // unworded
  "ph.action.invalid": "Check the highlighted fields and try again.", // unworded
  "ph.action.rate_limited": "Too many attempts. Try again in {seconds} seconds.", // unworded
  "ph.action.rate_limited.generic": "Too many attempts. Wait a moment, then try again.", // unworded
  "ph.load.rate_limited": "Too many attempts. Try again in {seconds} seconds.", // unworded
  "ph.load.rate_limited.generic": "Too many attempts. Wait a moment, then try again.", // unworded
  "ph.help": "Need help? Email {email}.", // ruling 11
  // ---- statement
  "ph.statement.empty.title": "No statement yet", // unworded
  "ph.statement.empty.body": "The statement is issued when the measurement window closes. You'll both see the same one.", // PRD US-10
  "ph.statement.version": "Version {version} · Issued {date}", // unworded
  "ph.statement.status.awaiting": "Awaiting creator acknowledgement", // unworded
  "ph.statement.status.acknowledged": "Acknowledged", // unworded
  "ph.statement.status.complete": "Complete", // unworded
  "ph.statement.lines": "Itemised statement", // unworded
  "ph.statement.total": "Total due", // unworded
  "ph.statement.history": "Version history", // unworded
  "ph.statement.history.item": "Version {version} · {date} · {total}", // unworded
  "ph.statement.reason": "Founder's reason: {reason}", // unworded
  "ph.statement.new_version": "The founder issued a new version. Review it and acknowledge it when it matches your records.", // PRD US-11
  "ph.statement.ack.title": "Your acknowledgement", // unworded
  "ph.statement.ack.body": "You acknowledge the statement by confirming you received the payment for it.", // PRD US-11
  "ph.statement.ack.pending": "Nothing to do yet. When the founder marks this as paid, you confirm you received it.", // unworded
  "ph.statement.ack.cta": "Go to payment", // unworded
  "ph.statement.ack.done": "You acknowledged version {version}.", // unworded
  "ph.statement.revise.title": "Revise statement", // PRD US-11
  "ph.statement.revise.body": "You can issue a new version until the creator acknowledges. Each version stays in the history.", // PRD US-11
  "ph.statement.revise.closed": "The creator has acknowledged this statement. Revisions are closed.", // unworded
  "ph.statement.revise.reason": "Reason for revision", // PRD US-11
  "ph.statement.revise.adjustment": "Adjustment (USD, use a minus sign to reduce)", // unworded
  "ph.statement.revise.cta": "Issue revised version", // unworded
  "ph.statement.revise.err": "Give a reason of up to {max} characters and a valid amount.", // unworded
  "ph.statement.pay.link": "Go to payment", // unworded
  // ---- mark paid (founder)
  "ph.mark.title": "Mark as paid", // unworded
  "ph.mark.helper": "Pay {creator} the way you agreed, outside {brand}, then record it here.", // unworded
  "ph.method": "Payment method", // unworded
  "ph.method.bank": "Bank transfer", // unworded
  "ph.method.PayPal": "PayPal", // unworded
  "ph.method.Wise": "Wise", // unworded
  "ph.method.Stripe": "Stripe", // unworded
  "ph.method.other": "Other", // unworded
  "ph.reference": "Payment reference", // unworded
  "ph.reference.help": "A transfer reference or a note you can both recognise. Up to {max} characters.", // unworded
  "ph.confirm.external": "I paid {creator} outside {brand}.", // unworded
  "ph.amount.marked": "Amount marked", // unworded
  "ph.currency": "Amount paid (USD)", // unworded
  "ph.review": "Review", // unworded
  "ph.review.title": "Check the amount before you submit", // ruling 2
  "ph.marked": "Marked paid: {marked}. Statement total: {total}.", // ruling 2, exact
  "ph.review.type": "Type the amount you paid to confirm", // ruling 2
  "ph.review.match": "The amount you typed doesn't match {marked}. Check it, or go back and change the amount.", // ruling 2
  "ph.review.back": "Back", // unworded
  "ph.review.submit": "Mark as paid", // unworded
  "ph.review.note": "A wrong amount can't be corrected after you submit. The creator can dispute it.", // ruling 2
  "ph.err.form": "Enter a reference and a positive amount, and confirm you paid.", // unworded
  "ph.err.reference": "Use between 1 and {max} characters.", // unworded
  "ph.err.amount": "Enter a dollar amount, for example 750.00.", // unworded
  "ph.sent.founder": "Marked as paid. We've told {creator}.", // unworded
  "ph.sent.detail": "{amount} marked using {method}. Reference: {reference}", // unworded
  "ph.sent.detail.no-reference": "{amount} marked using {method}.", // unworded
  "ph.waiting.founder": "Waiting for {creator} to confirm they received it.", // unworded
  // ---- acknowledge and dispute (creator)
  "ph.sent.creator": "{startup} marked this as paid on {date}. Check your account, then confirm.", // unworded
  "ph.sent.creator.generic": "The founder marked this as paid. Check your account, then confirm.", // unworded
  "ph.creator.waiting": "The founder hasn't marked this as paid yet.", // unworded
  "ph.window": "You have until {date} to confirm or report a problem.", // PRD US-11
  "ph.cta.creator": "I received it", // unworded
  "ph.problem": "There's a problem", // unworded
  "ph.dispute.title": "Report a problem", // unworded
  "ph.dispute.reason": "What is the problem?", // unworded
  "ph.dispute.reason.not_received": "I have not received the payment", // unworded
  "ph.dispute.reason.wrong_amount": "The amount does not match", // unworded
  "ph.dispute.reason.other": "Something else", // unworded
  "ph.dispute.note": "Add a note (optional)", // unworded
  "ph.dispute.note.helper": "Only you and the founder see this. Up to {max} characters.", // unworded
  "ph.dispute.cta": "Report a problem", // unworded
  "ph.dispute.cancel": "Cancel", // unworded
  "ph.dispute.err.reason": "Choose a reason to report a problem.", // unworded
  "ph.dispute.err.note": "Keep the note to {max} characters.", // unworded
  "ph.dispute.notice": "A problem was reported. {brand} doesn't decide who is right, so please resolve it directly. We'll record the result.", // PRD R9
  "ph.dispute.details": "Dispute details", // unworded
  "ph.dispute.opened": "Reported on {date}", // unworded
  "ph.dispute.nonote": "No note was added.", // unworded
  "ph.dispute.resolve.title": "Record the outcome", // unworded
  "ph.dispute.resolve.creator": "Recording this says you were paid. The deal completes and a receipt is issued.", // PRD R9, R26
  "ph.dispute.resolve.founder": "Recording this closes the deal as completed, unacknowledged. No receipt is issued.", // PRD R9, R26
  "ph.dispute.resolve.note": "What was agreed (required)", // unworded
  "ph.dispute.resolve.cta": "Record the outcome", // unworded
  "ph.dispute.resolve.err": "Say what was agreed, in up to {max} characters.", // unworded
  // ---- outcomes
  "ph.settled": "This deal is complete.", // unworded
  "ph.receipt": "View receipt", // unworded
  "ph.receipt.checking": "Checking whether a receipt is ready…", // unworded
  "ph.receipt.unavailable": "Your receipt isn't available yet.", // unworded
  "ph.receipt.error": "We couldn't check whether a receipt is ready. Try again.", // unworded
  "ph.unacknowledged": "The creator did not confirm receipt in time. This is recorded as completed, unacknowledged, and no receipt is issued.", // ruling 1
} as const;

export type PaymentHandshakeCopyKey = keyof typeof PAYMENT_HANDSHAKE_COPY;
