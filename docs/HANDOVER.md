# Handover

## frontend/rebook (B7.5)

- Requirement: F-20 / US-14 rebook, FES-001 §17.9. Added founder route `/founder/deals/[dealId]/rebook` and creator invitation route `/creator/invitations/[inviteId]`.
- Founder sample starts from a prior deal, shows a pre-assigned creator, prior terms and a carried sample learning note, and lets the founder edit deliverable count, date and integer-cent pay before inviting. It states the invitation is private and free.
- Creator sample sees the fresh terms and can accept or decline; decline copy states no reliability event is logged. The sample screens do not exchange private terms through browser storage. Founder and creator decisions are in-memory demonstrations only; they are not durable deal state or delivery.
- OQ-46 remains open and is explicitly marked as blocking in the PR: it does not define which offer is cloned or how rebooks interact with offer slots. The backend must resolve this before durable deal creation. The sample UI does not assume a data-model answer.
- Needs another lane: Backend for completed-deal eligibility, removed/disputed creator guards, term cloning and draft creation, private invitation delivery, audited accept/decline transitions, cancellation reason, and durable note/invitation persistence. QA for transition, authorization and reliability-event tests.
