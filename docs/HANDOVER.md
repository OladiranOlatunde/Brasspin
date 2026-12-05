# Handover

## frontend/dispute-ui (B2)

- Added founder and creator dispute resolution views following ADR-010 and ADR-027.
- Creator resolution exits to `completed` and records creator-confirmed receipt; founder resolution exits to `completed_unacknowledged` and clearly labels the outcome unconfirmed. Each sample receipt displays actor, date, outcome, amount, and retained dispute count.
- UI states explicitly that Brasspin does not mediate or hold money. Receipt preview is labelled sample pending Backend signing.
- Sample UI only; role-specific transitions are local state and cannot be synchronized or persisted between parties.
- Needs another lane: Backend state-machine/API implementation, signed durable receipt, authorization and audit trail; QA UI tests (tests/ is outside this lane).
