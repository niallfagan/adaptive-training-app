# Issue #9 structured workout protocols — acceptance evidence

**Status:** Local acceptance complete; pull-request and deployment evidence pending
**Environment:** Windows, Node 22.23.1 for Functions/emulator acceptance, demo-only Firebase projects

## Automated evidence

| Check | Result | Establishes |
|---|---|---|
| `npm run lint` | Pass | Root and Functions TypeScript compatibility after shared synchronization |
| `npm test` | Pass, 15 tests | All protocol families, preset semantics, canonical/ownership negatives, clock classification, timestamp/pause/natural-expiry derivation, and existing fast regressions |
| `npx tsx scripts/test-workout-create-service.ts` | Pass | Atomic schema-3 behavior plus schema-4 nested create, operation counts, idempotency, duplicates, location, and no mixed descendants |
| `npx tsx scripts/test-workout-revision-service.ts` | Pass | Complete replacement, conflicts/lifecycle guards, and schema-4 nested replacement isolation |
| `npm --prefix functions run build` | Pass | Node Functions compilation and synchronized generated outputs |
| `npm run build` | Pass | Production frontend/PWA bundle; existing large-chunk warning only |
| Redocly CLI 1.34.5 | Valid | OpenAPI 3.1 syntax and schema references; repository-pre-existing `security-defined`, `info-license`, and `operation-4xx-response` policy rules excluded |
| Firestore emulator rules suite | Pass | Existing rules plus owned schema-4 reads and denial of direct workout/block/exercise/set/attempt/result mutation |
| Protocol runtime Firestore emulator suite | Pass | Concurrent start produces one claim; pause/resume, cancel/reset/restart, natural and early resolution, and workout finish are transactional |
| Focused structured browser test | Pass | Integrated callable/UI/History structured flow after final corrections |
| Complete browser acceptance pass 1 | Pass, 3/3 | Clean reset; navigation regressions plus full structured lifecycle on Auth/Firestore/Functions emulators |
| Complete browser acceptance pass 2 | Pass, 3/3 | Repeatability from a second independent reset and clean teardown |

Both complete browser passes initialized Auth, Firestore, Functions, and the five callable/API exports under `demo-strength-ai-local`, used Node 22, seeded only the fixed synthetic account and catalog-valid fixtures, blocked non-loopback browser traffic, and tore down all services. The structured scenario asserted workout start, current/next cues, pause/resume, cancel/reset/restart, natural confirmation, Tabata Work/Rest, Cluster segment controls, explicit unresolved skipping, completed persistence, and History.

## Direct rendered inspection

The in-app browser was used against the guarded loopback Vite application and synthetic emulators. The planned view visibly showed the schema-4 marker, workout hierarchy, separate Start Workout, EMOM-family summary, Tabata summary, Cluster set, coaching cues, and user note fields. After starting, the interval panel visibly showed Work phase, timestamp-derived time, interval position, current exercise, next exercise, Pause, and Cancel. Natural expiry showed `Finished!`, `00:00`, `I did it!`, and `Did not complete as prescribed`. A fresh clean tab recovered the same unresolved state and recorded no browser warnings or errors.

The first manual attempt was invalid because an older Vite process lacked guarded local-mode variables; a later click occurred after the manually started emulator process reached its tool timeout. Those attempts were diagnosed, torn down, and excluded from acceptance. The clean direct session and complete scripted runs are the accepted evidence.

## Evidence boundaries

Local emulator evidence proves the implemented repository behavior for the represented deterministic protocols and negative boundaries. It does not prove production deployment, live GPT installation, background browser scheduling, every browser/device variation, or performance under large production histories. No screenshot or report is committed; transient Playwright/browser artifacts remain ignored and potentially session-like.

Schema 3.0 compatibility is established by unchanged legacy tests, the two existing browser navigation/lifecycle scenarios in both full passes, the schema-aware validator dispatch, and schema-isolated service assertions. No bulk migration was performed or required.

## Discrepancies and limitations

- No accepted functional discrepancy remains.
- Audio/notification/haptic/lock-screen/background behavior is intentionally absent.
- The first full run emitted a multiple-emulator-instance warning caused by an abnormal earlier manual harness timeout; all required services still initialized and the suite passed. Port inspection confirmed no listeners before/after the clean runs, and pass 2 started without the warning.
- The installed `firebase-functions` age warning and Vite bundle-size warning predate this milestone and do not invalidate the tested behavior.
- CI evidence for the final published PR head and any separately authorized production evidence remain pending.
