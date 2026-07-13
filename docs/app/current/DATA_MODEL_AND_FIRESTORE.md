# Data model and Firestore

**Status: Current — Reference**

User-scoped collections include profile/settings, readiness, training locations, workouts, workout imports, and program state. Workouts own exercise and set-log subcollections. Shared/runtime catalog collections provide exercises, aliases/alternatives, equipment, and catalog state. Exact deployed paths and permissions are governed by `firestore.rules`; composite workout-status/date queries are declared in `firestore.indexes.json`.

Readiness IDs/dates are local `YYYY-MM-DD`. Workouts store status, lifecycle timestamps, `planVersion`, readiness link, location/equipment/capability snapshots, coaching text, and schema/source data. Exercises preserve canonical ID/name snapshots, order/block fields, independent rest fields, prescription tuples, and substitutions. Server timestamps and transactional checks protect lifecycle and idempotency.

The system is single-user in authorization design, though data is nested under `users/{uid}`. Denormalized names/equipment are intentional historical snapshots. `firebase-blueprint.json` remains provisional and non-authoritative: its metadata still identifies an earlier scaffold and must be reconciled against current types, rules, validators, and indexes before reliance.
