# Issue #9 structured workout protocols — artifact manifest

**Status:** Implementation artifact inventory
**Implementation base:** `c0505eaac81a41bd0f92cf9969e92fc1f43e8319`
**Draft pull request:** [#40](https://github.com/niallfagan/adaptive-training-app/pull/40)

## Governing and reference inputs

| Input | Identity | Use | Final disposition |
|---|---|---|---|
| Product-owner planning/launch instructions | Codex attachment plus controlling 2026-07-31 clarifications | Outcome, scope, launch, visual hierarchy, and no-audio boundary | Conversation/reference only; not copied into repository |
| GitHub Issue #9 and accepted comments/S01–S46 | Current Issue record at investigation time | Product and acceptance authority | Retained in GitHub; Issue remains open pending owner disposition |
| v0.7 functional source | Issue-authorized historical functional source | Functional behavior unchanged by v0.8 | Reference only; not copied |
| v0.6 runnable HTML | Earlier visual/interaction source | Accepted unchanged layouts/states | Reference only; not copied |
| `reference/issue-9-v08-inputs-20260730` | Pinned head `fc6073c5c7bf7acd2dc16eee77aad8ffe745a392` | v0.8 lifecycle/visual refinements | Reference branch unchanged; commits absent from implementation ancestry |
| Reconstructed v0.8 HTML | SHA-256 `552356cf1a05376b2f61f0abecc6ea185127f5ad79e8ccd36b6368f6bfac8c27` | Operated visual/interaction reference | Disposable generated reference only; omitted from diff |
| Draft PR #18 | Historical head `093007da20e0021e818ac1eb83d9abe6ccbc9047` | Selective technical reuse assessment | No ancestry import; superseded by PR #40 after final publication |

Every named `task-inputs/issue-9-v08/` manifest, functional extension, reconstruction helper, and six encoded transport parts was reference-only and is absent from the implementation branch. No reference branch was deleted.

## Durable implementation artifacts

- Shared/public model: `shared/protocols.ts`, `shared/schema4Workout.ts`, `shared/workoutImportValidation.ts`.
- Backend/runtime: create/revise/coaching services, lifecycle callable service and exports, synchronized `functions/src/shared/`, and generated `functions/lib/` outputs.
- Security/client: `firestore.rules`, Firebase Functions client setup, schema-4 types, Today runner, History rendering.
- Validation: fast protocol tests, create/revise service assertions, rules negatives, expanded protocol runtime emulator script, deterministic all-family fixture, integrated browser scenario, and direct rendered-app inspection.
- Current documentation: structured protocol authority plus affected product, architecture, data, backend, frontend, security, validation, navigation, current-state, and changelog records.
- GPT artifacts: GPT-002A, Action OpenAPI 3.0.0, Builder v1.3 Markdown/exact text, GPT-006 v1.2 routing, and deployment-manifest state.
- Milestone evidence: this manifest, `CLOSEOUT.md`, `ACCEPTANCE_EVIDENCE.md`, and the reconciled `SCENARIO_COVERAGE.md` S01-S46 map.

The exact final changed-file list and published head are confirmed by PR #40. Generated frontend `dist/`, Playwright reports/screenshots/traces/video, Firebase logs/state, emulator exports, downloaded CLI packages, and local browser session data are ignored and not durable artifacts.

## Supersession and release disposition

GPT-002A extends GPT-002 only for schema 4.0; it does not supersede the legacy contract. Action OpenAPI 3.0.0 and Builder v1.3 are repository review candidates; the deployed locked GPT remains on Action 2.9.2/Builder v1.2 until separately authorized installation. No tag or release is created before owner acceptance and merge. No production artifact, live data change, or deployment record exists for this implementation task.
