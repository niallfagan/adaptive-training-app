# Product specification

**Status: Current — Normative**

Strength AI is a private, single-user adaptive strength-training system. It combines readiness, location-aware coaching, canonical exercise selection, planned-workout creation/revision, execution logging, and history. The current athlete is the product owner.

## Implemented capabilities

### Readiness

The user records a local-date readiness check-in with sleep hours, stress, energy, leg freshness, other soreness, prior-day ride load, available time, notes, and training location. The most recent record is exposed to coaching context, with an explicit flag indicating whether it is current for today in the profile timezone.

### Training locations

The user maintains active locations, canonical equipment IDs, and load capabilities for dumbbells, kettlebells, and plates. A default location is stored in the `training` settings document. Today's readiness location takes precedence in coaching context; otherwise the active default is used. Workouts snapshot resolved location/equipment context so later changes do not rewrite history.

### Workout creation and revision

The GPT may create one new Planned workout or fully replace the plan of one existing Planned workout through authenticated Actions. Both legacy schema 3.0 and structured schema 4.0 use canonical exercise identity and atomic receipts. Revision requires the current `planVersion`; it is not a partial patch and is unavailable after the workout leaves Planned.

### Workout lifecycle

Implemented statuses are Planned, In Progress, Completed, and Cancelled.

- Start changes Planned to In Progress and records `startedAt`.
- Set logging occurs during execution.
- Complete records session closeout data and `completedAt` through the app flow.
- Cancel closes the workout without representing it as completed.
- Coaching API Actions do not start, complete, cancel, or log a workout. Authenticated app callables own schema-4 execution lifecycle.

### Structured protocols

Schema 4.0 supports RepeatingInterval/EMOM-family, WorkRecovery/Tabata, AMRAP, ForTime, FixedRounds, Ladder, and Chipper block protocols plus fixed Cluster and RestPause set protocols. The app visibly presents phase, time, position, current/next work, and explicit pause, cancel/reset, result, and finish choices. Timestamp-derived attempts preserve truthful pause and cancellation history, one active clock is enforced transactionally, and unresolved work cannot be silently recorded as successful. Schema 3.0 plans and history remain compatible. See [structured workout protocols](STRUCTURED_WORKOUT_PROTOCOLS.md).

Structured protocol cues are visible and foreground-only. Audio, sound, notifications, haptics, lock-screen controls, background alerts, and background execution are not included.

### Exercise and set logging

Exercises retain target sets/reps/duration, load tuple, target RPE, technique cue, session coaching, block order/type/label, rest prescriptions, and substitution facts. Pending set records are created from the plan. Users can complete or skip sets and edit actual load, reps, duration, and RPE as applicable.

### Warm-up, cooldown, and coach summary

GPT create/revise payloads require non-empty `coachSummary`, `warmupPlan`, and `cooldownPlan`. They are workout-level read-only instructions, not completion controls or set logs. The frontend type remains tolerant of older nullable stored records; that compatibility does not make these fields optional in the current Action contract.

### Load and RPE

Load is stored as value, unit, and semantic type. `Per Hand` means the stored number is for one hand; the UI renders forms such as `30 lb/hand`. Actual set RPE is editable; session RPE belongs to workout completion. Load availability must be checked against the live location before a GPT write.

### Rest semantics

- `recommendedRestSec`: between sets of a standalone exercise;
- `restBetweenExercisesSec`: transitions within a Superset/Circuit;
- `restBetweenRoundsSec`: after a full grouped round;
- `restAfterExerciseSec`: final transition before the next exercise/block.

Equal values may be intentional. Non-applicable values remain null/omitted rather than copied as defaults.

### History and substitution

History presents closed workouts and their stored snapshots. Substitution uses a new canonical exercise identity while preserving the original exercise ID and reason on the workout exercise. Historical names, equipment, loads, and locations are snapshots, not live catalog joins.

## Accepted but not implemented as a separate control

Some backend/schema fields can exist without a dedicated frontend editor. Acceptance by a validator does not imply a user-facing control. In particular, GPT-only plan construction and several stored snapshot/receipt fields are intentionally backend-owned.

## Deferred or backlog

- multi-user identity, roles, tenancy, migration, and coach/admin access;
- backend enforcement of complete location-equipment compatibility;
- persistent derived coaching state and structured training-plan state;
- cycling/TrainerRoad and Oura integration;
- cleanup of provisional or vestigial scaffold/configuration files.

Historical package descriptions are evidence only. Current behavior must be verified against implementation, rules, validators, and deployed state.
