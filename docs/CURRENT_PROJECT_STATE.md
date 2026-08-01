# Strength AI current project state

**Status: Current — Reference**  
**Last updated: 2026-08-01**

## Purpose and authority

Strength AI, also called the Adaptive Training System, is a private adaptive strength-training application and coaching system in `niallfagan/adaptive-training-app`. GitHub is the durable source of truth for implementation, current documentation, GPT source documents, catalog artifacts, milestone history, and tracked follow-up work. Read GitHub directly for current branches, pull requests, and commits; do not copy transient task state here.

The verified Issue #9 Hosting and Firestore-rules production baseline remains main SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef`. PR #42 corrected the Functions release boundary and was squash-merged as `79600d8407522819b551de68a19a129784c7f10e`; focused Functions [run 30719468591](https://github.com/niallfagan/adaptive-training-app/actions/runs/30719468591) then updated `coachingApi` from that SHA but failed after creating the four schema-4 callables far enough to reach their Cloud Run invoker-policy step. Their exact current presence and policy state remain to be verified in Google Cloud. Production acceptance workout `imported_workout_1785615338184_9ydyy5` remains preserved; no retry, cleanup, or resumed acceptance has occurred.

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

Issue #9 schema-4 structured workout protocols and the owner test-workout loader correction are merged into `main` at `16cbcaa0dab8cb30934551b11a31cee2dc92acef`. The implementation adds schema-isolated create/revise persistence; strict prescription and command validation; callable-only foreground execution; timestamp-derived protocol attempts; one active clock; explicit manual round/step/item/segment outcomes and numeric-actual correction; AMRAP/ForTime aggregates; frozen early/exception boundaries; partial-preserving workout close; boundary-only automatic summaries; user-owned `exerciseNotes`; visible `Finished!` block and Cluster/RestPause controls; History/coaching summaries; and nested marked-test insertion and verified cleanup. The first controlled production acceptance exposed an incomplete Functions target; PR #42 corrected both guarded workflows to the exact five-Function set and added source-to-workflow reconciliation. The subsequent focused run exposed a second, independent deployment-identity gap: Firebase CLI `14.22.0` could create the callables but the Functions deployer lacked `run.services.setIamPolicy` for their underlying Cloud Run invoker bindings. Audio, sound, notifications, haptics, lock-screen behavior, background alerts, and background execution are not included. Repository implementation is complete; one-time IAM correction, production recovery, and resumed acceptance remain pending, and the live Strength AI GPT is unchanged.

The current React/Firebase application is production-deployed, but repository documents are not live-state telemetry. Verify repository, Firebase, and deployment records before changing production.

## Current GPT baseline

The currently deployed Final Locked baseline comprises GPT-001 through GPT-006 (with GPT-005 represented by the Builder document and exact text) and Action OpenAPI 2.9.2. The Issue #9 review candidate adds GPT-002A for schema-4 protocol payloads, Builder v1.3, GPT-006 v1.2, and Action OpenAPI 3.0.0. Those repository artifacts are deployment-pending and are not claimed as installed in the live Strength AI GPT. The GPT reads live coaching context and canonical records, creates or revises complete planned workouts, and must not claim persistence without Action confirmation.

## Current catalog baseline

Catalog v1.1 and v1.2 migrations are recorded complete. Current known decisions include exact exercise ID/name pairing, canonical equipment/aliases, implicit/non-equipment treatment of bodyweight/floor/wall, exclusion of `carry_space`, `TRX Bands` presentation for `suspension_trainer`, and `Air / Assault Bike` presentation. The committed generated projections, application projections, manifests, reconciliation data, and scripts are the implemented baseline. A complete committed reviewed source-input layer is not present and is tracked as a governance gap.

## Governance and deferred work

Current app, catalog, and GPT documents are separate. Executable authority, current guidance, deployment artifacts, historical evidence, archive, and backlog have distinct roles. The product owner retains outcome, scope, acceptance, merge, and deployment authority; ChatGPT Project supports product definition and independent review; Codex owns repository engineering execution; and Strength AI GPT remains the workout-coaching/Action layer. Repository governance assigns agent-execution rules to `AGENTS.md`, cross-system owner procedure to `docs/OWNER_WORKFLOW.md`, and milestone and evidence standards to `docs/history/README.md`; external Project sources are migration inputs when approved requirements are promoted, not parallel repository authority.

Codex Desktop in the existing local Strength AI project is the ordinary repository-writing and iterative-validation environment. Codex Cloud is limited to read-only investigation, independent clean-environment verification, and parallel disposable analysis without publication. GitHub also holds the canonical non-controlling workflow-improvement family under `docs/history/workflow-improvements/`; ordinary Codex tasks do not read it unless explicitly scoped to process improvement or governance promotion. New milestones use commits, pull requests, tags/releases where appropriate, concise closeout records, acceptance evidence, and artifact manifests—not repository ZIPs as the permanent record.

Deferred work includes multi-user architecture, separation of universal doctrine from athlete-specific policy/runtime state, migration of reviewed follow-ups into GitHub Issues after this documentation PR, catalog input provenance, and technical cleanup candidates such as `metadata.json`, `users.json`, duplicate Firebase client configuration, legacy v7 files, and `firebase-blueprint.json` authority/freshness.

For repository-dependent work read `README.md`, `AGENTS.md`, `docs/START_HERE.md`, this file, `docs/DOCUMENTATION_AUTHORITY.md`, `docs/OWNER_WORKFLOW.md`, then relevant current subsystem documentation. Use milestone/archive records only for historical questions. Update this file only when architecture, deployment assumptions, GPT/catalog baselines, governance, or major limitations materially change.

## Deployment automation baseline

The manual-only, current-main-SHA-guarded GitHub Actions workflows for Hosting, Functions, Firestore rules, Firestore indexes, and the boundary-separated full release are operationally accepted. Main SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef` was deployed successfully through Firestore rules [run 30715062651](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715062651), Functions [run 30715221490](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715221490), and Hosting [run 30715802372](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715802372), but the Functions boundary included only `coachingApi`. Main SHA `79600d8407522819b551de68a19a129784c7f10e` corrected that target. Focused Functions run 30719468591 validated and attempted the exact five-Function boundary, updated `coachingApi`, and reached creation of all four callables, then failed while setting their Cloud Run service IAM policies. The Functions boundary is therefore partially deployed and is not operationally accepted.

Issue #9 production acceptance created and rendered `imported_workout_1785615338184_9ydyy5`; Start Workout then returned `internal` on desktop and phone. That production test workout must remain preserved until an owner-approved Functions redeployment and resumed acceptance verify start, protocol control, exercise-note save, and finish. Earlier owner acceptance for Exercise Search Mini, the Mobile Navigation Pilot, and the test-workout capability remains unchanged. Repository documentation remains a record rather than live-state telemetry.

Owner-approved deployment remains a separate manual GitHub workflow dispatch. The deferred Codex dispatch feasibility investigation created no production capability, service, GitHub App, Auth0 configuration, cloud project, credential, or permission; any future revisit requires then-current capability review and fresh authorization.

The workflows use short-lived Workload Identity Federation and boundary-specific deployment identities. The exact Functions boundary is `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. `coachingApi` runs as `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`; the four callables bind no secrets or custom runtime identity. The documented Functions deployer posture supports Cloud Functions create/update, required service-account impersonation, and secret-metadata inspection, but it does not include Cloud Run service IAM mutation. Recovery requires a project-level custom role bound only to `github-deploy-functions@adaptive-training-app-48892.iam.gserviceaccount.com` with `run.services.getIamPolicy` and `run.services.setIamPolicy`; broader Cloud Run Admin and Cloud Functions Admin roles are not justified. No permanent Google credential or `FIREBASE_TOKEN` is used.
