# Backend and coaching API

**Status: Current — Normative**

The `coachingApi` Cloud Function is an Express application exported as a second-generation HTTPS Function. It exposes private, bearer-authenticated reads plus controlled Planned-workout creation and revision for one server-configured user.

The public workout serialization and semantic pre-write contract is [GPT-002](../../gpt/current/actions/GPT-002_WORKOUT_WRITE_AND_EXPORT_CONTRACT.md). This document describes backend behavior and does not duplicate that contract.

## Route inventory

| Method | Path | Operation | Write behavior |
|---|---|---|---|
| GET | `/api/v1/coaching-context` | `getCoachingContext` | Read only |
| GET | `/api/v1/exercise-library/status` | `getExerciseLibraryStatus` | Read only |
| GET | `/api/v1/exercise-library` | `getExerciseLibrary` | Read only |
| POST | `/api/v1/workouts/import` | `createPlannedWorkout` | Creates one Planned workout atomically |
| PUT | `/api/v1/workouts/{workoutId}/plan` | `revisePlannedWorkout` | Fully replaces the plan of one existing Planned workout |

Unsupported methods return `405 METHOD_NOT_ALLOWED`; unmatched paths return `404 NOT_FOUND`.

## Authentication and user binding

All routes require `Authorization: Bearer <token>`. Middleware compares the supplied token with `COACH_API_KEY` using a length check and constant-time character comparison. Missing server configuration produces a safe internal error; missing, malformed, or invalid caller credentials return `401 UNAUTHENTICATED`.

After authentication, the server places the Secret Manager/configured `AUTHORIZED_USER_UID` in request state. Callers cannot supply a UID, email, or profile selector. Firestore Admin SDK operations are therefore constrained by route code and this configured identity rather than browser Firestore rules.

## Coaching context

`GET /api/v1/coaching-context` returns a `schemaVersion: "1.2"` snapshot containing:

- generation time and coverage metadata;
- latest readiness and whether it is current for the user's local date;
- resolved training location and load capabilities;
- latest program state;
- active Planned/In Progress workouts;
- recent Completed/Cancelled workouts;
- nullable future coaching/training-plan state placeholders.

Location resolution prefers today's readiness location. Otherwise it uses the active default training location. A stale readiness record does not override the default. History is bounded to 42 days and 50 closed workouts. Dedicated cycling and Oura-derived state remain deferred.

## Exercise-library status

`GET /api/v1/exercise-library/status` returns schema `1.2`, current catalog version/counts, active-only status, structured-equipment and legacy-field checks, a small canonical sample, user data counts, and training-location summaries. Mixed exercise catalog versions cause an internal error rather than a silently merged response.

## Bounded exercise-library retrieval

`GET /api/v1/exercise-library` supports:

- `limit`: integer 1–50, default 50;
- `cursor`: a current canonical `exerciseId` for pagination;
- `exerciseIds`: comma-separated canonical IDs, maximum 50.

The response contains schema/catalog metadata, exercises, alternatives, pagination state, and generation time. Invalid limits, excessive IDs, or unknown cursors return `400 INVALID_REQUEST`.

## Create request and response

`POST /api/v1/workouts/import` accepts the workout object defined by GPT-002. Important top-level fields include:

- `importRequestId`;
- workout identity/date/type;
- non-empty `coachSummary`, `warmupPlan`, and `cooldownPlan`;
- optional readiness link;
- source;
- ordered blocks and exercises.

The shared validator dispatches legacy schema 3.0 and structured schema 4.0 payloads. It rejects unknown fields, invalid dates/IDs, invalid block cardinality/order, invalid protocol semantics or ownership, invalid load/rest values, missing required coaching text, excessive operations, and noncanonical exercise ID/name pairs. It maps schema 3.0 to workout/exercise/set records and schema 4.0 to workout/block/exercise/set records.

The create transaction:

1. checks the import receipt;
2. returns `already_created` for the same request ID and payload hash;
3. rejects a reused request ID with different content as an idempotency conflict;
4. resolves and snapshots the current location/equipment context;
5. creates one Planned workout with `planVersion: 1`;
6. creates ordered block records when schema 4.0 is selected, plus exercise and Pending set records;
7. writes the completed import receipt.

The response is `201` with `status: "created"` or `200` with `status: "already_created"`, plus `workoutId` and `payloadHash`.

## Revision request and response

`PUT /api/v1/workouts/{workoutId}/plan` accepts:

```json
{
  "revisionRequestId": "stable-id",
  "expectedPlanVersion": 1,
  "workout": { "completeReplacementPayload": true }
}
```

The envelope allows only those three fields. The replacement `workout` passes the same shared workout validator as create.

Revision is a complete plan replacement, not a patch. The transaction requires an existing `Planned` workout and exact `expectedPlanVersion`. It preserves workout identity/lifecycle ownership, replaces planned descendants within the selected schema, refreshes the location snapshot, increments `planVersion`, and writes a revision receipt. Schema-3 and schema-4 plan descendants cannot be mixed. It returns `revised` or idempotent `already_revised`, including request ID, workout ID, payload hash, and resulting plan version.

In Progress, Completed, and Cancelled workouts cannot be revised through this Action. A stale plan version fails rather than overwriting newer work.

## Validation responsibility and equipment boundary

The backend currently loads active canonical exercise IDs and names and enforces exact identity pairing. It does **not** load `requiredEquipmentIds` into the workout validator and therefore does not enforce complete location-equipment feasibility.

- The GPT must check the live selected/default location, equipment, and load capabilities before serialization.
- The backend validates payload structure, canonical identity, lifecycle, idempotency, and plan version.
- Create/revise services snapshot the selected location and its equipment context.
- Snapshotting context is not equivalent to rejecting every equipment-incompatible prescription.

This boundary must remain explicit until backend compatibility enforcement is implemented.

## Error envelope

Expected failures use:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Public-safe summary",
    "details": []
  }
}
```

Relevant codes include `UNAUTHENTICATED`, `UNAUTHORIZED`, `INVALID_REQUEST`, `VALIDATION_ERROR`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, idempotency/plan conflicts, and `INTERNAL_ERROR`. Validation details identify field paths and safe values; unexpected errors are logged server-side and return a generic public message.

## Operational limits and boundaries

- library page/request maximum: 50 exercises;
- recent closed history: 42 days, maximum 50 workouts;
- IDs: allowed characters with maximum length 128 where validated;
- string prescriptions: maximum 4,096 characters where defined;
- create mapping: maximum 500 Firestore operations, including workout and receipt;
- write routes affect Planned strength-workout plans only;
- foreground schema-4 execution uses separate authenticated callable Functions; the coaching API itself does not start, complete, cancel, log sets, modify readiness, edit locations, or manage production deployment.

The public schema-4 prescription contract is defined in GPT-002 and [structured workout protocols](STRUCTURED_WORKOUT_PROTOCOLS.md). Runtime callables claim one active clock, record attempts, pause/resume/cancel/resolve protocols, record or explicitly correct compatible manual-unit status and numeric actuals, save user-owned exercise notes, independently save an optional note on a resolved protocol, and finish workouts transactionally. Stateful calls require the current attempt ID and reject unknown command fields, invalid transitions, incompatible actual fields/units, actuals on skipped/unrecorded units, invalid exercise references, and stale attempts. Paused early finish immediately records `EarlyPartial` without requiring an AMRAP aggregate or review; `AsPrescribed` requires a legitimate terminal plus all required explicit manual/aggregate evidence. The service freezes the derived boundary before resolution. Workout close preserves started attempts, results, actuals, notes, aggregates, and boundaries while classifying only the unresolved remainder skipped, and releases the active clock atomically. Automatic protocol results use that boundary without synthetic unit outcomes. Coaching context receives the same pruned structured summary rather than raw timestamps, attempts, or event history. These callables do not provide audio, notification, lock-screen, haptic, or background-alert behavior.
