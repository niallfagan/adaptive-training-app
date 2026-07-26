# Strength AI current project state

**Status: Current — Reference**  
**Last updated: 2026-07-25**

## Purpose and authority

Strength AI, also called the Adaptive Training System, is a private adaptive strength-training application and coaching system in `niallfagan/adaptive-training-app`. GitHub is the durable source of truth for implementation, current documentation, GPT source documents, catalog artifacts, milestone history, and tracked follow-up work. Read GitHub directly for current branches, pull requests, and commits; do not copy transient task state here.

The currently verified Firebase Hosting production application baseline is main SHA `c81d3776886d0d610beae21aa219ece48a5404e2`, deployed to `https://adaptive-training-app-48892.web.app` for the initial-navigation enhancement. Firestore rules remain verified at workout-stabilization SHA `1fe614e164ed6b99055f4a28a4e053eaff31de24`, while Cloud Functions and Firestore indexes remain on their prior accepted deployments. Current executable behavior and deployment state must still be verified before consequential work.

## Current system

- React/TypeScript/Vite progressive web application
- Firebase Authentication and user-scoped Firestore data
- Node.js 22 second-generation Cloud Functions and coaching API
- private Strength AI GPT connected through GPT Actions
- governed canonical exercise, equipment, and alias catalog
- Firebase Hosting production app: `https://adaptive-training-app-48892.web.app`
- Firebase project: `adaptive-training-app-48892`

The application is effectively single-user. The current athlete is the product owner. Multi-user identity, tenancy, roles, profile storage, and coach/admin access are deferred; current user-specific assumptions therefore remain in configuration, rules, GPT material, and the athlete profile.

## Current application assumptions

Implemented repository capabilities include readiness capture; training locations/equipment; coaching-context and canonical-library reads; planned-workout create and full-replacement revise; workout start, completion, and cancellation; set logging and history; warm-up/cooldown display when present; and owner-only explicit test-workout loading, identification, and verified cleanup. The test-workout implementation requires a future separately authorized Hosting and Firestore-rules deployment before it changes production. Current UI and lifecycle behavior must be verified in source before an individual accepted design item is described as implemented.

Test workouts use optional boolean `isTestWorkout`; only strict true identifies one, and no existing-data migration is required. They intentionally remain visible to ordinary coaching/history/progression reads until promptly deleted by the owner.

The current React/Firebase application is production-deployed, but repository documents are not live-state telemetry. Verify repository, Firebase, and deployment records before changing production.

## Current GPT baseline

The approved Final Locked baseline comprises GPT-001 through GPT-006 (with GPT-005 represented by the Builder document and exact text) and Action OpenAPI 2.9.2. The GPT reads live coaching context and canonical records, creates or revises complete planned workouts, and must not claim persistence without Action confirmation. These documents are locked against substantive unapproved revision; evidence-supported administrative corrections are separately controlled.

## Current catalog baseline

Catalog v1.1 and v1.2 migrations are recorded complete. Current known decisions include exact exercise ID/name pairing, canonical equipment/aliases, implicit/non-equipment treatment of bodyweight/floor/wall, exclusion of `carry_space`, `TRX Bands` presentation for `suspension_trainer`, and `Air / Assault Bike` presentation. The committed generated projections, application projections, manifests, reconciliation data, and scripts are the implemented baseline. A complete committed reviewed source-input layer is not present and is tracked as a governance gap.

## Governance and deferred work

Current app, catalog, and GPT documents are separate. Executable authority, current guidance, deployment artifacts, historical evidence, archive, and backlog have distinct roles. The product owner retains outcome, scope, acceptance, merge, and deployment authority; ChatGPT Project supports product definition and independent review; Codex owns repository engineering execution; and Strength AI GPT remains the workout-coaching/Action layer. Repository governance assigns agent-execution rules to `AGENTS.md`, cross-system owner procedure to `docs/OWNER_WORKFLOW.md`, and milestone and evidence standards to `docs/history/README.md`; external Project sources are migration inputs when approved requirements are promoted, not parallel repository authority. New milestones use commits, pull requests, tags/releases where appropriate, concise closeout records, acceptance evidence, and artifact manifests—not repository ZIPs as the permanent record.

Deferred work includes multi-user architecture, separation of universal doctrine from athlete-specific policy/runtime state, migration of reviewed follow-ups into GitHub Issues after this documentation PR, catalog input provenance, and technical cleanup candidates such as `metadata.json`, `users.json`, duplicate Firebase client configuration, legacy v7 files, and `firebase-blueprint.json` authority/freshness.

For repository-dependent work read `README.md`, `AGENTS.md`, `docs/START_HERE.md`, this file, `docs/DOCUMENTATION_AUTHORITY.md`, `docs/OWNER_WORKFLOW.md`, then relevant current subsystem documentation. Use milestone/archive records only for historical questions. Update this file only when architecture, deployment assumptions, GPT/catalog baselines, governance, or major limitations materially change.

## Deployment automation baseline

The manual-only, current-main-SHA-guarded GitHub Actions workflows for Hosting, Functions, Firestore rules, Firestore indexes, and the boundary-separated full release are operationally accepted. Hosting currently serves main SHA `c81d3776886d0d610beae21aa219ece48a5404e2` in project `adaptive-training-app-48892`; the Hosting-only deployment completed successfully in [run 30038379979](https://github.com/niallfagan/adaptive-training-app/actions/runs/30038379979). Product-owner production acceptance passed on 2026-07-23: an active Planned or In Progress workout opens Today; otherwise the app opens Readiness Check-In; the empty Today page no longer shows “Go to Settings”; and Settings remains available through normal navigation.

Firestore rules remain verified at workout-stabilization SHA `1fe614e164ed6b99055f4a28a4e053eaff31de24`, deployed through the `firestore:rules` boundary from 2026-07-16T19:38:08Z to 2026-07-16T19:39:21Z. Cloud Functions and Firestore indexes remain on their prior accepted deployments. The initial-navigation enhancement intentionally deployed Firebase Hosting only; it required no Functions source-behavior, Firestore rules, index, catalog, or production-data change.

Owner-approved deployment remains a separate manual GitHub workflow dispatch. The deferred Codex dispatch feasibility investigation created no production capability, service, GitHub App, Auth0 configuration, cloud project, credential, or permission; any future revisit requires then-current capability review and fresh authorization.

The workflows use short-lived Workload Identity Federation and boundary-specific deployment identities. `coachingApi` runs as `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`. No permanent Google credential or `FIREBASE_TOKEN` is used. Merging later documentation-only commits may move repository `main` without changing the production application revision and does not require deployment. The workout-stabilization production acceptance confirmed cancellation of a previously failing GPT-created workout; mixed Completed/Skipped-set preservation was accepted from Firestore emulator regression coverage rather than manual production reproduction.
