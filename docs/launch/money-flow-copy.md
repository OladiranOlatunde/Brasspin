# Statement, mark-paid, dispute and receipt copy (current, 7 December 2026)

Proposed copy for Frontend. Rulings: no receipt for silence, no correction of a mark-paid, disputes by email (founder rulings of 7 Dec). Brasspin does not hold or move the money.

## Statement
- **Title:** "Statement for {deal}"
- **Lines:** Base fee · Bonus (provisional until the window closes) · Total: {amount}
- **Under the total:** "You pay {creator} directly. We record that you did."
- **Provisional bonus:** "Bonus reached: {amount} (provisional)"

## Mark paid (founder)
- **Button:** "Mark as paid"
- **Fields:** Method (PayPal, Wise, bank, Stripe, other) · Reference (required, up to 100 characters) · Amount
- **Review step before sending:** "Marked paid: ${paid}. Statement total: ${total}." then "Type the amount again to confirm." then "Send"
- **After sending:** "Marked as paid. {creator} has 7 days to confirm."
- **Note under the form:** "You cannot edit this afterwards. If the amount is wrong, the creator can open a dispute and you can settle it with them."

## Creator sees
- "Marked paid: ${paid}. Statement total: ${total}." *(shown exactly like this, with no sum of several payments)*
- **Buttons:** "Yes, I was paid" and "I was not paid"
- **Reminder:** "{founder} marked this paid {n} days ago. Please confirm or tell us if something is wrong. {days_left} days left."

## Dispute (creator)
- **Reasons:** "I did not receive it" · "The amount is wrong" · "Something else"
- **Note:** "Tell us what happened (up to 300 characters)."
- **After sending:** "Dispute opened. {founder} has been told. You can settle it together. Need help? Email hello@Brasspin.co."
- **Founder sees:** "{creator} says the payment was not received (or: the amount is wrong). Settle it with them, then mark it resolved. We do not hold the money and cannot move it. Need help? Email hello@Brasspin.co."
- **Resolved by creator:** "Resolved. The deal is complete." **Resolved by founder:** "Marked resolved. The deal is complete without {creator}'s confirmation."

## Silence (no confirmation after 7 days)
- **Both people:** "{creator} did not respond within 7 days, so this deal is complete without confirmation. No receipt is issued for a deal nobody confirmed."
- **Nudge, day 5:** "{creator}, {founder} says they paid you. Confirm so you get your receipt."

## Receipt
- **Issued** when the creator confirms, or when a dispute is resolved.
- **Heading:** "Receipt for {deal}" · parties, dates, approved deliverables, total, method, terms hash.
- **Visibility line:** "This receipt is private. Only you and {other} can see it. You can make it public."
- **Never show:** payment reference, email addresses, or handles that were not made public.
