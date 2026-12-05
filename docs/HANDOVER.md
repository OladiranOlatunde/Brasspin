# Handover

## frontend/alert-preferences (B7.7)

- Requirements: US-03 alerts signup / F-07; US-15 edge case allowing founders to unsubscribe from results emails while transactional statement and payment emails continue; FES-001 §17.12.
- Founder `/founder/settings` presents the Day 7/14 results-email toggle separately from always-on deal/account email categories. Creator `/creator/settings/alerts` is linked from `/creator/profile`, uses unchecked-by-default consent and an email field, and explains the double-opt-in requirement.
- Both screens are frontend samples only. They do not call the alert subscription API, save settings, send confirmation mail or persist email addresses. The UI reports that no service action occurred.
- Needs another lane: Backend for account preference storage and update API, creator double-opt-in subscription/confirm/unsubscribe wiring, and durable email preference enforcement in the outbox. QA for consent state, no enumeration, double opt-in, unsubscribe, and preserving transactional email after results opt-out.
