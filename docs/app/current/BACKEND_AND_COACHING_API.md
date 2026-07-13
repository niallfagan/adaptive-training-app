# Backend and coaching API

**Status: Current — Normative**

Cloud Functions exposes bearer-authenticated routes for coaching context, exercise-library status, bounded exercise-library retrieval, planned-workout creation, and Planned-workout revision. The server maps the credential to one configured UID; callers cannot select another account.

Coaching context combines current readiness, resolved location/equipment, program state, active workouts, and bounded closed history. Catalog reads support pagination/ID selection and canonical checks. Writes validate authentication, JSON/envelope shape, explicit authorization, canonical ID/name pairing, equipment, block/load/rest semantics, status and plan version, then execute atomically. Reused import IDs with identical payloads are idempotent; conflicting payloads fail.

Create makes one new Planned workout. Revise fully replaces only the mutable plan of an existing Planned workout and increments/version-checks the plan. Backend owns runtime acceptance, transactions, timestamps, and stored shape. GPT owns coaching judgment, user presentation, explicit authorization, and public payload construction under [GPT-002](../../gpt/current/actions/GPT-002_WORKOUT_WRITE_AND_EXPORT_CONTRACT.md). Errors use stable status/code/message/details responses; unexpected failures do not expose secrets.
