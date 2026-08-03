# Strength AI current project state

**Status: Current — Reference**  
**Last updated: 2026-08-03**

## Purpose and authority

Strength AI, also called the Adaptive Training System, is a private adaptive strength-training application and coaching system in `niallfagan/adaptive-training-app`. GitHub is the durable source of truth for implementation, current documentation, GPT source documents, catalog artifacts, milestone history, and tracked follow-up work. Read GitHub directly for current branches, pull requests, and commits; do not copy transient task state here.

Issue #9 production recovery succeeded from main SHA `7c636ce773bd6e64110024304f4b8432a98cfcfc` in focused Functions [run 30766330625](https://github.com/niallfagan/adaptive-training-app/actions/runs/30766330625), establishing the exact five-Function boundary. Production acceptance then started, controlled, noted, and finished structured workout `imported_workout_1785704246833_6fa1nj` dated 2026-08-02. That completed workout remains preserved. Acceptance exposed presentation and interaction defects now addressed on a draft-PR-only implementation branch; the correction is not deployed and requires separately authorized deployment and resumed production acceptance.

## Current system

- React/TypeScript/Vite progressive web application
- Firebase Authentication and user-scoped Firestore data
- Node.js 22 second-generation Cloud Functions and coaching API
- private Strength AI GPT connected through GPT Actions
- governed canonical exercise, equipment, and alias catalog
- Firebase Hosting production app: `https://adaptive-training-app-48892.web.app`
- Firebase project: `adaptive-training-app-48892`
- production-isolated local Auth, Firestore, and Functions emulators with Playwright Chromium automation against the dedicated `demo-strength-ai-local` project

The local browser foundation resets and seeds a fixed synthetic authenticated user and workout, serves the current branch with Vite, exercises the rendered application in Chromium, surfaces browser failures and non-loopback requests, and tears down without deployment. Its frontend and Admin safeguards reject production, remote, credentialed, or incomplete emulator configuration. See [local browser testing](app/current/LOCAL_BROWSER_TESTING.md). This local capability does not describe or alter production deployment state.

Ordinary pull requests run `npm test`, the automatically discovered deterministic fast-test class, on Node 22 before separate lint and build checks. The local emulator seeder resolves exercise identities through the current generated catalog before emulator reset or writes; this narrow guard enforces canonical ID/name integrity without claiming workout-schema validity or representative fixture coverage.

Materially relevant pull requests also run the foundation on Node 22 through the path-scoped **Browser evidence** workflow. It places final or review-candidate screenshots, reports, failure diagnostics, logs, and a run/head-specific manifest in a private three-day GitHub Actions artifact for proportionate independent review. The workflow uses no production credentials or services, does not make the owner an evidence courier, does not run for every pull request, and does not turn browser evidence into deployment or production evidence.

The Mobile Navigation Pilot is implemented, merged through PR #31, Hosting-deployed, and production-accepted: every authenticated width has a persistent `More | Check In | Workout` bottom bar, comfortably wide desktops retain the complementary sidebar, More opens the Exercises/Locations/History/Settings drawer, and `/locations` directly reuses the existing location-management component. The product owner accepted the production result on 2026-07-27 with no known functional blocker.

PR #35 introduced Exercise Search Mini and was Hosting-deployed, and PR #36 corrected Warm-Up recognition. The final merged state at main SHA `7703ba801790ec7eb7c8c454db65531503635c45` is Hosting-deployed and production-accepted: current-Workout exercise-title links, exact current-workout names in Warm-Up, conservative auxiliary movements, singular and plural thoracic-rotation wording, and Cooldown recognition work; surrounding ordinary prose and History remain unlinked; external navigation remains safe; and workout behavior and state remain unchanged. The production test workout used for acceptance was permanently deleted through the strict-marker cleanup UI, so no test production data remains. No deployment remains pending for this feature.

A separately observed Strength AI GPT `getCoachingContext` Action `ResponseTooLargeError` is a coaching-context/API payload issue, not an Exercise Search defect, and did not block Exercise Search Mini production acceptance.

The application is effectively single-user. The current athlete is the product owner. Multi-user identity, tenancy, roles, profile storage, and coach/admin access are deferred; current user-specific assumptions therefore remain in configuration, rules, GPT material, and the athlete profile.

## Current application assumptions

Implemented and production-accepted capabilities include readiness capture; training locations/equipment; coaching-context and canonical-library reads; planned-workout create and full-replacement revise; workout start, completion, and cancellation; set logging and history; warm-up/cooldown display when present; and owner-only explicit test-workout loading, identification, and verified cleanup. Current UI and lifecycle behavior must be verified in source before an individual accepted design item is described as implemented.

Test workouts use optional boolean `isTestWorkout`; only strict true identifies one, and no existing-data migration is required. They intentionally remain visible to ordinary coaching/history/progression reads until promptly deleted by the owner.

Issue #9 schema-4 structured workout protocols and the owner test-workout loader correction are merged into `main`. The implementation provides schema-isolated create/revise persistence; strict prescription and command validation; callable-only foreground execution; timestamp-derived protocol attempts; one active clock; explicit subordinate outcomes and numeric-actual correction; AMRAP/ForTime aggregates; frozen early/exception boundaries; partial-preserving workout close; user-owned exercise and protocol notes; History/coaching summaries; and nested marked-test insertion and verified cleanup. Production recovery has established that all runtime callables work, but resumed acceptance exposed defects in delayed start presentation, phase countdowns, whole-page command loading, paused early finish, athlete-facing terminology, protocol/workout status distinction, completion confirmation, and exact History navigation. The current correction addresses those defects and changes Block A of the acceptance fixture to `EX0323` / `Jumping Jack`. Audio, notifications, haptics, background behavior, production data, deployment, and the live Strength AI GPT are unchanged by this repository task.

The current React/Firebase application is production-deployed, but repository documents are not live-state telemetry. Verify repository, Firebase, and deployment records before changing production.

## Current GPT baseline

The currently deployed Final Locked baseline comprises GPT-001 through GPT-006 (with GPT-005 represented by the Builder document and exact text) and Action OpenAPI 2.9.2. The Issue #9 review candidate adds GPT-002A for schema-4 protocol payloads, Builder v1.3, GPT-006 v1.2, and Action OpenAPI 3.0.0. Those repository artifacts are deployment-pending and are not claimed as installed in the live Strength AI GPT. The GPT reads live coaching context and canonical records, creates or revises complete planned workouts, and must not claim persistence without Action confirmation.

## Current catalog baseline

Catalog v1.1 and v1.2 migrations are recorded complete. Current known decisions include exact exercise ID/name pairing, canonical equipment/aliases, implicit/non-equipment treatment of bodyweight/floor/wall, exclusion of `carry_space`, `TRX Bands` presentation for `suspension_trainer`, and `Air / Assault Bike` presentation. The committed generated projections, application projections, manifests, reconciliation data, and scripts are the implemented baseline. A complete committed reviewed source-input layer is not present and is tracked as a governance gap.

## Governance and deferred work

Current app, catalog, and GPT documents are separate. Executable authority, current guidance, deployment artifacts, historical evidence, archive, and backlog have distinct roles. The product owner retains outcome, scope, acceptance, merge, and deployment authority and may grant bounded class-based production authority; ChatGPT Project supports product definition and initial or cumulative independent review; Codex owns repository engineering execution and may perform only expressly allowlisted live actions within an active authorization; and Strength AI GPT remains the workout-coaching/Action layer. Qualifying substantial work now uses early internal requirement-to-implementation-and-proof traceability, acceptance coverage before aggregate success claims, a distinct adversarial cross-layer sweep, and implementation-candidate terminology. Repository governance assigns agent-execution rules to `AGENTS.md`, cross-system owner procedure to `docs/OWNER_WORKFLOW.md`, and milestone and evidence standards to `docs/history/README.md`; external Project sources are migration inputs when approved requirements are promoted, not parallel repository authority.

Every patch now requires owner launch approval, while the small-and-clear path is limited to qualifying non-patch work with no production release or delegated merge or deployment authority implicated. The approved class-based model allows one patch launch to authorize a bounded live iteration loop without an intervening independent review and allows an independently accepted enhancement or milestone to enter a bounded deployment iteration window after explicit first-live-release authorization. Production-requiring work still requires one cumulative independent review, owner live inspection, and explicit completion acceptance before formal closeout. For work requiring no deployment or live-app inspection, implementation acceptance and operational closeout may occur together after the owner explicitly accepts the result. Hard stops continue to protect genuine records, security, IAM, destructive migrations, unapproved boundaries, recovery certainty, and exact marked-test cleanup.

Codex Desktop in the existing local Strength AI project is the ordinary repository-writing and iterative-validation environment. Codex Cloud is limited to read-only investigation, independent clean-environment verification, and parallel disposable analysis without publication. GitHub also holds the canonical non-controlling workflow-improvement family under `docs/history/workflow-improvements/`; ordinary Codex tasks do not read it unless explicitly scoped to process improvement or governance promotion. New milestones use commits, pull requests, tags/releases where appropriate, concise closeout records, acceptance evidence, and artifact manifests—not repository ZIPs as the permanent record.

Deferred work includes multi-user architecture, separation of universal doctrine from athlete-specific policy/runtime state, migration of reviewed follow-ups into GitHub Issues after this documentation PR, catalog input provenance, and technical cleanup candidates such as `metadata.json`, `users.json`, duplicate Firebase client configuration, legacy v7 files, and `firebase-blueprint.json` authority/freshness.

For repository-dependent work read `README.md`, `AGENTS.md`, `docs/START_HERE.md`, this file, `docs/DOCUMENTATION_AUTHORITY.md`, `docs/OWNER_WORKFLOW.md`, then relevant current subsystem documentation. Use milestone/archive records only for historical questions. Update this file only when architecture, deployment assumptions, GPT/catalog baselines, governance, or major limitations materially change.

## Deployment automation baseline

The manual-only, current-main-SHA-guarded GitHub Actions workflows for Hosting, Functions, Firestore rules, Firestore indexes, and the boundary-separated full release are operationally accepted. The earlier incomplete target and invoker-policy failures are historical: the least-privilege IAM recovery was applied, and focused Functions [run 30766330625](https://github.com/niallfagan/adaptive-training-app/actions/runs/30766330625) successfully deployed the exact `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout` boundary from main SHA `7c636ce773bd6e64110024304f4b8432a98cfcfc`.

Issue #9 resumed production acceptance created and completed `imported_workout_1785704246833_6fa1nj` dated 2026-08-02, verifying start, protocol control, exercise-note persistence, and workout finish. The completed workout must remain preserved while the resulting UX correction is reviewed, separately deployed, and accepted. Earlier owner acceptance for Exercise Search Mini, the Mobile Navigation Pilot, and the test-workout capability remains unchanged. Repository documentation remains a record rather than live-state telemetry.

The guarded production workflows remain deliberate manual `workflow_dispatch` operations in current practice. The installed GitHub connector can merge an exact pull-request head and inspect Actions state but exposes no initial workflow-dispatch operation; no governed authenticated Codex production-browser path, automatic production smoke check, or direct rollback workflow is established. The approved bounded iteration model is therefore governance-ready but not fully technically active. The earlier deferred custom-control-plane investigation created no production capability, service, GitHub App, Auth0 configuration, cloud project, credential, or permission. Activation requires a narrow, supportable dispatch route plus verified production inspection, permission, smoke-verification, cleanup, and rollback prerequisites; it does not authorize reviving the historical custom design.

The workflows use short-lived Workload Identity Federation and boundary-specific deployment identities. `coachingApi` runs as `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`; the four callables bind no secrets or custom runtime identity. The Functions deployer has the narrow Cloud Run service-policy permissions required for callable invoker bindings rather than broader Cloud Run Admin or Cloud Functions Admin. No permanent Google credential or `FIREBASE_TOKEN` is used.
