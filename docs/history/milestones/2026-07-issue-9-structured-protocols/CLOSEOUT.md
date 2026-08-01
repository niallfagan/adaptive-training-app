# Issue #9 structured workout protocols — implementation closeout

**Status:** Implementation complete and ready for review; deployment pending
**Classification:** Milestone
**Branch:** `codex/issue-9-structured-protocols`
**Pull request:** [#40](https://github.com/niallfagan/adaptive-training-app/pull/40) (draft)
**Verified base:** `c0505eaac81a41bd0f92cf9969e92fc1f43e8319` (`origin/main`)
**Final review head:** Recorded in PR #40 after final publication, per the final-head chronology rule

## Objective and result

Issue #9 is implemented as a schema-4 extension rather than a replacement of schema 3.0. The milestone adds all approved block protocol families, fixed Cluster/RestPause set protocols, schema-isolated create/revise persistence, callable-only foreground execution, one active clock, timestamp-derived attempts, truthful result resolution, Today and History experiences, coaching-context integration, and governed GPT/OpenAPI prescription artifacts. The complete reconciled S01-S46 map is recorded in `SCENARIO_COVERAGE.md`.

The lifecycle distinguishes prescription, restartable current state, immutable attempts, and final results. Cancel records a `CancelledReset` attempt and releases the claim; restart creates a new attempt. Natural expiry remains unresolved until the user confirms success or records a non-prescribed result. Paused “I’m finished” always resolves `EarlyPartial`. `AsPrescribed` is limited to legitimate terminal conditions plus required explicit manual or aggregate results. The service freezes the live boundary before resolution. Workout finish rejects unresolved protocol work unless the user explicitly chooses to preserve recorded progress and mark only the remaining work skipped; started attempt identity, boundaries, explicit outcomes, actuals, and aggregates remain intact, while never-started owners may be wholly skipped.

No audio, sound, notification, haptic, lock-screen, background-alert, or background-execution functionality was added. Ordinary rest timers, adaptive Myo-reps, adaptive Cluster/RestPause, broad UI redesign, bulk migration, production cleanup, and multi-user architecture remain outside the milestone.

## Implementation areas

- shared schema-4 prescription, canonicalization, hashing, timing derivation, and lifecycle/result contracts;
- atomic create/full-replacement revise services with nested workout/block/exercise/set persistence;
- authenticated callable Functions for workout start, protocol commands, user-owned notes, and workout finish;
- Firestore read access plus denial of direct schema-4 client mutation;
- structured Workout runner with truthful manual progression and numeric-actual correction, exact visible terminal wording, selected-exercise exception entry, fixed set controls, partial-preserving unresolved-finish challenge, and categorized History rendering;
- schema-aware pruned coaching context, user-owned `exerciseNotes`, and retained schema-3 behavior;
- GPT-002A, Action OpenAPI 3.0.0, Builder v1.3, knowledge routing, and deployment-manifest updates; and
- deterministic unit, service, rules, transaction-emulator, and browser acceptance coverage.

## Documentation disposition

Updated current product, architecture, data, backend, frontend, security, validation-responsibility, current-state, start-here, changelog, GPT contract/routing, OpenAPI, Builder, and deployment-manifest records. Added one current structured-protocol authority and this milestone record.

`README.md` and `AGENTS.md` require no update because repository entry instructions, governance, and commands did not change. Catalog current documents require no update because canonical catalog data and equipment taxonomy did not change. `docs/BACKLOG.md` requires no update: no new actionable or enduring product/architecture item was discovered. The archive supersession register requires no update because no current repository document was retired; GPT-002A is a scoped extension, not a replacement of GPT-002.

## Issues and follow-up

- GitHub Issue #9 remains the product milestone record until owner review/merge/deployment disposition.
- Historical PR #18 is closed and superseded by PR #40.
- No new GitHub Issue is proposed or created. The existing Functions dependency-age and frontend chunk-size warnings are pre-existing maintenance signals, not Issue #9 defects or newly scoped work.
- A clean guarded direct rendered-app session and two complete reset browser runs are the accepted local UI evidence; transient artifacts remain ignored and uncommitted.

## Repository structure and supersession

New files remain in existing shared model, Functions, component, current-document, GPT-action, test, and milestone families. No top-level subsystem, authority model, naming convention, or archive architecture changed. Temporary `task-inputs/` files and reference commits are absent from implementation ancestry and diff.

## Deployment and acceptance

Deployment is required but not authorized. Hosting, Functions, Firestore rules, live GPT Builder/knowledge/OpenAPI configuration, and production data are unchanged. Repository acceptance, deployment, and production acceptance remain separate owner-controlled stages.

The implementation is ready for owner review when PR #40 confirms the final head, changed-file scope, ancestry, and checks recorded in `ACCEPTANCE_EVIDENCE.md`. It is not operationally closed until any separately authorized deployment and production verification are complete.
