# Issue #9 S01-S46 scenario coverage

**Status:** Implementation evidence for draft PR #40; deployment and production acceptance pending.

This matrix reconciles the Issue #9 S01-S46 scenarios with the later accepted runtime refinements and the current repository implementation. Evidence keys are: `P` fast protocol/schema tests (`tests/fast/protocols.test.ts`); `C` schema-4 create/revise service tests; `R` protocol runtime Firestore-emulator suite (`scripts/test-protocol-runtime-emulator.ts`); `F` Firestore rules suite; `B` complete local browser/emulator suite (`tests/browser/local-foundation.spec.ts`); `D` direct rendered-app inspection; `G` governed GPT/OpenAPI documents and validation; and `L` retained schema-3 service/browser regression coverage.

| ID | Reconciled acceptance outcome | Evidence | Disposition |
|---|---|---|---|
| S01 | Ordinary schema-4 strength block accepts `protocol: null` and ordinary rest remains static. | P, C, B, D | Pass |
| S02 | A single-exercise EMOM is a one-exercise block with `RepeatingInterval`. | P, B | Pass |
| S03 | Alternating intervals rotate exercises from timestamps without routine per-interval result writes. | P, R, B | Pass |
| S04 | EMOM/E2MOM/E3MOM preset seconds must exactly match their preset. | P, G | Pass |
| S05 | Generic WorkRecovery derives Work/Recovery transitions without manufactured work results. | P, R, B | Pass |
| S06 | Tabata is exactly eight 20/10 rounds including final recovery. | P, B | Pass |
| S07 | Non-preset HIIT uses the same configurable WorkRecovery engine. | P, B, G | Pass |
| S08 | AMRAP resolution requires completed rounds and preserves selected partial-round exercise actuals. | R, B | Pass |
| S09 | Uncapped ForTime counts up and freezes a server-derived finish time after all prescribed rounds are recorded. | P, R, B | Pass |
| S10 | Capped ForTime derives its cap terminal boundary and remains unresolved until explicit resolution. | P, R | Pass |
| S11 | Uncapped FixedRounds advances manually and records each round outcome. | R, B | Pass |
| S12 | Capped FixedRounds retains manual position while the cap is timestamp-derived. | P, R | Pass |
| S13 | Ascending ladders use explicit ordered steps and manual outcomes. | P, R, B | Pass |
| S14 | Descending/pyramid ladders use the same explicit-step engine. | P, R, B | Pass |
| S15 | Chipper items advance in order and retain incomplete item outcomes. | P, R, B | Pass |
| S16 | Complex remains a physical block type and uses a shared block protocol. | P, B, G | Pass |
| S17 | Cluster persists at set level, presents inside the exercise card, and uses manual segments plus clock recovery. | P, R, B, D | Pass |
| S18 | Fixed RestPause persists an initial set plus finite mini-sets and clock recovery at set level. | P, R, B, D | Pass |
| S19 | Adaptive Myo-rep input has no allowed protocol variant and is rejected as an unsupported/unknown kind. | P, G | Pass |
| S20 | A clock-owning set protocol beneath a clock-owning block protocol is rejected. | P, C | Pass |
| S21 | Concurrent attempts to start a second clock-owning protocol produce exactly one atomic winner. | R | Pass |
| S22 | Pause/resume preserves accumulated pause and timestamp-derived elapsed time. | P, R | Pass |
| S23 | Reload/re-entry reconstructs attempt state and phase from persisted timestamps, not display ticks. | P, B, D | Pass |
| S24 | Catch-up derives the current phase and confirmed boundary after crossed boundaries without inventing automatic subordinate results; cues remain visible-only. | P, R, B, D | Pass |
| S25 | Natural terminal state is unresolved (`AwaitingResolution`) and requires an explicit result. | R, B | Pass |
| S26 | The accepted paused “I’m finished” path always freezes the live boundary and records `EarlyPartial`; cancel/reset is separate. | R, B | Pass |
| S27 | `Recorded`, `Missed`, `Skipped`, and `Unrecorded` remain distinct subordinate outcomes; Recorded may omit actuals, Missed may retain numeric actuals, and Skipped/Unrecorded reject them. | R, B | Pass |
| S28 | A one-exercise protocol resolves only through its owning protocol result, never subordinate completion. | R, B | Pass |
| S29 | An interwoven protocol resolves once at block ownership and derives exercise-facing truth from that result. | R, B | Pass |
| S30 | Manual unit status and numeric actuals can be explicitly corrected while the workout is In Progress; owner category and set `unitStatus` are recalculated without leaving Resolved. | R, B | Pass |
| S31 | Result/note writes after workout close are rejected. | R, F | Pass |
| S32 | GPT prescription input rejects runtime state, IDs, actuals, result data, notes, hashes, and receipts. | P, C, G | Pass |
| S33 | Later-approved schema isolation supersedes the original conversion expectation: schema-3 and schema-4 revisions cannot cross-convert a stored workout. | C, L | Pass as reconciled |
| S34 | Existing schema-3 In Progress and closed workouts remain readable through the legacy path with no migration. | L, B | Pass |
| S35 | Ordinary rest fields render as static guidance and start no countdown. | B, D | Pass |
| S36 | The workout lifecycle and the selected protocol clock remain distinct; only the active protocol controls phase. | R, B | Pass |
| S37 | Visible state, phase, timing, and transitions are sufficient; no audio element or alert capability is added. | B, D | Pass |
| S38 | Protocol controls have accessible names and keyboard activation; phase/status changes are visible text. | B, D | Pass |
| S39 | GPT-003 owns coaching selection guidance while GPT-002/GPT-002A and OpenAPI own serialization. | G | Pass |
| S40 | Identical create/revise retries are idempotent and changed reuse is rejected. | C | Pass |
| S41 | Schema-4 requires non-empty `coachingCues` and rejects retired coaching and runtime note fields. | P, C, G | Pass |
| S42 | Today and History show one consolidated coaching-cue section for schema 4. | B, D | Pass |
| S43 | One `exerciseNotes` value per exercise is editable during In Progress and immutable after close. | R, B, D | Pass |
| S44 | History and coaching context expose `exerciseNotes` only as user feedback, not prescription. | R, B, G | Pass |
| S45 | Schema-4 rejects set `notes`/`substitutionNotes` and the structured UI exposes no set-note control. | P, B, D | Pass |
| S46 | Schema-3 documents with retired fields remain readable on the legacy path; schema-4 ignores those fields and performs no migration. | L, B | Pass |

## v0.7/v0.8 refinement checks

- Starting the workout does not start a protocol; each protocol has its own start action (`B`, `D`).
- Automatically timed protocols derive progress and do not require routine interval recording (`R`, `B`).
- Manual protocols and fixed set protocols record explicit subordinate outcomes and support in-progress correction (`R`, `B`).
- Paused “I’m finished” is always `EarlyPartial`; `AsPrescribed` requires a legitimate terminal condition and confirmed required results (`R`, `B`).
- The resolution boundary is frozen before the attempt is marked resolved (`R`).
- Multi-exercise exception entry requires explicit exercise selection; single-exercise entry skips that question (`D`).
- Numeric actuals are tied to selected prescribed exercises; free-form user feedback routes only to `exerciseNotes` (`R`, `D`).
- Manual Today entry/correction binds expected exercises to each unit, preserves displayed actuals until explicit save, and rejects actuals for skipped/unrecorded outcomes (`R`, `B`, `D`).
- The visible clock terminal label is exactly `Finished!` for block and set protocols (`B`, `D`).
- Workout finish detects every unresolved block/set owner, preserves started attempt identity/boundary/outcomes/actuals, fills only the remainder skipped, resolves never-started owners wholly skipped, and releases the clock atomically (`R`, `B`).
- Manual workout-close categories derive from the final preserved-and-completed unit set: performed partial work is `EarlyPartial`, skipped/unrecorded-only work without performance is `Skipped`, fully entered mixed deviation is `Exception`, and skipped-count metadata counts only final `Skipped` owners (`R`, `B`).
- Automatic results use the frozen boundary as authoritative and omit synthetic unit-result rows (`R`, `B`).
- History counts distinguish partial/exception outcomes from skipped and unresolved owners (`B`, `D`).
- The runner uses current application styling and remains replaceable independently of persisted protocol vocabulary (`B`, `D`).

## Evidence boundary

The matrix proves the represented repository and production-isolated local-emulator behavior. It does not claim Firebase deployment, live Strength AI GPT installation, production-data migration, reliable background scheduling, lock-screen behavior, notifications, haptics, or audio. Those capabilities were not implemented.
