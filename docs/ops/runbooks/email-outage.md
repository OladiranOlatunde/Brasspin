# email outage

PRD 10.16 — proposed operator procedure, not a verified live capability.

## Response
Check provider status, DNS, quota, bounce and outbox backlog. Suppress complained addresses. Resume idempotent delivery after recovery; verify critical flows and no duplicate sends.

## Closure
Record incident UTC times, impact, evidence, operator, recovery checks and follow-up owner. Escalate to founder if integrity or personal data is affected. Do not log credentials or personal data. Needs another lane: confirm actual endpoint and operator tooling before live use.
