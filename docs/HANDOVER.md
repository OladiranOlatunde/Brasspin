# Handover

## frontend/statements-ui (B1)

- Added founder and creator statement routes under their deal pages.
- Includes itemised lines, total, calculation details, revision history, founder revisions with a required reason and cent-valued adjustment, and creator acknowledgement.
- Founder revision controls close immediately after creator acknowledgement; statement versions remain visible in the session.
- Sample UI only. Backend statement reads/writes, durable versioning, real settlement data, actual due date/payment handshake, and persistence across roles are not implemented here.
- OQ-59 remains undecided; no integrity-correction UI was added.
- Needs another lane: Backend APIs and persistence for statements, revisions, acknowledgements, roles and audit history; QA coverage (tests/ is outside this lane).
