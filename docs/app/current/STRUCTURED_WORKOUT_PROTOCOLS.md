# Structured workout protocols

**Status: Current — Normative**

Schema 4.0 adds timed block protocols and fixed intra-set protocols while preserving schema 3.0 plans and history. The shared validators and runtime service remain executable authority.

## Prescription model

Schema 4.0 keeps workout → block → exercise ordering and adds a persisted block document between the workout and exercise documents. `blockType` accepts `Straight`, `Superset`, `Circuit`, and `Complex`.

Block protocols are `RepeatingInterval` (including exact EMOM/E2MOM/E3MOM presets), `WorkRecovery` (including exact 20/10 × 8 Tabata with final recovery), `AMRAP`, `ForTime`, `FixedRounds`, `Ladder`, and `Chipper`. A block may omit `protocol` for ordinary structured work. Exercise `setProtocols` may attach `Cluster` or `RestPause` to specific set numbers. `coachingCues` is required on every schema-4 exercise; execution notes and actuals remain user-owned.

Only one clock-owning protocol may be active in a workout. A timed set protocol cannot be nested under a clock-owning block protocol. Untimed FixedRounds and Ladder blocks do not own the clock; ForTime and Chipper use a stopwatch when no cap is prescribed. Protocol presets constrain their explicit numeric fields rather than replacing them.

## Persisted layout

Schema-4 records use:

```text
users/{uid}/workouts/{workoutId}
└── blocks/{blockId}
    └── exercises/{exerciseId}
        └── sets/{setId}
```

The parent records `schemaVersion: "4.0"`. Blocks and prescribed sets store the immutable protocol prescription separately from runtime attempts and final results. Attempts retain timestamp-derived state and cancelled/reset attempts for auditability. Result categories are `AsPrescribed`, `EarlyPartial`, `Exception`, and `Skipped`; unresolved work is never silently converted to success.

Schema 3.0 retains its existing direct workout/exercise/set layout and remains readable and executable. Create and revise are schema-isolated: revising a Planned workout fully replaces children in the selected schema and cannot combine schema-3 and schema-4 descendants.

## Runtime lifecycle

Starting a schema-4 workout and all protocol mutations use authenticated callable Functions. The backend owns clock claims, attempt identities, lifecycle timestamps, pause accumulation, cancellation/reset, resolution, and workout completion. Firestore rules allow owned reads but deny direct client mutation of schema-4 workout, block, exercise, set, attempt, and runtime-result records.

Running time is derived from server-recorded timestamps. Pause freezes elapsed time; resume accumulates the paused interval. Natural expiry enters `AwaitingResolution` and requires an explicit result. Cancel releases the clock and records a `CancelledReset` attempt; restart creates a new attempt. Finishing the workout requires explicit resolution or explicit skipping of every unresolved block/set protocol and releases any remaining clock claim transactionally.

## User experience

The Workout view shows visible protocol name, phase, elapsed/remaining time, current position/exercise, next exercise where applicable, and explicit Start, Pause, Resume, Cancel, completion, and resolution controls. Fixed Cluster and RestPause sets expose segment progress and visible recovery timing. History renders the stored protocol prescription, attempt/result state, and completion category without active controls.

No audio, sound, notification, haptic, lock-screen, background-alert, or background-execution capability is part of this milestone. Timing cues are foreground-visible only. Browser suspension can delay repaint, but persisted timestamp derivation prevents the display clock from becoming the source of truth.

## Compatibility and authority

The v0.8 reference supersedes v0.6 where it changes, refines, or rejects an earlier pattern. Accepted v0.6 visual and interaction behavior remains applicable where v0.8 is silent. Neither visual reference overrides functional sources or defines persisted vocabulary. The implemented schema, validators, callable services, rules, and tests govern runtime truth.
