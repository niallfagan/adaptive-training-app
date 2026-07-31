# Issue #9 structured workout protocols — acceptance evidence

**Status:** Local implementation acceptance complete; pull-request checks and deployment evidence tracked separately
**Environment:** Windows, Node 22.23.1 for Functions/emulator/browser acceptance, demo-only Firebase projects

The authoritative S01-S46 reconciliation is [SCENARIO_COVERAGE.md](SCENARIO_COVERAGE.md). This record summarizes executed checks and evidence boundaries for draft PR #40.

## Automated evidence

| Check | Result | Establishes |
|---|---|---|
| `npm run lint` | Pass | Root and Functions TypeScript compatibility after required shared synchronization |
| `npm test` | Pass, 19/19 | Every protocol union, strict variants/bounds, preset semantics, Superset cardinality, one-clock ownership, timestamp derivation, Cluster recovery, ordinary rest, Complex, and existing fast regressions |
| `npx tsx scripts/test-workout-create-service.ts` | Pass | Atomic schema-3 behavior plus schema-4 nested create, identity, idempotency, conflict, and isolation behavior |
| `npx tsx scripts/test-workout-revision-service.ts` | Pass | Full replacement, idempotency/conflicts/lifecycle guards, and schema-isolated nested replacement |
| `npm --prefix functions run build` | Pass | Node 22 Functions compilation and synchronized generated outputs |
| `npm run build` | Pass | Production frontend/PWA bundle; pre-existing large-chunk warning only |
| Redocly CLI 1.34.5 | Valid | OpenAPI 3.1 syntax/schema references with the repository-pre-existing policy-only rules skipped |
| Complete Firestore emulator rules suite | Pass | Existing rules plus schema-4 owned reads and denial of direct workout/block/exercise/set/attempt/result/note mutation |
| Expanded protocol runtime Firestore emulator suite | Pass | One-clock concurrency; cancel/restart; natural/early/exception boundaries; FixedRounds/Ladder/Chipper/ForTime/AMRAP/Cluster/RestPause outcomes; correction recalculation; strict command/actual validation; note immutability; and explicit finish skipping |
| Complete final browser acceptance pass 1 | Pass, 3/3 | Fresh seed and Node 22 Auth/Firestore/Functions emulators against final generated Functions output |
| Complete final browser acceptance pass 2 | Pass, 3/3 | Independent reset, repeatability, and clean emulator teardown against the same final output |
| `git diff --check` | Pass | No whitespace errors; Windows line-ending notices only |

Both accepted final browser passes loaded all five callable/API exports, used only `demo-strength-ai-local`, seeded the fixed synthetic user and catalog-valid fixtures, blocked non-loopback browser traffic, and recorded zero console/page/request policy failures. The structured scenario verifies every displayed family; workout/protocol start separation; current/next cues; natural and early resolution; explicit FixedRounds outcomes and correction to `AsPrescribed`; uncapped ForTime; required AMRAP rounds; Cluster recovery/outcomes; unresolved finish challenge; persisted completion; truthful History aggregates; and absence of false Pending owners.

## Direct rendered-app inspection

The in-app browser was operated against guarded loopback Vite plus Auth/Firestore/Functions emulators. The planned view visibly showed all approved block/set families, schema-4 hierarchy, per-exercise coaching/notes, and static ordinary rest guidance. No `<audio>` element existed.

After workout start, a FixedRounds card showed manual Round outcomes. A separate multi-exercise Ladder exception form initially displayed two affected-exercise selectors and no numeric actual controls; selecting Kettlebell Swing exposed only that exercise’s reps/load/duration/RPE/`exerciseNotes` controls. A single-exercise E2MOM exception form omitted the selection question and exposed its exercise fields directly. Browser warning/error logs remained empty. The disposable direct-session tab and all temporary services were closed, and test ports were verified closed.

## Correction chronology

Two validation failures produced implementation corrections and were not accepted as final evidence:

- TypeScript exposed an incorrect fixture-helper identity annotation (`exerciseName` versus persisted `exerciseNameSnapshot`); the annotation was corrected and lint passed.
- The runtime correction test exposed that `record_unit` persisted a recalculated category but returned the old category in its callable response. The service now updates attempt/owner truth and returns the corrected result; the expanded emulator test and final browser correction assertion pass.

The accepted browser evidence is the two complete 3/3 runs performed after the final Functions rebuild. Earlier exploratory or pre-final runs are not the final acceptance basis.

## Evidence boundaries and limitations

Local emulator evidence proves the represented deterministic repository behavior. It does not prove production deployment, live Strength AI GPT installation, production-data migration, reliable background scheduling, lock-screen behavior, notifications, haptics, audio, every browser/device combination, or performance under large production histories. None of those capabilities or operations are claimed.

Schema-3 compatibility is established by retained service tests, both legacy browser scenarios in each complete pass, schema-aware read/validation dispatch, and schema-isolation assertions. No bulk migration was performed or required.

The installed `firebase-functions` age warning and Vite chunk-size warning predate this correction and remain non-blocking maintenance signals. No accepted functional discrepancy remains. CI evidence for the final published head is added to PR #40/Issue #9 after push; deployment and production acceptance remain pending separate authorization.
