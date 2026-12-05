# Handover

## frontend/receipts (B7.4)

- Added creator/founder private receipt routes and public `/r/[id]` route. The public route hides the receipt unless the sample publication state is selected and is always noindex.
- Receipt card contains parties, dates, approved deliverables, views/clicks/signups/customers/revenue, source labels, payment timeliness, amount visibility, confirmation, short hash and the limitation copy.
- Creator public toggle and founder spend toggle default off; image hide-amount setting defaults off in private creator view and on for public sharing. Share tools include copy link, SVG image download, X and LinkedIn links. Feedback is yes/no only; public count appears only on the public receipt sample.
- All values are sample/local UI state; there is no API, signed hash, persistence, public consent enforcement or founder/creator synchronization.
- Needs another lane: Backend receipt reads, signing, privacy permissions, aggregates and persisted feedback; QA image/privacy/share tests (tests/ outside this lane). Rebook page is in the next B7 task.
