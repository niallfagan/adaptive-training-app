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
- `resolve_as_prescribed` is accepted only after a legitimate clock terminal or after all required manual units are explicitly Recorded. AMRAP additionally requires completed rounds.
- paused `finish_early` always produces `EarlyPartial`; it cannot produce `AsPrescribed`.
- `record_exception` stores selected exercise numeric actuals and an `Exception` result.
- `cancel` records a reset/cancelled attempt, releases the claim, and permits a fresh start.

Before resolution mutates lifecycle state, the service derives and freezes elapsed time, phase, position, exercise, within-unit position, and confirmed-through position from the live attempt. Natural clock expiry enters unresolved review state and never proves work occurred.

Workout close with `skipUnresolved` preserves every started attempt ID, frozen boundary, explicit unit outcome, numeric actual, and available aggregate. Manual classification uses the final preserved-and-completed unit set: all Recorded is `AsPrescribed`; all Skipped, or an explicitly Unrecorded/Skipped start with no performed unit, is `Skipped`; a Recorded, Missed, or numeric-actual unit followed by a skipped unresolved remainder is `EarlyPartial`; and a fully entered mixed deviation is `Exception`. `Unrecorded` remains distinct and is never evidence of performance. Only the missing remainder is filled as `Skipped`, and skipped-owner return counts include only owners whose final category is actually `Skipped`. The active clock claim is released in the same transaction. Automatically derived protocols use their frozen boundary as the authoritative progress summary and do not manufacture per-unit `Unrecorded` results.

Manual protocols (`FixedRounds`, `Ladder`, `Chipper`, uncapped/capped manual `ForTime`) retain one result per prescribed unit. ForTime stores a server-derived finish time. AMRAP stores required completed rounds and optional selected partial-round exercise actuals. Cluster/RestPause store one outcome per prescribed segment and derive recovery from the persisted phase-start timestamp.

## User experience, History, and coaching context

Workout start and protocol start are separate. The runner displays visible protocol status, current phase, elapsed/remaining time, position, current exercise, next transition, and compatible controls. Ordinary rest fields remain static guidance and start no timer. Cluster/RestPause appear inside their exercise card without changing set-level ownership.

Manual-unit entry and correction expose status plus relevant numeric actual fields for the expected exercise or exercises. Changing a correction status does not persist or erase actuals until the user explicitly saves; `Recorded` may omit actuals, while `Missed` may retain them. Exception/result entry exposes numeric actual fields only for selected exercises. Multi-exercise blocks require explicit affected-exercise selection; a single-exercise block is selected automatically. Optional prose is saved only to that exercise’s `exerciseNotes`. Exercise notes are editable only while the workout is In Progress. A clock terminal is visibly labeled exactly `Finished!` before result resolution.

History renders prescription, final category, frozen boundary, AMRAP/ForTime aggregates, explicit manual-unit outcomes, every stored numeric actual, consolidated coaching cues, and exercise notes. Its owner summary distinguishes `AsPrescribed`, partial/exception, `Skipped`, and genuinely unresolved work, so `EarlyPartial` and `Exception` are never reported as skipped. It does not reconstruct transient timers. Coaching context exposes the same pruned structured result summary rather than raw attempts, timer timestamps, or internal event state.

No audio, sound, notification, haptic, lock-screen, background-alert, or background-execution capability is included. Browser suspension may delay repaint, but server-backed timestamp derivation remains authoritative.

## Compatibility and visual authority

Schema 3.0 retains its existing direct workout/exercise/set layout and legacy read path. No bulk migration or production cleanup is authorized. Schema-3 and schema-4 create/revise operations remain isolated and cannot cross-convert persisted workouts.

The v0.6 HTML remains authoritative for accepted visual/interaction behavior that v0.8 does not change. The v0.8 HTML supersedes v0.6 where it changes, refines, or rejects an earlier pattern. Neither mockup overrides functional sources or independently defines persisted domain vocabulary.

## Production rollout status

The controlled Issue #9 rollout from main SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef` successfully deployed Firestore rules, Functions, and Hosting, then created and rendered production test workout `imported_workout_1785615338184_9ydyy5`. Start Workout returned `internal` on desktop and phone because the guarded Functions command deployed only `coachingApi`; none of the four callable runtime exports named above was included.

The corrected release boundary is exactly `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. PR #42 was squash-merged as `79600d8407522819b551de68a19a129784c7f10e`, and focused Functions [run 30719468591](https://github.com/niallfagan/adaptive-training-app/actions/runs/30719468591) validated and attempted that exact boundary. `coachingApi` updated successfully, while all four callable creations failed at the post-creation Cloud Run invoker-policy step because the Functions deployer lacked `run.services.setIamPolicy`.

The callables were created far enough to yield their underlying services and are likely present without usable `allUsers` / `roles/run.invoker` bindings; their exact current state remains production-only evidence. Recovery requires the least-privilege deployer IAM correction, partial-state inspection and any separately authorized invoker repair, then one owner-approved focused Functions dispatch from exact current `main`. Acceptance must resume against preserved workout `imported_workout_1785615338184_9ydyy5`. This correction authorizes neither production cleanup nor a live Strength AI GPT change.
