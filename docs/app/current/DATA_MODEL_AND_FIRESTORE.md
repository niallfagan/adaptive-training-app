# Data model and Firestore

**Status: Current — Reference**

`firestore.rules`, `firestore.indexes.json`, current TypeScript contracts, shared validators, and backend services are implementation authority. `firebase-blueprint.json` is provisional and stale where it conflicts with them.

## Current user-scoped paths

| Path | Purpose |
|---|---|
| `users/{uid}` | Profile, timezone, units, account metadata |
| `users/{uid}/exercises/{exerciseId}` | Runtime canonical exercise projection |
| `users/{uid}/exerciseAlternatives/{alternativeId}` | Runtime alternative mapping projection |
| `users/{uid}/readiness/{readinessId}` | Daily readiness record |
| `users/{uid}/trainingLocations/{locationId}` | Location equipment and load capabilities |
| `users/{uid}/settings/training` | Default training location |
| `users/{uid}/programState/{stateId}` | Current program-state records |
| `users/{uid}/workouts/{workoutId}` | Workout root and lifecycle/snapshots |
| `.../workouts/{workoutId}/blocks/{blockId}` | Schema-4 ordered block prescription, runtime state, and result |
| `.../workouts/{workoutId}/exercises/{workoutExerciseId}` | Ordered exercise prescription/snapshot |
| `.../exercises/{workoutExerciseId}/sets/{setId}` | Planned/actual set log |
| `users/{uid}/workoutImports/{requestId}` | Create idempotency receipt |

Revision receipts are backend-owned records used by the revision service. Exact deployed paths should be confirmed from the service before operational use.

Exercises and alternatives are **not** documented as shared top-level Firestore catalog collections: current rules place their runtime projections under `users/{uid}`. Repository catalog JSON is separate from Firestore runtime placement.

## Ownership and authorization

Client rules require the authenticated UID to match the path and the current verified owner identity. The Function uses Admin SDK access but binds every request to one configured `AUTHORIZED_USER_UID`. This is single-user authorization, not a finished multi-tenant model.

## Readiness and locations

Readiness uses a local `YYYY-MM-DD` identity/date plus implemented scales, time, notes, timestamps, and optional location snapshot fields. Training locations store canonical equipment IDs and structured load capabilities. Training settings identify the default location. Current-day readiness selection takes precedence in coaching context.

## Workout root

Important fields include workout identity/name/date/type/status; lifecycle timestamps; readiness link; training-location/equipment/load-capability snapshots; session RPE/feedback/notes; coach summary; warm-up/cooldown; source/schema version; creation/update timestamps; and backend `planVersion` where present.

`isTestWorkout` is optional persisted boolean metadata. Only explicit boolean `true` identifies a test workout; missing or `false` means non-test. Firestore rejects a present null or non-boolean value. The owner-only loader assigns `true`; it is not part of the pasted workout payload, and existing workouts require no migration. Schema-4 loader insertion initializes a Planned root and nested block/exercise/set documents in one batch with the matching import receipt; the operation count includes every document in that batch.

Stored frontend types tolerate historical nullable warm-up/cooldown values. Current GPT create/revise validation requires non-empty strings.

## Workout exercises and sets

Exercise records snapshot canonical ID/name, global/block order, block label/type, targets, technique/session coaching, independent rest fields, next-session adjustment, and substitution provenance. Set logs record target-derived Pending rows and actual values, completion status, notes, and timestamps.

These snapshots intentionally preserve historical meaning if catalog names, equipment, location configuration, or coaching defaults later change.

Schema 4.0 uses nested `blocks/{blockId}/exercises/{exerciseId}/sets/{setId}` descendants and workout-level `protocolAttempts/{attemptId}` runtime evidence. It stores block and fixed set protocol prescriptions separately from backend-owned attempts, active clock claims, and result summaries. Attempts retain explicit manual unit outcomes and the last confirmed position. Every attempt state remains owned by an explicitly marked test workout for cleanup purposes; cleanup deletes and verifies attempts before removing the parent because Firestore does not cascade subcollection deletion. Results retain a frozen elapsed/phase/position boundary, `Recorded`/`Missed`/`Skipped`/`Unrecorded` subordinate outcomes, selected numeric exercise actuals, an optional result-level protocol note, and protocol-specific AMRAP round-count or ForTime finish aggregates. `exerciseNotes` remains stored once on the exercise; protocol actuals and schema-4 sets contain no generic prose field. Schema 3.0 retains the direct workout/exercise/set paths above. See [structured workout protocols](STRUCTURED_WORKOUT_PROTOCOLS.md) for the protocol vocabulary, lifecycle, compatibility, and ownership rules.

## Status and plan version

Statuses are Planned, In Progress, Completed, and Cancelled. Browser rules constrain schema-3 writes and immutable fields. The only direct schema-4 creation path is the owner-only, explicitly marked Planned test-workout batch; all schema-4 execution and lifecycle mutation remains callable-only. GPT create initializes Planned with plan version 1. GPT revision requires exact `expectedPlanVersion`, fully replaces only a Planned plan within its schema, and increments the version transactionally.

## Canonical identity and validation

The backend shared validator loads active user-scoped exercise records and cross-checks exact `exerciseId`/`exerciseName`. Firestore rules validate permitted shapes/fields but do not perform a cross-document canonical pair lookup. GPT checks live equipment feasibility; the backend snapshots location context but does not currently perform full `requiredEquipmentIds` compatibility enforcement.

## Timestamps and denormalization

Client-rule timestamp invariants use `request.time` where defined. Backend writes use server-generated timestamps. Schema-4 countdown/stopwatch state is derived from persisted attempt timestamps and accumulated pause duration rather than client decrement state. Denormalized names, location identity, equipment IDs, load capabilities, and set targets are deliberate snapshots rather than normalization errors.

## Indexes

Two collection-scoped workout indexes support `workoutStatus` with ascending and descending `workoutDate`. Test-workout cleanup uses Firestore's automatic single-field index for `isTestWorkout == true`; no new composite index is required. Any query change requiring a new composite index must update and deploy `firestore.indexes.json` separately.

## `firebase-blueprint.json`

Retain provisionally, but treat as non-authoritative. It contains legacy exercise fields and omits current location, snapshot, rest, catalog-version, and plan-version details. Correction or retirement requires a separate reviewed cleanup decision.
