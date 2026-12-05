# Handover

## frontend/payment-handshake (B7.3)

- Added founder and creator payment-handshake routes with sample state selection for statement issued, paid marked, partial amount, completed, completed unacknowledged and disputed.
- Founder enters method, reference and amount in USD; amount is converted to integer cents. Creator sees an exact amount mismatch and can acknowledge or choose a dispute reason within the stated seven-day window.
- Copy distinguishes “marked as paid” from creator-confirmed receipt. Completed states link to the receipt screen. Disputed states link to the ADR-010/027 resolution UI.
- Transitions are local sample state only; no email, deadline enforcement, database state or cross-party synchronization occurs in this Frontend PR.
- Needs another lane: Backend payment confirmation/state APIs, email, due-date/window enforcement, audit rows and signed receipt; QA interaction and timing tests (tests/ outside this lane).
