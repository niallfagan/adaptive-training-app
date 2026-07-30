# Strength AI current project state

**Status: Current — Reference**  
**Last updated: 2026-07-30**

## Purpose and authority

Strength AI, also called the Adaptive Training System, is a private adaptive strength-training application and coaching system in `niallfagan/adaptive-training-app`. GitHub is the durable source of truth for implementation, current documentation, GPT source documents, catalog artifacts, milestone history, and tracked follow-up work. Read GitHub directly for current branches, pull requests, and commits; do not copy transient task state here.

The currently verified Firebase Hosting production application baseline is main SHA `7d6f2ec0cd319668f6f6b417dc03ba4a0932be82`, deployed to `https://adaptive-training-app-48892.web.app` for the Mobile Navigation Pilot. Firestore rules include the strict test-marker protections deployed for PR #25, while Cloud Functions and Firestore indexes remain on their prior accepted deployments. Current executable behavior and deployment state must still be verified before consequential work.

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

The Exercise Search Mini enhancement from PR #35 is merged and Hosting-deployed. Production acceptance confirmed exercise-title links and cooldown linking but identified a narrow warm-up recognition defect. A post-deployment patch now recognizes exact names from the current workout plus the observed conservative auxiliary movements and singular/plural thoracic-rotation wording; patch deployment remains pending separate authorization. The feature is informational, creates no backend writes or stored images, and is intentionally absent from History.

The application is effectively single-user. The current athlete is the product owner. Multi-user identity, tenancy, roles, profile storage, and coach/admin access are deferred; current user-specific assumptions therefore remain in configuration, rules, GPT material, and the athlete profile.

## Current application assumptions

Implemented and production-accepted capabilities include readiness capture; training locations/equipment; coaching-context and canonical-library reads; planned-workout create and full-replacement revise; workout start, completion, and cancellation; set logging and history; warm-up/cooldown display when present; and owner-only explicit test-workout loading, identification, and verified cleanup. Current UI and lifecycle behavior must be verified in source before an individual accepted design item is described as implemented.

Test workouts use optional boolean `isTestWorkout`; only strict true identifies one, and no existing-data migration is required. They intentionally remain visible to ordinary coaching/history/progression reads until promptly deleted by the owner.

The current React/Firebase application is production-deployed, but repository documents are not live-state telemetry. Verify repository, Firebase, and deployment records before changing production.

## Current GPT baseline

The approved Final Locked baseline comprises GPT-001 through GPT-006 (with GPT-005 represented by the Builder document and exact text) and Action OpenAPI 2.9.2. The GPT reads live coaching context and canonical records, creates or revises complete planned workouts, and must not claim persistence without Action confirmation. These documents are locked against substantive unapproved revision; evidence-supported administrative corrections are separately controlled.

## Current catalog baseline

Catalog v1.1 and v1.2 migrations are recorded complete. Current known decisions include exact exercise ID/name pairing, canonical equipment/aliases, implicit/non-equipment treatment of bodyweight/floor/wall, exclusion of `carry_space`, `TRX Bands` presentation for `suspension_trainer`, and `Air / Assault Bike` presentation. The committed generated projections, application projections, manifests, reconciliation data, and scripts are the implemented baseline. A complete committed reviewed source-input layer is not present and is tracked as a governance gap.

## Governance and deferred work

Current app, catalog, and GPT documents are separate. Executable authority, current guidance, deployment artifacts, historical evidence, archive, and backlog have distinct roles. The product owner retains outcome, scope, acceptance, merge, and deployment authority; ChatGPT Project supports product definition and independent review; Codex owns repository engineering execution; and Strength AI GPT remains the workout-coaching/Action layer. Repository governance assigns agent-execution rules to `AGENTS.md`, cross-system owner procedure to `docs/OWNER_WORKFLOW.md`, and milestone and evidence standards to `docs/history/README.md`; external Project sources are migration inputs when approved requirements are promoted, not parallel repository authority.

Codex Desktop in the existing local Strength AI project is the ordinary repository-writing and iterative-validation environment. Codex Cloud is limited to read-only investigation, independent clean-environment verification, and parallel disposable analysis without publication. GitHub also holds the canonical non-controlling workflow-improvement family under `docs/history/workflow-improvements/`; ordinary Codex tasks do not read it unless explicitly scoped to process improvement or governance promotion. New milestones use commits, pull requests, tags/releases where appropriate, concise closeout records, acceptance evidence, and artifact manifests—not repository ZIPs as the permanent record.

Deferred work includes multi-user architecture, separation of universal doctrine from athlete-specific policy/runtime state, migration of reviewed follow-ups into GitHub Issues after this documentation PR, catalog input provenance, and technical cleanup candidates such as `metadata.json`, `users.json`, duplicate Firebase client configuration, legacy v7 files, and `firebase-blueprint.json` authority/freshness.

For repository-dependent work read `README.md`, `AGENTS.md`, `docs/START_HERE.md`, this file, `docs/DOCUMENTATION_AUTHORITY.md`, `docs/OWNER_WORKFLOW.md`, then relevant current subsystem documentation. Use milestone/archive records only for historical questions. Update this file only when architecture, deployment assumptions, GPT/catalog baselines, governance, or major limitations materially change.

## Deployment automation baseline

The manual-only, current-main-SHA-guarded GitHub Actions workflows for Hosting, Functions, Firestore rules, Firestore indexes, and the boundary-separated full release are operationally accepted. Hosting currently serves main SHA `7d6f2ec0cd319668f6f6b417dc03ba4a0932be82` in project `adaptive-training-app-48892`. The latest Hosting-only deployment, **Deploy Hosting to production** [run 30300994653](https://github.com/niallfagan/adaptive-training-app/actions/runs/30300994653), deployed PR #31's Mobile Navigation Pilot successfully; artifact `deployment-record-hosting-30300994653-deploy` (ID `8666571456`, digest `sha256:91c29604805e3a9e43fe491aa08540aeb00835a97cdb48e5e5f5e2e16836127c`) records the run. Cloud Functions, Firestore rules, Firestore indexes, catalog data, and live data were unchanged and remain on their separately deployed or stored baselines.

Owner production acceptance for the Mobile Navigation Pilot passed on 2026-07-27 and covered the deployed three-item navigation, More drawer, direct Locations context, responsive desktop/mobile behavior, and ordinary navigation operation. No production defect or functional blocker was identified, and no further deployment is required for this enhancement. Earlier owner acceptance for the test-workout capability remains unchanged. Repository documentation remains a record rather than live-state telemetry.

Owner-approved deployment remains a separate manual GitHub workflow dispatch. The deferred Codex dispatch feasibility investigation created no production capability, service, GitHub App, Auth0 configuration, cloud project, credential, or permission; any future revisit requires then-current capability review and fresh authorization.

The workflows use short-lived Workload Identity Federation and boundary-specific deployment identities. `coachingApi` runs as `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`. No permanent Google credential or `FIREBASE_TOKEN` is used. Merging later documentation-only commits may move repository `main` without changing the production application revision and does not require deployment. The workout-stabilization production acceptance confirmed cancellation of a previously failing GPT-created workout; mixed Completed/Skipped-set preservation was accepted from Firestore emulator regression coverage rather than manual production reproduction.
