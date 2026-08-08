# Structured workout protocols

**Status: Current — Normative**

Schema 4.0 adds block-owned structured protocols and fixed set-owned Cluster/RestPause while preserving schema 3.0 plans and history. Executable authority remains the shared validators, callable runtime service, Firestore rules, and tests.

## Prescription model

Schema 4.0 persists workout → block → exercise → set ordering. `blockType` describes physical grouping (`Straight`, `Superset`, `Circuit`, or `Complex`) and is independent of timing.

Block protocol kinds are `RepeatingInterval`, `WorkRecovery`, `AMRAP`, `ForTime`, `FixedRounds`, `Ladder`, and `Chipper`. EMOM/E2MOM/E3MOM are exact RepeatingInterval presets. Tabata is exact 20/10 × 8 WorkRecovery with final recovery; HIIT is configurable WorkRecovery. `Complex` remains a block type. Fixed `Cluster` and `RestPause` attach only to prescribed sets.

Protocol-specific fields are strict: unknown/cross-variant fields, non-finite values, unsafe counts/durations, invalid target-load combinations, invalid exercise references, and runtime-owned data are rejected. A Superset has exactly two exercises. One clock-owning protocol may be active per workout, and a set recovery clock cannot be nested below a clock-owning block.

Exercise `coachingCues` is required prescription. `exerciseNotes` is the only general user-authored exercise note and is not accepted from GPT create/revise. Schema-4 sets and protocol actuals have no generic `notes` or `substitutionNotes` field.

## Persisted layout and ownership

```text
users/{uid}/workouts/{workoutId}
└── blocks/{blockId}
    ├── exercises/{exerciseId}
    │   └── sets/{setId}
    └── protocolAttempts/{attemptId} (under the workout)
```

The workout records schema identity and the atomic active-protocol claim. Blocks and prescribed sets own immutable protocol prescriptions, a current-attempt pointer, lifecycle summary, and final result. Attempts retain backend-owned timestamps, pause accumulation, phase start, manual position, confirmed boundary, and explicit subordinate results. The final result copies a frozen resolution boundary and the result facts needed by History and coaching context.

Subordinate statuses are `Recorded`, `Missed`, `Skipped`, and `Unrecorded`; they are never `Completed`. Owner result categories are `AsPrescribed`, `EarlyPartial`, `Exception`, and `Skipped`.

## Runtime commands and truthfulness

All mutations use authenticated callable Functions. Stateful commands require the current `expectedAttemptId`; unknown command fields and stale attempts are rejected. The backend validates command/owner compatibility, manual position, exercise ownership, actual-field/unit compatibility, workout lifecycle, one-clock ownership, and legal transitions.

- `start` creates a new attempt and atomically acquires the clock claim when needed.
- `pause` freezes derived elapsed time; `resume` accumulates the paused duration.
- `advance` records one explicit manual round/step/item/segment outcome, with optional exercise-bound numeric actuals for `Recorded` or `Missed`, and advances only when the protocol and phase permit it. `Skipped` and `Unrecorded` reject numeric actuals.
- `record_unit` explicitly saves a correction to status and numeric actuals while the workout remains In Progress, recalculates the owner result category, and synchronizes set `unitStatus` without changing the resolved lifecycle.
- `record_note` adds, changes, or clears optional prose on an already resolved protocol result without reopening its result review.
- `resolve_as_prescribed` is accepted only after a legitimate clock terminal or after all required manual units are explicitly Recorded. AMRAP additionally requires a round-count aggregate.
- paused `finish_early` immediately produces `EarlyPartial` and preserves the authoritative boundary and recorded work; an AMRAP aggregate, protocol note, and detailed review are not prerequisites.
- `record_exception` stores selected exercise numeric actuals and an `Exception` result.
- `cancel` records a reset/cancelled attempt, releases the claim, and permits a fresh start.

Before resolution mutates lifecycle state, the service derives and freezes elapsed time, phase, position, exercise, within-unit position, and confirmed-through position from the live attempt. Natural clock expiry enters unresolved review state and never proves work occurred.

Workout close with `skipUnresolved` preserves every started attempt ID, frozen boundary, explicit unit outcome, numeric actual, optional protocol note, and available aggregate. Manual classification uses the final preserved unit-result set: all Recorded is `AsPrescribed`; all Skipped, or an explicitly Unrecorded/Skipped start with no performed unit, is `Skipped`; a Recorded, Missed, or numeric-actual unit followed by a skipped unresolved remainder is `EarlyPartial`; and a fully entered mixed deviation is `Exception`. `Unrecorded` remains distinct and is never evidence of performance. Only the missing remainder is filled as `Skipped`, and skipped-owner return counts include only owners whose final category is actually `Skipped`. The active clock claim is released in the same transaction. Automatically derived protocols use their frozen boundary as the authoritative progress summary and do not manufacture per-unit `Unrecorded` results.

Manual protocols (`FixedRounds`, `Ladder`, `Chipper`, uncapped/capped manual `ForTime`) retain one result per prescribed unit. ForTime stores a server-derived finish time. AMRAP stores the required round-count aggregate and optional selected next-round exercise actuals. Cluster/RestPause store one outcome per prescribed segment and derive recovery from the persisted phase-start timestamp.

Warm-up and cooldown remain workout-owned read-only guidance and render around the structured block sequence in Workout and History.

## User experience, History, and coaching context

Workout start and block start are separate. Starting a structured block immediately presents its optimistic green Work state, current position, complete current prescription, and natural timer while a small nonblocking confirmation quietly reconciles with the callable's authoritative attempt. A command keeps the workout DOM and scroll context mounted, disables duplicate actions, and confines pending or failure feedback to the affected block or set. Recovery uses an explicit amber phase panel; color supplements rather than replaces the phase text. Ordinary rest fields remain static guidance and start no timer. Cluster/RestPause remain detailed inside their exercise card without changing set-level ownership.

Manual rounds, steps, exercises, and ForTime units provide a one-tap `Record …` action; status and numeric actuals are an optional detail path. The primary card lists every current exercise in order with the applicable reps or duration, load, RPE, unit position/count, and completion instruction. Terminology never applies Complete/Completed to a subordinate round, step, exercise, set, interval, segment, or mini-set. Changing a correction status does not persist or erase actuals until the user explicitly saves; `Recorded` may omit actuals, while `Missed` may retain them. Exception/result entry exposes numeric actual fields only for selected exercises. Multi-exercise blocks require explicit affected-exercise selection; a single-exercise block is selected automatically. Exercise notes are editable only while the workout is In Progress and are consolidated behind one secondary block control. One optional note may be attached to a resolved block. Set-level note entry and result-dialog note entry are not exposed; any previously stored block or set result note remains readable for historical compatibility and is not deleted. A clock terminal is visibly labeled exactly `Finished!` before result resolution, followed by `I did it!` and `It didn’t go as planned` result actions.

Resolved blocks receive a visible `Completed` pill while the workout header remains `In Progress`; only whole-workout finish changes that header to `Completed`. The completion confirmation preserves and displays session RPE and workout notes, and `View in History` opens that workout's exact detail route. History renders athlete-facing result language, prescription, frozen progress, AMRAP/ForTime aggregates, optional block note, compatible stored set notes, explicit unit outcomes, every stored numeric actual, consolidated coaching cues, exercise notes, warm-up, and cooldown. It does not reconstruct transient timers or expose internal result/status/ownership enum names. Coaching context exposes the same pruned structured result summary rather than raw attempts, timer timestamps, or internal event state.

No audio, sound, notification, haptic, lock-screen, background-alert, or background-execution capability is included. Browser suspension may delay repaint, but server-backed timestamp derivation remains authoritative.

## Compatibility and visual authority

Schema 3.0 retains its existing direct workout/exercise/set layout and legacy read path. No bulk migration or production cleanup is authorized. Schema-3 and schema-4 create/revise operations remain isolated and cannot cross-convert persisted workouts.

The v0.6 HTML remains authoritative for accepted visual/interaction behavior that v0.8 does not change. The v0.8 HTML supersedes v0.6 where it changes, refines, or rejects an earlier pattern. Neither mockup overrides functional sources or independently defines persisted domain vocabulary.

## Production rollout status

The corrected five-Function boundary is `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. After the earlier target and Cloud Run invoker-policy failures, owner-authorized recovery succeeded from main SHA `7c636ce773bd6e64110024304f4b8432a98cfcfc` in focused Functions [run 30766330625](https://github.com/niallfagan/adaptive-training-app/actions/runs/30766330625). Production acceptance then started, controlled, noted, and finished structured workout `imported_workout_1785704246833_6fa1nj` dated 2026-08-02.

Subsequent Hosting corrections reached main SHA `1f417faf9db62ce1972e47d6f4c32b74b11bdd60` through PR #50 and focused Hosting [run 31266695814](https://github.com/niallfagan/adaptive-training-app/actions/runs/31266695814), including automatic PWA update adoption. Live exercise then exposed the remaining structured-runner presentation deficiencies addressed by the current Hosting-only correction candidate: missing structured warm-up/cooldown, blocking-looking start feedback, unnatural time formatting, weak phase differentiation, incomplete multi-exercise current work, inverted prescription/detail hierarchy, excessive note surfaces, and internal terminology. Functions, persistence contracts, historical data, and the live Strength AI GPT are unchanged. Deployment, bounded production retest, exact marked-test cleanup, cumulative independent review, and owner live inspection remain pending.
