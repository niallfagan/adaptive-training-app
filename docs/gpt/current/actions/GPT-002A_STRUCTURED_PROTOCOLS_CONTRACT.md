# GPT-002A — Structured workout protocols contract

**Document ID:** GPT-002A
**Version:** 1.0
**Status:** Final — Normative
**Authority:** Authoritative extension of GPT-002 for schema-4 public prescription payloads
**Applies to:** `createPlannedWorkout` and `revisePlannedWorkout`
**Does not govern:** Runtime execution state, user actuals/notes, UI presentation, or coaching judgment

## Relationship to GPT-002

GPT-002 continues to govern authorization, create versus revise selection, idempotency, canonical exercise identity, location/equipment feasibility, whole-workout coaching, and faithful serialization. This extension governs only the schema-4 additions. When a schema-4 rule conflicts with a legacy schema-3 shape statement in GPT-002, this extension controls for the schema-4 payload.

Use schema 4.0 when the authorized plan requires a block protocol, a fixed intra-set protocol, a Complex block, or schema-4 block presentation fields. Include `schemaVersion: "4.0"`. Do not mix schema-3 and schema-4 fields or persisted layouts in one payload.

## Ownership and shape

The workout retains `importRequestId`, identity/date/type, `coachSummary`, warm-up/cooldown, readiness linkage, `source: "Custom GPT"`, and ordered `blocks`. The GPT should continue to provide meaningful non-empty warm-up and cooldown text even though the schema-4 backend accepts nullable compatibility values.

A schema-4 block owns `blockOrder`, `blockType`, optional `blockLabel`, `blockTitle`, `blockDescription`, optional grouped-rest values, optional `protocol`, and ordered `exercises`. `blockType` is `Straight`, `Superset`, `Circuit`, or `Complex`. Straight has exactly one exercise; Superset has at least two; Circuit at least three; Complex at least two.

Every schema-4 exercise owns exact live canonical `exerciseId`/`exerciseName`, sequential `exerciseOrderInBlock`, positive `targetSets`, non-empty `targetReps`, nullable target duration/load/RPE/rest fields, and required non-empty `coachingCues`. It may own `setProtocols`, whose entries contain only `setNumber` and `protocol`.

The GPT MUST NOT send runtime state, timestamps, attempts, active clock claims, results, actuals, execution notes, exercise notes, substitution notes, payload hashes, plan versions inside the workout payload, or any other app/backend/user-owned field.

## Block protocols

Every protocol is an exact discriminated object with no additional fields.

| `kind` | Required prescription |
|---|---|
| `RepeatingInterval` | positive `intervalSec`, positive `intervalCount`, `sequenceMode`; optional exact `EMOM`, `E2MOM`, or `E3MOM` preset |
| `WorkRecovery` | positive `workSec`, positive `recoverySec`, positive `rounds`, boolean `includeFinalRecovery`, `sequenceMode`; optional exact `Tabata` preset |
| `AMRAP` | positive `durationSec` |
| `ForTime` | positive `targetRounds`, positive-or-null `timeCapSec` |
| `FixedRounds` | positive `rounds`, positive-or-null `timeCapSec` |
| `Ladder` | positive-or-null `timeCapSec`, non-empty ordered `steps[].targets[]` with block `exerciseOrderInBlock` and positive `targetReps` |
| `Chipper` | positive-or-null `timeCapSec` |

`sequenceMode` is `RotateExercises` or `FullBlock`. Exact presets constrain rather than replace numeric fields: EMOM/E2MOM/E3MOM require 60/120/180 seconds respectively; Tabata requires 20 seconds work, 10 seconds recovery, 8 rounds, and final recovery included.

## Fixed set protocols

`Cluster` requires non-empty positive `segmentReps[]` and positive `recoverySec`. `RestPause` requires positive `initialReps`, non-empty positive `miniSetReps[]`, and positive `recoverySec`. Each wrapper `setNumber` must be unique and within `targetSets`.

Only one clock-owning protocol may execute at a time. A fixed timed set protocol MUST NOT be prescribed under a clock-owning block protocol. ForTime and Chipper own a stopwatch without a cap; FixedRounds and Ladder own the clock only when capped.

## Execution boundary

The prescription describes planned work, not runtime truth. The app/backend records pause, cancel/reset, natural expiry, explicit result resolution, early/partial completion, exceptions, skips, and actuals. The GPT MUST NOT pre-populate or infer those outcomes.

Structured timing cues are visible foreground state. Audio, sound, notifications, haptics, lock-screen behavior, background alerts, and background execution are outside this contract and MUST NOT be promised or serialized.

## Pre-write audit

Before the one authorized write, confirm:

1. schema 4.0 is necessary and the payload uses only its public fields;
2. block/exercise orders and cardinalities are valid;
3. every protocol discriminator and numeric relationship is exact;
4. set protocols identify unique in-range set numbers and do not conflict with a clock-owning block;
5. canonical identity, equipment feasibility, date/readiness, request identity, and create/revise rules satisfy GPT-002; and
6. the payload contains no runtime, actual, note, or ownership leakage.
