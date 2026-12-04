# rollback deploy

PRD 10.16 — proposed operator procedure, not a verified live capability.

## Response
Stop rollout, identify last healthy release, assess migration compatibility and restore previous application version only if compatible. Never reverse destructive migrations blindly. Run health, auth and tracking smoke; reconcile events.

## Closure
Record incident UTC times, impact, evidence, operator, recovery checks and follow-up owner. Escalate to founder if integrity or personal data is affected. Do not log credentials or personal data. Needs another lane: confirm actual endpoint and operator tooling before live use.
