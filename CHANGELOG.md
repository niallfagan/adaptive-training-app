# Changelog

## 2026-09-14 — Portable repository-governance reference kit

- Added a [non-controlling starter kit](docs/history/workflow-improvements/portable-starter-kit/README.md) with staged adoption, architectural reasoning, inert templates, source traceability and transfer validation for other repositories.
- Implementation candidate; no deployment required. Existing Strength AI authority and application behavior are unchanged. The portable ZIP is an external export of the validated committed source, not a repository binary.

## 2026-08-08 — Preserve standing production authority across tool provenance checks

- Distinguished the substantive patch or deployment-iteration authority governed by the repository from an execution tool's separate requirement to receive consequential authorization through a trusted direct owner message.
- Established that one direct owner authorization covers every allowlisted merge, deployment, inspection, correction, cleanup, redeployment, and rollback operation in the active window; restating unchanged authority in a fresh corrective task is transmission, not renewed approval or another lifecycle gate.
- Clarified that unhealthy or unavailable local `gh` authentication is not a universal blocker when an approved connector or other existing route can perform and verify the operation. The installed connector still exposes no initial production-workflow dispatch, so authenticated Chrome remains the current Codex dispatch path and the separate authenticated live-application inspection path.
- Preserved exact-head, current-`main`, WIF, deployment-boundary, production-isolation, genuine-record, cleanup, rollback, IAM, credential, secret, billing, and recovery safeguards. This governance-only enhancement changes no application code, workflow, Firebase resource, GitHub setting, production state, live data, or locked Strength AI GPT baseline. No deployment is required.

## 2026-08-08 — Correct structured workout execution presentation

- Restored warm-up and cooldown to schema-4 Workout and History flows, placed the complete current exercise prescription in the primary execution area for every structured family, and moved coaching, exercise notes, optional performance details, and the single optional block note into secondary controls.
- Made Start Block immediately present the optimistic Work phase, full prescription, and natural countdown without a blocking spinner while the authoritative callable reconciles. Work uses a strong green phase panel, Recovery uses amber, and seconds/minutes are displayed without unnecessary `00:00` formatting.
- Removed future set-level and result-dialog note entry while preserving stored historical notes read-only, kept one editable note per exercise, retained one compact optional block note, and replaced internal owner/protocol terminology with block, set, workout-section, and performance language.
- Expanded local browser acceptance for warm-up/cooldown placement, multi-exercise Work presentation, phase color semantics, nonblocking start feedback, block-note persistence, simplified note controls, natural duration copy, History language, and unfinished-work completion copy.
- PR #52 was expected-head guarded and squash-merged as `e79c9840c7fec79ac0b9f34b64ef48f250eccaeb`; focused Hosting [run 31275737519](https://github.com/niallfagan/adaptive-training-app/actions/runs/31275737519) deployed that exact main SHA and passed live-marker and app-shell verification.
- Bounded marked-test exercise confirmed the requested flow, phase, prescription, note, completion, and History behavior, then removed two strictly marked workouts with owned descendants and reverified zero inventory. It also exposed residual low-level History progress wording and an awkward qualified-repetition label; this follow-up replaces numeric position/exercise tokens with round/interval labels and exercise names and preserves qualified prescriptions such as `4 per side` without appending another `reps`.
- PR #53 was expected-head guarded and squash-merged as `96a7180d00f790e5e23e7cf51fd956e73d9a5040`; focused Hosting [run 31276983670](https://github.com/niallfagan/adaptive-training-app/actions/runs/31276983670) deployed that exact main SHA. A focused marked workout then confirmed athlete-facing round and exercise labels plus qualified repetition text in production History, and approved cleanup deleted its two exercises, two sets, one attempt, and one receipt before two zero-inventory confirmations.
- The cumulative Issue #9 live result is ready for independent review and owner inspection, not formal closeout. Functions, Firestore rules and indexes, schemas, IAM, secrets, genuine user records, and the locked Strength AI GPT baseline are unchanged.

## 2026-08-08 — Ensure deployed PWA updates reach existing clients

- Changed the generated service worker from prompt-based registration to automatic update activation and client claiming. This closes the production acceptance defect where a newer worker could remain waiting indefinitely because the application exposed no update prompt, leaving an authenticated client on a superseded cached bundle after a successful Hosting deployment.
- Added one application-owned registration path that reloads an open client when an updated worker activates, extended the checked production-release validator to preserve that contract, and documented the fresh-client and upgrade-path acceptance expectation.
- This Hosting-only correction was squash-merged through PR #50 as main SHA `1f417faf9db62ce1972e47d6f4c32b74b11bdd60` and deployed by focused Hosting [run 31266695814](https://github.com/niallfagan/adaptive-training-app/actions/runs/31266695814). Functions, Firestore rules and indexes, IAM, secrets, genuine user records, and the locked Strength AI GPT baseline were unchanged.

## 2026-08-06 — Synchronize lifecycle authorization and closeout governance

- Adopted the short enhancement-or-milestone first-live-release command, **“I approve the accepted candidate’s first live release. Launch deployment.”**, with the full governed merge-deploy-inspect-diagnose-correct-redeploy authority already established by the task.
- Allowed unambiguous same-task branches, SHAs, workflows, boundaries, recovery conditions, safeguards, and other variables to be incorporated by reference while preserving Codex’s exact-head, current-`main`, allowlist, recovery, and safeguard verification obligations.
- Made explicit owner acceptance of the cumulative live result automatically end production authority and authorize fresh documentation-only closeout through guarded merge, post-merge verification, reconciliation, and operational closure without another routine launch, pre-merge Project review, or closeout-merge authorization.
- Preserved nonblocking investigate-record-and-proceed authority, the distinction among independent candidate acceptance, production authority, owner live acceptance, and operational closure, and all security, genuine-record, migration, compatibility, data-loss, IAM, secret, billing, cleanup, deployment-verification, and rollback hard stops.
- This documentation-only governance enhancement changes no application code, deployment or security configuration, Firebase state, production system, live data, or locked Strength AI GPT baseline. No deployment is required.

## 2026-08-05 — Harden production identity, smoke verification, and rollback preparation

- Added a non-cacheable production Hosting build marker containing the exact guarded source SHA and workflow run identity, excluded it from service-worker precaching, and made guarded Hosting deployment fail unless bounded live checks confirm the marker and app shell.
- Extended deployment audit evidence with deployment/smoke outcomes and the observed Hosting identity; the audit fails closed unless deployment and explicit matching smoke evidence both succeed. Added checked release-control validation and fast regression coverage for build identity, stale-marker failure, bounded retry, app-shell verification, absent/malformed/non-success smoke evidence, Actions allowlist compatibility, and single-boundary revert-PR validation.
- Established the ordinary recovery path as a rehearsable, single-boundary Git revert PR from exact current `main`; the verifier requires the candidate tree to equal Git's clean inverse of the selected commit while preserving file-set and boundary safeguards. Separate merge/deployment authority is still required before the matching focused workflow. Direct rollback workflow and CLI/PAT parity remain optional.
- Applied compatible GitHub Free hardening outside the repository: squash-only merging, production-environment deployment restricted to `main`, selective Actions permissions, and full-SHA enforcement. The read-only workflow-token and prohibition on Actions-created/approved PRs were preserved. Paid branch protection remains an accepted procedural risk.
- Independent review accepted PR [#47](https://github.com/niallfagan/adaptive-training-app/pull/47) at exact head `2e25a0c2ad422c8b3cb55341f3605f8420f5f768`; it was expected-head guarded squash-merged as `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`. Hosting-only production [run 31060147406](https://github.com/niallfagan/adaptive-training-app/actions/runs/31060147406) then deployed that exact commit and passed deployment, live-marker, and app-shell smoke verification on attempt 1.
- The product owner inspected the live application and accepted the cumulative result as complete on 2026-08-05 America/Chicago. The release changed Hosting only: no Functions, Firestore rules or indexes, IAM, secrets, live data, GitHub settings or plan, or Strength AI GPT configuration changed, and the inspection created or changed no production record.

## 2026-08-05 — Authorize the governed Codex Chrome production pathway

- Recognized authenticated Chrome controlled from Codex Desktop as the verified Codex-capable route for deliberate GitHub Actions dispatch and authenticated production application inspection, subject to active class-based authorization, session preflight, exact current-main SHA, workflow evidence, genuine-data protection, and explicit observability limits.
- Clarified that bounded corrective work may continue in the current Codex task after it safely re-establishes verified latest `main` as a clean baseline and creates a new corrective branch. A fresh task is required only when that baseline cannot be proven, a new product outcome begins, or formal post-acceptance closeout begins; active authorization carries through either corrective-task route without renewed owner approval.
- Required every Codex-managed merge to use an exact-head-SHA-guarded squash operation with authoritative GitHub state verified immediately before and after merge; this safeguard does not grant merge authority.
- Reconciled owner workflow, deployment security and operations, current project state, local-browser separation, repository orientation, and residual backlog context without adding a parallel authority. This governance-only enhancement changes no application code, workflow, GitHub setting, Firebase configuration, production system, live data, or locked Strength AI GPT baseline. No deployment is required.

## 2026-08-03 — Synchronize traceability and class-based production governance

- Added early internal requirement-to-implementation-and-proof traceability for milestone-scale or comparably consequential substantial work, acceptance coverage before aggregate test-success claims, and a distinct adversarial cross-layer acceptance sweep while keeping ordinary patches and bounded features proportionate.
- Replaced premature completion language with implementation candidate, implementation accepted for first live release, live result candidate, repository accepted, and operationally closed states; pre-release review corrections remain in the same task and Draft PR.
- Established the Project Operating Playbook v1.8 patch, enhancement-or-milestone implementation, and first-live-release authorizations. Every patch now waits for owner launch approval; the small-and-clear path is limited to qualifying non-patch work with no production release or delegated merge or deployment authority implicated. Bounded corrective merge, deployment, inspection, marked-test, redeployment, and rollback actions may proceed without repeated routine approval only inside an expressly allowlisted, unexpired authorization; hard stops and genuine-data protection remain mandatory.
- Required one cumulative independent review of the exact deployed state, verified deployment or rollback, exact marked-test cleanup, owner live inspection, and explicit owner completion acceptance before formal closeout for production-requiring work. For work requiring no deployment or live-app inspection, implementation acceptance and operational closeout may occur together after the owner explicitly accepts the result.
- Archived WI-2026-11 and WI-2026-12 as implemented/adopted and recorded the future isolated-staging boundary before additional genuine users.
- Documented that the approved production-iteration model is not fully technically active: current GitHub production workflows still require manual `workflow_dispatch`, no governed authenticated Codex production-browser path or automatic smoke check exists, and rollback requires the intended reviewed revision to become current `main` before a focused dispatch.
- This documentation-only governance enhancement changes no application code, Firebase configuration, workflows, permissions, production state, live data, or locked Strength AI GPT baseline. No deployment is required.

## 2026-08-03 — Correct structured-protocol production-acceptance defects

- Corrected automatic protocol presentation to show immediate optimistic Work 1 while Start Protocol is pending, reconcile with the authoritative callable result without replacing the workout DOM, use phase-specific interval/work-recovery countdowns, and keep pending/error feedback local with duplicate commands disabled.
- Simplified athlete-facing execution: automatic protocols emphasize current work and essential controls; manual families use `Record Round`, `Record Step`, or `Record Chipper item` with optional details; paused `I’m finished` immediately records an early partial result; Cluster/RestPause retain detailed segment controls; internal result/status enums are replaced with ordinary language.
- Added distinct status and closeout behavior: resolved blocks show `Completed` while the workout remains `In Progress`; whole-workout finish changes the header to `Completed`, confirms saved session RPE and notes, and opens the exact workout History detail. Optional resolved-protocol notes persist independently into History and coaching context.
- Changed automatic Block A of the Issue #9 acceptance fixture to current canonical `EX0323` / `Jumping Jack`, and expanded deterministic, emulator, and browser coverage for the 3s Work / 2s Recovery / 3s Work sequence, delayed callable response, early AMRAP finish, terminology, result preservation, and direct History routing.
- Recorded successful five-Function recovery from main SHA `7c636ce773bd6e64110024304f4b8432a98cfcfc` in [run 30766330625](https://github.com/niallfagan/adaptive-training-app/actions/runs/30766330625) and the completed production acceptance workout `imported_workout_1785704246833_6fa1nj`. This patch is an implementation candidate; deployment and resumed production acceptance remain pending and require separate authorization. It does not deploy, change production state, clean up the preserved workout, or modify the live Strength AI GPT.

## 2026-08-01 — Correct structured-callable invoker IAM recovery

- Recorded the failed focused Functions deployment from main SHA `79600d8407522819b551de68a19a129784c7f10e`: [run 30719468591](https://github.com/niallfagan/adaptive-training-app/actions/runs/30719468591) validated and uploaded the exact five-Function boundary, updated `coachingApi`, and created the four schema-4 callable resources far enough to reach their underlying Cloud Run services, but failed when Firebase CLI `14.22.0` attempted to set each new service's invoker IAM policy.
- Identified the missing Cloud Run permission as `run.services.setIamPolicy`. The least-privilege durable grant is a project-level custom role for `github-deploy-functions@adaptive-training-app-48892.iam.gserviceaccount.com` containing only `run.services.getIamPolicy` and `run.services.setIamPolicy`; the read permission supports policy inspection and safe repair, while the write permission resolves the failed create step. Broader `roles/run.admin` and `roles/cloudfunctions.admin` grants are not justified.
- Added a production-recovery checklist that verifies the custom role and binding, inspects whether each callable is absent or already present without `allUsers` / `roles/run.invoker`, repairs only missing invoker bindings on existing services under separate production IAM authorization, reruns the focused workflow from exact then-current `main`, confirms all five Functions, and resumes acceptance with preserved workout `imported_workout_1785615338184_9ydyy5`.
- This corrective patch does not grant IAM, retry deployment, delete or modify production data, modify the preserved workout, or change the live Strength AI GPT. Implementation will be ready for review after publication; production recovery remains separately owner-controlled.

## 2026-08-01 — Correct structured-protocol Functions deployment boundary

- Recorded the Issue #9 production acceptance incident from main SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef`: Firestore rules [run 30715062651](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715062651), Functions [run 30715221490](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715221490), and Hosting [run 30715802372](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715802372) succeeded, and test workout `imported_workout_1785615338184_9ydyy5` was created and rendered, but Start Workout returned `internal` on desktop and phone.
- Confirmed that the Functions run executed only `functions:coachingApi` while the schema-4 frontend requires `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`; corrected both the focused Functions workflow and the full-release workflow to deploy exactly those five production Functions.
- Added an automatic export-to-workflow boundary validator that fails ordinary fast tests and the guarded pre-authentication deployment validation when a production Function is missing, extra, duplicated, or out of the approved workflow order.
- This boundary patch included no IAM change because the existing WIF and Functions-deployer evidence was initially assessed as sufficient for callables that bind no secrets or custom runtime identity. Subsequent focused run 30719468591 disproved that assessment by reaching callable creation and failing on Cloud Run invoker-policy mutation; the corrective IAM disposition and recovery procedure are recorded above. The boundary patch itself did not deploy, clean up production data, or modify the live Strength AI GPT.

## 2026-08-01 — Correct schema-4 owner test-workout insertion

- Corrected the owner-only test-workout loader to preserve the validator's explicit schema-3/schema-4 discriminant and atomically persist schema-4 workout, block, exercise, set, and import-receipt documents instead of entering the flat schema-3 importer path.
- Centralized schema-4 persistence document construction so GPT create/revise and the owner loader initialize the same planned hierarchy, lifecycle fields, canonical snapshots, and fixed set-protocol units.
- Added a narrow Firestore-rule exception for authenticated client creation of explicitly marked Planned schema-4 test workouts and their initial hierarchy while retaining callable-only schema-4 runtime mutation and strict-marker-only cleanup.
- Extended strict-marker cleanup to inventory, count, delete, and re-query workout-level protocol attempts before parent deletion; direct attempt creation and updates remain callable-only, and attempts beneath unmarked workouts remain client-undeletable.
- Added the literal production acceptance payload as a regression fixture, exact 11-write emulator coverage, rollback/idempotency/conflict/cleanup checks, and two clean full local browser runs from reset with preserved schema-3 coverage.
- This patch is implementation-complete but not deployed. It changes no production data, catalog data, live Strength AI GPT configuration, notification/audio behavior, or persisted production workout.

## 2026-07-31 — Correct Issue #9 result truthfulness and validation

- Added truthful manual unit progression and correction for FixedRounds, Ladder, Chipper, ForTime, Cluster, and RestPause, plus required AMRAP aggregate and server-derived ForTime results.
- Preserved partial attempts, boundaries, explicit unit outcomes, and numeric actuals when finishing with unresolved work; only the remaining units are skipped, automatic progress remains boundary-only, and the active clock is released atomically.
- Added explicit-save Today actual entry/correction, synchronized resolved set status/category corrections, the exact visible `Finished!` terminal label, and History owner counts that distinguish partial/exception results from skipped work.
- Based workout-close manual categories on the final preserved unit-result set, keeping unrecorded work distinct from performed partial work and reporting only genuinely skipped owners in skipped-count metadata.
- Made paused “I’m finished” unconditionally `EarlyPartial`, froze terminal boundaries before resolution, and tightened command/prescription validation against unknown, cross-variant, stale-attempt, exercise-reference, and actual-unit errors.
- Routed all user prose through per-exercise `exerciseNotes`, added selected-exercise exception entry, and expanded History/coaching summaries and all-family local acceptance evidence.
- Added no audio, notification, haptic, lock-screen, background-alert, ordinary-rest-timer, deployment, production-data, or live Strength AI GPT changes.

## 2026-07-31 — Implement timed and structured workout protocols

- Added schema 4.0 planned-workout creation/revision with explicit block persistence, seven block-protocol families, fixed Cluster/RestPause set protocols, canonical validation, strict prescription/runtime ownership, and schema-3 compatibility.
- Added authenticated callable-only foreground execution with timestamp-derived attempts, one active clock, pause/resume, cancel/reset/restart, natural and early result resolution, explicit unresolved skipping, user-owned notes, and transactional workout finish.
- Added visible Workout protocol phase/timing/current-next cues, set-segment recovery controls, and schema-aware History/coaching context. No audio, sound, notification, haptic, lock-screen, background-alert, or background-execution functionality was added.
- Extended the coaching contract with GPT-002A, Action OpenAPI 3.0.0, and updated derived Builder/knowledge routing artifacts so Strength AI GPT can prescribe schema-4 workouts without owning runtime truth.
- Added unit, service/emulator, Firestore-rule, and production-isolated browser acceptance coverage. PR #40 is merged at `ed41802eccfeb96c9c7a85ac1c003f652ba5301d`; deployment and live Strength AI GPT changes remain separately controlled and are not established by the repository merge.

## 2026-07-30 — Clarify acceptance-first testing governance

- Established an acceptance-first, risk-proportionate standard that keeps scenario, fixture, viewport, exploratory, and test-layer selection within Codex's engineering judgment while avoiding fixed counts and universal heavyweight testing.
- Distinguished fixture validity from representativeness, retained canonical exercise identity and whole-environment reset boundaries, and required acceptance-derived realistic content and meaningful negative controls where parsing, recognition, or classification risks warrant them.
- Required material evidence to distinguish local from CI checks, scripted from exploratory browser operation, screenshots generated from screenshots inspected, fixture coverage from intentional omissions, and residual or production-only uncertainty.
- This governance-only clarification changes no application code, tests, fixtures, emulator tooling, CI workflow, package script, deployment, production state, or live data. No deployment is required.

## 2026-07-30 — Enforce fast PR tests and canonical local fixture identity

- Corrected the production-isolated emulator fixture so Dumbbell Incline Bench Press uses `EX0014` and Chest-Supported Dumbbell Row uses `EX0017`, as defined by the current generated exercise catalog.
- Added a narrow generated-catalog identity guard that resolves canonical name snapshots from exercise IDs, rejects unknown or mismatched identities, and runs before emulator reset or fixture writes.
- Added automatically discovered `npm test` / `npm run test:fast` coverage for exercise-search parsing, production-isolation expected failures, browser-evidence parsing and inventory, and canonical fixture identities; ordinary pull-request validation now blocks on this fast aggregate before separate lint and build checks.
- This testing-infrastructure patch does not change production application behavior, Firebase configuration, catalog data, Strength AI GPT behavior, deployment state, or live data. No deployment is required.

## 2026-07-29 — Fix Warm-Up exercise-search recognition

- Corrected the deployed Workout learn-more feature so exact exercise names from the current workout are recognized in Warm-Up and Cooldown text.
- Added conservative recognition for the production-observed auxiliary movements and both `thoracic rotation` and `thoracic rotations`, while retaining phrase-boundary and `exercise`, `movement`, and `stretch` suffix rules.
- Added focused unit and production-isolated browser coverage for the observed Warm-Up, exact URLs, accessible labels, safe external navigation, ordinary-prose exclusion, History exclusion, and workout-state preservation.
- PR #36 corrected Warm-Up recognition and was squash-merged as main SHA `7703ba801790ec7eb7c8c454db65531503635c45`. The manual **Deploy Hosting to production** workflow deployed that SHA successfully in [run 30552388219](https://github.com/niallfagan/adaptive-training-app/actions/runs/30552388219).
- The product owner accepted the final production result on 2026-07-30: current-Workout exercise-title links, exact current-workout names in Warm-Up, conservative auxiliary movements, singular and plural thoracic-rotation wording, and Cooldown recognition work; surrounding ordinary prose and History remain unlinked; external navigation remains safe; and workout behavior and state remain unchanged.
- The production test workout used for acceptance was permanently deleted through the strict-marker cleanup UI. No test production data remains, and no further deployment is pending for Exercise Search Mini.

## 2026-07-29 — Add Workout exercise-search learn-more links

- Added a small, accessible, uncontained `↗` link beside canonical exercise names in the current Workout view, opening a safe external Google Images query for the displayed exercise name.
- Added conservative inline links for recognizable warm-up and cooldown movement phrases, with context-appropriate `stretch`, `movement`, or `exercise` query suffixes.
- Kept the feature informational and Workout-only: History, workout/set state, backend writes, Firestore contracts, catalog data, and stored or embedded exercise images are unchanged.
- Added focused query/parser coverage and production-isolated browser acceptance for link semantics, phone rendering, workout-state preservation, and History exclusion.
- PR #35 introduced Exercise Search Mini and was Hosting-deployed; the final production-accepted state includes the PR #36 Warm-Up recognition correction recorded above.

## 2026-07-29 — Organize Codex outcome and execution governance

- Organized existing repository-agent requirements under the **Codex Outcome and Execution Standards** umbrella and six concise navigation categories, with **Reference-Input Integrity** retained as a conditional addendum rather than a universal checklist.
- Defined complete but non-duplicative prompt invocation; owner DOCX-to-Codex Markdown publication; and native, minimal reference packages verified through their pinned consumer path, with manifests, hashes, and reconstruction steps required only when materially useful.
- Archived WI-2026-07 through WI-2026-10 as implemented/adopted while preserving the existing authority boundaries, launch model, Codex engineering ownership, subsystem mechanics, and empty active-observation register.
- This documentation-only governance enhancement does not change application code, Firebase configuration, Firestore rules or indexes, catalog data, Strength AI GPT behavior, deployment state, production behavior, or live data. No deployment is required.

## 2026-07-28 — Promote workflow improvements and canonical governance

- Established `docs/history/workflow-improvements/` as GitHub's canonical non-controlling workflow-improvement family, with a targeted chat-working-delta process, an empty active register, and all six approved observations archived as implemented/adopted.
- Made Codex Desktop the ordinary Strength AI repository-writing environment, limited Codex Cloud to three non-publication roles, and added durable branch or draft-PR checkpoints before unusually long or risky validation when practical.
- Added Project-owned classified reference-input branches with pinned manifests and clean-ancestry verification; runnable HTML/CSS-first UI references; complete-prompt and concise owner-handoff rules; and a strict separation between synthetic emulator fixtures and owner-created production test workouts.
- This documentation-only governance enhancement does not change application code, Firebase configuration, Firestore rules or indexes, catalog data, Strength AI GPT behavior, deployment state, production behavior, or live data. No deployment is required.

## 2026-07-27 — Implement three-item mobile navigation pilot

- Replaced the authenticated five-item mobile bar with a persistent `More | Check In | Workout` bottom navigation at every width, while retaining the complementary sidebar on comfortably wide desktops.
- Added an accessible More drawer for Exercises, Locations, History, and Settings, including route-derived current states, focus containment and restoration, inert background behavior, Escape/outside/toggle/destination dismissal, and browser-Back-first closure.
- Added a protected, direct, refresh-safe `/locations` context that reuses the existing training-location component and persistence contracts; Settings continues to expose the same component.
- Expanded production-isolated browser acceptance for phone, portrait-tablet, wide-desktop, and larger-text navigation; drawer order and focus; Locations context; initial routing across workout statuses; and In Progress state preservation.
- Made the guarded Playwright Vite launch command select equivalent Windows or POSIX environment syntax; project, hosts, ports, and production-isolation checks are unchanged.
- PR #31 was squash-merged as main SHA `7d6f2ec0cd319668f6f6b417dc03ba4a0932be82`. The manual **Deploy Hosting to production** workflow then deployed that SHA successfully in [run 30300994653](https://github.com/niallfagan/adaptive-training-app/actions/runs/30300994653), and the product owner accepted the production result on 2026-07-27 with no known functional blocker.
- The deployment changed Firebase Hosting only. It did not deploy or modify Cloud Functions, Firestore rules, Firestore indexes, catalog data, workout data, readiness data, location data, or other live data. No further deployment is required for this enhancement.

## 2026-07-26 — Add private GitHub browser-evidence handoff

- Added an automatic, positive-path-scoped Node 22 pull-request workflow that runs direct production-isolation checks and the complete Firebase emulator/Playwright workflow for changes that can materially affect the integrated rendered result.
- Added always-run private evidence upload with three-day retention, exact PR-head/run identity, success and failure diagnostics, structured browser monitoring and teardown results, and a machine-readable manifest.
- Documented the no-owner-courier boundary, proportionate ChatGPT Project inspection, autonomous local iteration, and the rule that transient GitHub browser evidence is neither committed nor treated as deployment or production evidence.
- This testing-infrastructure enhancement did not change product UI, application behavior, catalog data, Strength AI GPT behavior, Firebase production configuration, deployment state, production behavior, or live data.
- Corrected ANSI-formatted Firebase log parsing so successful emulator initialization is recognized without weakening the required Auth, Firestore, Functions/coachingApi, and browser-script evidence; also aligned the manifest inventory with GitHub artifact uploads by excluding hidden files.

## 2026-07-26 — Clarify local browser-validation operating guidance

- Defined proportionate browser-validation selection and acceptance evidence, including ordinary one-run versus repeatability-focused two-run expectations, direct rendered inspection, semantic repeatability, runtime mismatch disclosure, teardown, and transient-artifact handling.
- Clarified that production-isolation failures are hard stops and documented the narrow conditions for treating credential-free Firebase metadata lookup as a non-fatal warning. Technical commands and the browser/emulator capability are unchanged.
- This documentation-only governance enhancement did not change application code, Firebase configuration, Firestore rules, catalog data, deployment state, production behavior, or live data.

## 2026-07-26 — Production-isolated local Firebase and browser foundation

- Added one repeatable command that builds Functions, launches Auth/Firestore/Functions emulators and Vite, resets and seeds deterministic synthetic state, runs a focused Playwright Chromium workflow, captures failure evidence, and tears the stack down.
- Added fail-closed frontend and Admin/fixture safeguards that reject production-like, remote, credentialed, missing, or incomplete emulator configuration, plus direct negative tests and browser network monitoring.
- Added an emulator-only synthetic sign-in affordance; production Google Authentication behavior and Firebase configuration remain unchanged.
- Added current operating guidance and milestone evidence. No deployment is required or performed.

## 2026-07-26 — Close owner-only test-workout operations rollout

- Deployed the owner-only current-schema JSON loader, strict-marker TEST badge and cleanup eligibility, lifecycle-safe marker preservation, and verified individual/global deletion from PR #25 to Firebase Hosting and Firestore rules. Initial production acceptance passed validation, insertion, Today visibility, TEST identification, the full start/log/refresh/complete/History lifecycle, individual deletion, a two-workout global deletion, and protection of genuine workouts.
- Initial acceptance also found that the built-in example used `EX0001` / `Back Squat` instead of the live canonical `EX0001` / `Barbell Back Squat` pair. PR #26 corrected the example and replaced typed individual and global deletion phrases with previewed two-step button confirmations without changing deletion eligibility or backend orchestration.
- Deployed PR #26 Hosting-only from main SHA `d5cdc377c8681d0cdbf4bf65412c3a4f9f318a6f`. Final owner production acceptance loaded two different workouts without errors and deleted both with the new confirmation buttons. No known functional blocker remains, no test workouts were intentionally left behind, and the correction did not redeploy Cloud Functions, Firestore rules, or Firestore indexes.

## 2026-07-25 — Add explicit test-workout loading and cleanup

- Added an owner-only structured test-workout loader that reuses the current shared validator and atomic browser importer, always creates Planned workouts, and assigns `isTestWorkout: true` outside the pasted payload.
- Added a prominent TEST indicator to workout execution and replaced source/date-based cleanup eligibility with strict marker-based discovery, individual deletion, and a strongly confirmed global purge with bounded batches and verification.
- Extended Firestore rules for the optional boolean marker and marker-only parent, child, set, and import-receipt deletion authorization. Existing unmarked workouts remain valid and non-test; no migration is required.
- Test workouts intentionally remain in coaching, history, recommendation, and progression reads until the owner deletes them. Implementation is complete; Hosting and Firestore-rules deployment are pending separate authorization. No production data was changed.
- Corrected the loader's shared example factory so its exact output passes the authoritative validator, expanded deletion-flow regression coverage across batching, verification, partial failure, retry, receipts, and global outcomes, and made the create-service test robust to equivalent `ApiError` instances loaded through separate `tsx` module identities.
- Replaced Today set logging's complete parent-document rewrite with a partial timestamp update so true, false, and absent test markers—and all other immutable workout metadata—survive ordinary execution. Added emulator coverage for marked start, set logging, completion, cancellation, unmarked/false preservation, and rejected marker removal or mutation.

## 2026-07-24 — Strengthen repository-governance execution safeguards

- Clarified authority ownership: Project sources govern ChatGPT Project behavior; `AGENTS.md` governs repository-agent execution; `docs/OWNER_WORKFLOW.md` governs cross-system owner procedure; and `docs/history/README.md` governs closeout evidence.
- Added verified-baseline, fresh-task, pre-publication, published-state, actor-handoff, governing-document traceability, and evidence-chronology safeguards.
- This was a documentation-only governance change. It did not change application code, Firebase configuration, Firestore rules, catalog data, deployment state, production behavior, or live data.

## 2026-07-23 — Close Strength AI initial-navigation production rollout

- The base application URL now waits for the authenticated local-date workout query, opening Today for Planned or In Progress workouts and Readiness Check-In when no actionable workout exists. Completed and Cancelled workouts do not qualify.
- Removed the redundant no-workout Today-card action for Settings; Settings remains available through normal application navigation.
- Firebase Hosting deployment completed successfully for main SHA `c81d3776886d0d610beae21aa219ece48a5404e2` in [run 30038379979](https://github.com/niallfagan/adaptive-training-app/actions/runs/30038379979). The owner accepted the production rollout on 2026-07-23: actionable workouts open Today, no-actionable-workout states open Readiness Check-In, the empty Today page no longer shows “Go to Settings,” and Settings remains reachable through normal navigation.
- This rollout deployed Firebase Hosting only; Cloud Functions, Firestore rules, Firestore indexes, catalog data, and production data were not changed.

## 2026-07-22 — Align repository governance with Strength AI Project Workflow v9

- Clarified the distinct authority of the product owner, ChatGPT Project, Codex, and Strength AI GPT; locked GPT behavior remains a product constraint rather than repository-engineering instruction.
- Added the proportional launch model, approved authorization phrases, Codex’s autonomous engineering loop, and the limited owner-governed escalation boundary.
- Separated launch classification from patch/feature/milestone classification and defined implementation-ready, repository-accepted, and operationally-closed states without changing merge, deployment, production, security, or live-data controls.
- Confirmed that roadmap, backlog, deferred-work, and historical context do not authorize or prioritize implementation by themselves.

## 2026-07-16 — Remove obsolete development UI; synchronize shared sources before lint

- Removed obsolete owner-only development surfaces for raw structured-workout JSON import, Milestone 6 workout fixture seeding, and Milestone 9 workout-screen diagnostics while preserving the Settings Delete Test Workout admin tool and Training Locations placement.
- Added the root `prelint` hook so `npm run lint` synchronizes Functions shared sources before TypeScript validation.
- Hosting deployment completed successfully for deployed Git SHA `2809579102649503193198bda8d86a38042f84a8` through boundary `hosting:adaptive-training-app-48892` to `https://adaptive-training-app-48892.web.app` from 2026-07-16T21:18:03Z to 2026-07-16T21:19:24Z. Product-owner production acceptance passed after a full app reopen/refresh: Training Locations and Delete Test Workout remain present, and Structured Workout Import, the Milestone 6 seeding fixture, and Milestone 9 diagnostics are absent.
- Cloud Functions, Firestore rules, and Firestore indexes were intentionally not redeployed for this patch because the approved production change was Hosting-only and required no Functions, rules, index, catalog, or production-data change.


## 2026-07-16

- Closed out the workout-stabilization patch after successful production deployment from main SHA `1fe614e164ed6b99055f4a28a4e053eaff31de24`: Firestore rules deployed successfully through the `firestore:rules` boundary and Hosting deployed successfully to `https://adaptive-training-app-48892.web.app`.
- Confirmed production acceptance for the root permissions failure: after a full PWA close/reopen, cancelling the previously failing GPT-created workout succeeded without a permissions error, pending sets became Skipped, and the cancelled workout remained available. Mixed Completed/Skipped-set preservation was accepted based on the Firestore emulator regression suite rather than manual production reproduction.
- Functions and Firestore indexes were intentionally unchanged and not redeployed for this patch because no Functions source-behavior or index change was required.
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
