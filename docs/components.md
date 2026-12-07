# Component registry

New components are registered here before use (design review of #119, section 2). One line each: where it lives, what it is for, what it needs.

| Component | Path | Use | Notes |
|---|---|---|---|
| `PassCards` | `src/components/pricing/pass-cards.tsx` | The two pass cards on `/pricing`. Read-only while purchases are closed. | Server component. Takes a `PricingModel` (integer cents) from `pricingModel(PASS_CONFIG)`. Neither card is selected or marked preferred. |
| `pricingModel` | `src/components/pricing/pricing-model.ts` | Pure display figures for the pass cards, from `PassConfig`. | Per-deal figures are illustrations rounded half up; the UI never computes a payable total. |
