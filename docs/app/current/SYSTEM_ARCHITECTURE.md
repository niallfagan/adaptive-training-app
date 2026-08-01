# System architecture

**Status: Current — Normative**

## Runtime components

- **PWA:** React 19, TypeScript, Vite, React Router, Tailwind tooling, and PWA support.
- **Identity:** Firebase Authentication for the private browser application.
- **Database:** Firestore for user profile, readiness, locations/settings, program state, workouts, exercises/sets, and import/revision receipts.
- **Backend:** Node.js 22 second-generation Cloud Functions hosting an Express API and authenticated structured-workout lifecycle callables.
- **Coaching layer:** private Strength AI GPT using GPT Actions.
- **Catalog:** committed generated v1.2 artifacts, application projections, reconciliation data, manifest, and migration/validation scripts.
- **Hosting/operations:** Firebase Hosting, Cloud Functions/Cloud Run infrastructure, Firestore rules/indexes, and Secret Manager.

## Browser flow

1. Firebase Authentication establishes the current user.
2. React services read/write user-scoped Firestore paths allowed by `firestore.rules`.
3. Readiness and location data constrain the current coaching context.
4. Workout components render stored plan snapshots; schema-3 lifecycle/set changes use the existing client path, while schema-4 protocol execution uses callable Functions and timestamp-derived runtime state.
5. History reads closed workout snapshots through indexed status/date queries.

## GPT read flow

1. GPT calls the bearer-authenticated Function.
2. Middleware binds the request to `AUTHORIZED_USER_UID`; the caller cannot select a user.
3. Services read current readiness, location/settings, program state, bounded active/history workouts, or canonical exercise data.
4. The Function returns schema `1.2` responses to the GPT.
5. GPT applies locked operating/coaching/profile documents plus live data.

## GPT write flow

1. GPT retrieves current context and bounded canonical exercise records.
2. GPT checks location/equipment feasibility and obtains explicit write authorization.
3. Create/revise payload passes shared structural and canonical ID/name validation.
4. Backend transaction enforces idempotency, Planned status, and plan-version rules.
5. Backend snapshots the resolved location/equipment context and writes workout, exercises, sets, and receipt atomically.
6. GPT reports success only from a confirmed Action result.

Schema-4 create/revise stores explicit block descendants and fixed protocol prescriptions. Foreground execution callables enforce one active clock, immutable attempt history, pause accounting, explicit result resolution, and transactional workout finish. See [structured workout protocols](STRUCTURED_WORKOUT_PROTOCOLS.md).

The backend does not currently load `requiredEquipmentIds` into the workout validator, so snapshotting location context must not be described as complete compatibility enforcement.

## Catalog flow

The committed catalog baseline is generated v1.2 JSON and reconciliation/manifest evidence plus application projections and scripts. The PWA and Function consume canonical records projected into user-scoped Firestore collections. The GPT retrieves live records through bounded Actions. Historical workbooks/packages are evidence, not runtime inputs.

The absence of a complete committed source-input layer is a governance gap; see [Backlog](../../BACKLOG.md).

## Subsystem responsibilities

| Layer | Responsibility |
|---|---|
| GPT documents | Operating lifecycle, coaching judgment, athlete facts, payload semantics |
| GPT runtime | Live retrieval, feasibility reasoning, user authorization, serialization, verification/reporting |
| OpenAPI | Public Action paths and request/response shapes |
| Backend | Authentication, canonical ID/name validation, lifecycle/version/idempotency, transactions, timestamps/snapshots |
| Firestore rules | Browser authorization, allowed shapes, field invariants, client transition constraints |
| Frontend | Private user interaction, readiness/location/workout execution, display formatting, error presentation |
| Catalog artifacts/scripts | Canonical records, release counts, projections, reconciliation, migration/acceptance |

## Deployment boundaries

Hosting, Function code, Firestore rules, indexes, secrets, GPT Builder instructions, Action schema, and catalog data migrations are independently reviewable/deployable. The current production Function boundary is exactly `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. A merge does not authorize deployment; a deployment does not authorize a catalog data migration.

## Deferred architecture

Multi-user tenancy, role/coach access, persistent coaching state, derived program ownership, cycling/Oura integration, and a complete committed catalog source layer are not designed by current implementation.

## Deployment control plane

GitHub Actions is the reviewed deployment control plane after merge. A shared guard enforces workflow-dispatch, main, exact current SHA, validation-before-authentication, WIF, explicit component targeting, concurrency, and audit records. Hosting, Functions, and Firestore use separate deployment identities. The `coachingApi` runtime identity is distinct from build/deploy identities and from the legacy default compute account. A checked-in validator reconciles the intended Function list with the deployable exports and both guarded Functions workflow boundaries before authentication.
