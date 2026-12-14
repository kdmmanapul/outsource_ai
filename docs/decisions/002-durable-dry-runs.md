# ADR 002: durable dry runs before provider dispatch

Accepted 2026-12-13. Supersedes ADR 001's worker deferral and TypeScript selection.

Persist sequence jobs and attempt history in the existing database. Share organization locks with operator controls. A dedicated worker login inherits a group with execution privileges only for two narrow functions; avoid broad service-role keys or administrator credentials. Alternative: vendor-only workflow state. Rejected because cancellation/recovery would depend on a cloud service not yet configured.

The first workload performs scheduling simulations only. There is no external side effect between claim and completion. Future email requires an outbox, budget reservations and provider reconciliation; these guarantees must not be generalized to live dispatch.

Provide native one-off execution and a pinned Trigger.dev 4.9.7 task. No cron/deployment activates automatically. Native execution is the low-cost option while cloud entitlement is unknown. Cloud operation remains unverified. SDK/build/CLI are pinned together. Trigger's `tsconfck` dependency requires TypeScript 5.x, so select 5.9.3, which also satisfies the Next lint chain. ESLint 9's existing support limitation remains documented in ADR 001.

Use local calendar offsets, same-day whole-hour windows and UTC campaign caps. Never compress delays after downtime. Pausing invalidates leases; re-enabling policy does not revive cancelled sequences. Every step requires its own reviewed message. Hosted multi-connection testing remains a release gate.
