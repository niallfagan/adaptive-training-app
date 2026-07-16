# Changelog

## 2026-07-16

- Implementation complete; deployment pending separate product-owner approval: tightened workout lifecycle Firestore rules so GPT-created workouts with valid `planVersion` can be cancelled or completed while cancellation remains limited to Planned/In Progress workouts and pending-set skip batches.
- Corrected the shared workout validator `blockLabel` error wording to match the inclusive 32-character contract and added 31/32/33-character regression coverage.

## 2026-07-15

- Closed the Phase 1 Codex deployment-dispatch feasibility investigation as deferred, without implementing or dispatching any production capability; manual GitHub deployment remains authoritative.
- Recorded narrow revisit criteria, separated preview/preflight/toolchain/bundle proposals, and added governed Codex-to-ChatGPT Library or ZIP handoff rules.
- Completed and verified the deployment-automation milestone in production for application commit `5df594d78ece550faec798ad209561dee487918c`: Hosting, `coachingApi`, Firestore rules, Firestore indexes, and the controlled full release all succeeded.
- Recorded the final least-privilege deployment/runtime IAM disposition, successful production checks, safe failed attempts and corrections, and the next approved operations workstream.
- Clarified that implementation review, deployment approval, and final post-deployment documentation closeout are separate gates.

## 2026-07-14

- Fixed the deployment composite-action project-number contract after the first Hosting attempt failed safely during template validation, before Google authentication or deployment.
- Updated every workflow checkout pin to official `actions/checkout` v7.0.0 at reviewed SHA `9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0` (Node.js 24).
- Replaced the private-repository current-main `git fetch` guard with a read-only GitHub API SHA comparison after the second Hosting attempt failed safely before dependencies, Google authentication, or deployment.
- Updated deployment artifacts to official `actions/upload-artifact` v7.0.1 at reviewed SHA `043fb46d1a93c77aae656e7c1c64a875d1fc6a0a` (Node.js 24), and map skipped deployment outcomes to `not-run`.


## 2026-07-13

- Added manual-only, Workload Identity Federation production workflows for Hosting, Functions, Firestore rules/indexes, and a controlled full release.
- Configured `coachingApi` to use a dedicated runtime service account on its next authorized deployment.
- Added deployment security, operations, architecture, and milestone evidence; production was not changed.
- Added automatic read-only pull-request builds and deployment-safety validation, and moved pinned Firebase CLI installation before production authentication.


## 2026-07-12

- Established documentation authority, current/reference/history/archive layers, ADRs, milestone records, and the locked GPT baseline.
- Migrated reusable root documentation into current app and catalog documentation.

## 2026-07-10

- [GPT Final Locked v1.0 closeout](docs/history/milestones/2026-07-gpt-final-locked-v1.0/CLOSEOUT.md).

## 2026-07

- [Catalog v1.2 milestone closeout](docs/history/milestones/2026-07-catalog-v1.2/CLOSEOUT.md).
