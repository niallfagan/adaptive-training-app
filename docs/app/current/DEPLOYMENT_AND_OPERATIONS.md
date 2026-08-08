# Deployment and operations

**Status: Current — Reference**

This guide describes reusable deployment and recovery procedures. It is not authorization to deploy. Confirm the intended commit, affected boundary, project, secrets, and rollback point before any production command.

## Deployment boundaries

Strength AI has separate deployable surfaces:

- Firebase Hosting for the React/Vite PWA;
- the exact second-generation Cloud Functions set: `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`;
- Firestore security rules;
- Firestore composite indexes;
- GPT Builder instructions and Action schema, configured outside Firebase;
- catalog migrations, which are production data operations rather than ordinary code deployments.

Deploy only the surface explicitly approved. A documentation change requires no deployment.

## Authority model and current capability boundaries

[Owner workflow](../../OWNER_WORKFLOW.md) governs class-based authority. Every patch requires the canonical patch launch; when its approved plan includes production release, that authorization may cover implementation through bounded live iteration. An enhancement or milestone requires exact-head independent acceptance and the canonical first-live-release command before its deployment iteration window opens. The accepted head, outcome, exact workflow and Firebase boundaries, expected current `main`, browser and marked-test pathways, rollback path, and expiry must already be established in the task, but the owner need not repeat them in that short command. Codex must reverify and enforce them before acting. This operating model never bypasses the technical safeguards below.

Current repository and tool evidence establishes the following boundaries:

- the installed GitHub connector can inspect pull requests, Actions runs, evidence, and merge an exact pull-request head, but does not expose initial `workflow_dispatch`; authenticated Chrome controlled from Codex Desktop is the verified Codex dispatch route when the applicable authorization and session preflight succeed;
- all five production workflows require deliberate `workflow_dispatch` from current `main` with the exact full SHA, whether the authorized actor is Codex through Chrome or the product owner;
- GitHub Free repository hardening currently limits merge methods to squash, limits the `production` environment to `main`, limits Actions to owner-local actions, GitHub-authored actions, and `google-github-actions/auth`, and requires full-length action SHAs; the read-only workflow-token default and prohibition on Actions-created or approved pull requests remain enabled;
- the owner-only Test Workout Loader and strict-marker cleanup UI are implemented application pathways, but production use still requires an active authorization and exact cleanup verification;
- authenticated Chrome can inspect the private production application's visible rendered state, navigation, authentication, approved interactions, reload behavior, and exposed console messages; it does not provide first-class network-request or page-error capture;
- the production-isolated local browser foundation remains a separate emulator-only pathway and must never be adapted to production;
- every production Hosting build emits non-cacheable `/build-info.json` identity for the exact guarded SHA and workflow run; the Hosting deployment step polls that marker and the live app shell before succeeding, and the deployment audit reports success only when both deployment and explicit, matching smoke evidence succeed, retaining a non-success verification outcome otherwise; and
- no direct rollback workflow exists. The governed recovery path is a checked, single-boundary revert pull request from exact current `main`, followed—only under applicable active merge and deployment authority—by the matching focused workflow for the resulting exact current-main SHA.

The dispatch and authenticated-application-inspection portions of the bounded loop are technically available through Chrome, but each use remains contingent on its exact authorization, session, target, permission, verification, cleanup, and rollback preflight. Do not weaken a current-main guard, substitute direct Firebase deployment, use Cloud Shell routinely, or improvise production access.

The first accepted exercise of the Hosting identity and smoke controls deployed exact current-main commit `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` through Hosting-only [run 31060147406](https://github.com/niallfagan/adaptive-training-app/actions/runs/31060147406), attempt 1. The deployment, marker/app-shell smoke check, authenticated live inspection, and owner acceptance succeeded. This is historical evidence, not reusable authorization; exact records are in the [production-verification closeout](../../history/milestones/2026-08-production-verification-closeout/CLOSEOUT.md).

### Authenticated Chrome dispatch and inspection

The security and session boundary is governed by [deployment security](DEPLOYMENT_SECURITY.md). For an authorized production action:

1. Confirm that the task’s active authorization and incorporated context establish the outcome, repository head, exact workflow and Firebase boundary, expected current `main`, Chrome inspection and marked-test pathways, rollback path, and expiry.
2. Independently verify GitHub `main`, then confirm the existing Chrome session shows the intended GitHub account and `niallfagan/adaptive-training-app`. Stop for reauthentication, step-up, account mismatch, or uncertain session state; Codex must not handle session credentials.
3. Open the exact allowlisted Actions workflow, select `main`, enter the independently verified full current-main SHA in `expected_sha`, and reread the visible form before one deliberate submission.
4. Identify the resulting run and verify its workflow, event, actor, head SHA, jobs, conclusion, summary, deployment boundary, and deployment-record artifact. For Hosting, require `smoke.status: success` and require the observed `/build-info.json` SHA, run ID, and run attempt to match the run. Submission or Firebase CLI success alone is not success.
5. Open only the approved production application URL in the existing authenticated application session. Inspect the allowlisted behavior and available console evidence; do not alter genuine records, and use marked test records only when expressly authorized with exact cleanup verification.
6. Correlate the live inspection with the authoritative Hosting marker and workflow evidence, disclose the remaining lack of first-class network/page-error capture, and stop when unavailable evidence prevents the required claim.

## Prerequisites

- approved access to Firebase project `adaptive-training-app-48892`;
- Node.js and npm compatible with the repository; Functions currently target Node.js 22;
- Firebase CLI and, when required, Google Cloud CLI;
- billing enabled for the Firebase project and permission to enable the Cloud Functions v2 supporting services;
- a reviewed commit on an approved branch;
- current backups or a known rollback revision for the affected boundary;
- `COACH_API_KEY` and `AUTHORIZED_USER_UID` stored in Secret Manager for production.
- for production Functions deployment, the Functions deployer has the narrowly documented Cloud Run service IAM-policy permissions in addition to its accepted Cloud Functions, service-account, and secret-metadata access.

Select and verify the project before consequential commands:

```bash
firebase login
firebase use adaptive-training-app-48892
gcloud auth login
gcloud config set project adaptive-training-app-48892
firebase projects:list
gcloud config get-value project
```

Confirm or enable the services used by second-generation Functions, Cloud Run builds, secrets, artifacts, and logs:

```bash
gcloud services enable \
  cloudfunctions.googleapis.com \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  logging.googleapis.com

gcloud services list --enabled
```

Expected result: each named service is enabled in `adaptive-training-app-48892`. Service enablement is a project-level operation; run it only with the required authorization.

Cloud Shell is reserved for Firebase/Google Cloud operations that cannot reasonably be completed through Codex or GitHub.

## Local build and validation

From the repository root:

```bash
npm ci
npm run validate:production-functions
npm run validate:production-release-controls
npm run lint
npm run build
```

Build Functions separately. The Functions `prebuild` step copies the authoritative shared workout-import sources into `functions/src/shared` before TypeScript compilation:

```bash
cd functions
npm ci
npm run build
cd ..
```

For local coaching API integration, provide disposable values through the repository-supported ignored local Functions secret/environment file. Never use a production or revoked credential. Start only the Firestore and Functions emulators:

```bash
firebase emulators:start --only firestore,functions
```

In a separate terminal, run the repository's authentication, authorization, constant-time comparison, and serialization checks:

```bash
npx tsx scripts/test-coaching-api.ts
```

Expected result: the emulator starts without binding production secrets, and the coaching API test script completes with its authentication/serialization checks passing. A missing dependency, unsafe credential source, unexpected production project selection, or failed assertion is a stop condition; it is not permission to deploy.

Catalog-specific validation is documented in [Catalog validation](../../catalog/current/CATALOG_VALIDATION.md). Do not run an `--apply` migration during ordinary build verification.

## Local environment and production secrets

`.env.example` contains placeholders only. Local values belong in ignored files. Never commit an API key, Firebase credential, authorized UID, or service-account key.

The Function binds these production secrets:

- `COACH_API_KEY`: bearer credential for the private Action API;
- `AUTHORIZED_USER_UID`: the one account the server reads and writes for.

Set or rotate them interactively in Secret Manager:

```bash
firebase functions:secrets:set COACH_API_KEY
firebase functions:secrets:set AUTHORIZED_USER_UID
```

Do not place secret values in command history, documentation, PR text, logs, URLs, or GPT knowledge files.

## Firestore rules and indexes

Review `firestore.rules` and `firestore.indexes.json` against the target commit. The current indexes support active and closed workout queries using `workoutStatus` with ascending or descending `workoutDate`.

Deploy both together only when both are approved:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

Or deploy one reviewed boundary:

```bash
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
```

After rules deployment, run authorized and negative access checks. After index deployment, verify active-workout and history queries complete without missing-index errors.

## Functions deployment

Build before deployment, then deploy only the exact production Function set:

```bash
cd functions
npm ci
npm run build
cd ..
firebase deploy --only functions:coachingApi,functions:startStructuredWorkout,functions:controlStructuredProtocol,functions:saveStructuredExerciseNotes,functions:finishStructuredWorkout
```

The boundary validator must print the same ordered target list before deployment. Firebase CLI `14.22.0` creates a second-generation callable through the Cloud Functions v2 API and then separately sets `roles/run.invoker` on the underlying Cloud Run service. Its new-service path calls Cloud Run `services.setIamPolicy`; safe inspection or read-modify-write repair also requires `services.getIamPolicy`. The durable least-privilege deployer role therefore contains only `run.services.setIamPolicy` and `run.services.getIamPolicy`. See the pinned CLI's [`setInvokerCreate`](https://github.com/firebase/firebase-tools/blob/v14.22.0/src/gcp/run.ts) implementation and the [Cloud Run service IAM permission reference](https://cloud.google.com/run/docs/reference/iam/permissions).

Verify the coaching endpoint with invalid/missing authentication first, then with an approved credential through a secure client. Confirm all five route families, stable error envelopes, bounded catalog reads, and create/revise behavior. Verify each structured-workout callable through the application, beginning with Start Workout, using only the separately authorized acceptance workout.

## Hosting deployment

Build the PWA and deploy Hosting only:

```bash
npm ci
npm run lint
npm run build
firebase deploy --only hosting
```

The production application is `https://adaptive-training-app-48892.web.app`. A guarded production build emits `/build-info.json` with the exact source SHA, workflow run ID, and run attempt. Firebase serves that marker with `Cache-Control: no-store`, and the service worker excludes it from precaching. The guarded Hosting action polls the marker with cache-busting query parameters and verifies the HTML app shell before reporting success. `deployment-record.json` reports overall success only when deployment succeeds and the smoke step supplies an explicit, structurally valid success record matching that SHA and workflow run; missing, not-run, skipped, cancelled, malformed, mismatched, or unknown smoke evidence produces an explicit non-success verification result and retains its failure evidence. Ordinary local and pull-request builds omit the marker unless all three production identity values are supplied.

The generated production service worker automatically activates updates and claims application clients. This prevents an already-open PWA from remaining indefinitely on a superseded precached bundle when no update-prompt UI exists. After Hosting deployment, acceptance inspection must confirm that the controlled client loads the current asset bundle rather than relying only on the non-cacheable build marker.

After the automated check passes, verify authentication, readiness, locations, workout overview, start/log/complete/cancel behavior, history, and error presentation appropriate to the deployed scope. The marker proves deployed build identity and app-shell reachability, not authenticated product acceptance.

## Combined deployments

Avoid broad combined deployments by default. When an approved release genuinely spans Hosting and Functions:

```bash
npm ci
npm run lint
npm run build
cd functions
npm ci
npm run build
cd ..
firebase deploy --only hosting,functions:coachingApi,functions:startStructuredWorkout,functions:controlStructuredProtocol,functions:saveStructuredExerciseNotes,functions:finishStructuredWorkout
```

Rules, indexes, and catalog migrations remain separately reviewable production changes.

## GPT Action setup

The current source schema is [`ACTION_OPENAPI_CURRENT.yaml`](../../gpt/current/actions/ACTION_OPENAPI_CURRENT.yaml). In the private GPT Builder:

1. configure API-key authentication as a bearer credential;
2. install the reviewed Action schema;
3. install Builder instructions from the exact artifact recorded in the [GPT deployment manifest](../../gpt/current/deployment/DEPLOYMENT_MANIFEST.md);
4. run read-only context, status, and bounded-library checks before any write acceptance;
5. verify create and revise only with explicit user authorization and controlled Planned-workout data.

Repository source and deployed Builder configuration are separate artifacts. Record any deployed verification; do not infer parity from repository files alone.

## Verification checklist

- confirm the deployed commit/revision and intended project;
- confirm missing and malformed bearer credentials fail safely;
- confirm the configured UID cannot be caller-selected;
- confirm coaching context returns schema `1.2` and bounded history;
- confirm catalog status and bounded library retrieval match the current manifest;
- confirm Firestore reads and writes stay under the authorized user path;
- confirm no unrelated workout, readiness, import, location, or catalog counts changed;
- inspect Function and Hosting logs without printing secret values;
- record tests, manual checks, deployment status, known limitations, and rollback reference.

## Key rotation

1. Generate and store a new API key through Secret Manager.
2. Redeploy `coachingApi` so the new secret version is bound.
3. Update the private GPT Action credential.
4. Verify authenticated reads and controlled writes.
5. Retire the prior credential after successful verification.

Never preserve a revoked credential value merely to document that it was revoked.

## Governed revert-PR rollback

The ordinary repository rollback path is a new pull request that reverts one identified squash commit while preserving current-main history. It is rehearsable without production access and does not grant merge or deployment authority. Do not reset, force-push, deploy a non-main SHA, use Firebase's direct release rollback, or bypass review.

1. Record the failed deployed SHA and run, exact failed behavior, last-known-good evidence, affected Firebase boundary, data/migration impact, and active rollback authorization. A migration, schema incompatibility, partial multi-boundary release, uncertain data effect, secret/IAM change, genuine-record risk, or unclear last-known-good state is a hard stop for owner/security/recovery judgment.
2. Fetch and independently verify GitHub `main`. Require a clean checkout, create a new rollback branch directly from that exact SHA, and record it as `BASE_SHA`.
3. Run `git revert --no-edit REVERTED_SHA`. Resolve no conflict by guesswork. If Git cannot produce a clean single revert commit, stop for review.
4. Verify the candidate before publication, substituting the exact values and one of `hosting`, `functions`, `firestore-rules`, or `firestore-indexes`:

```bash
node scripts/verify-revert-pr.mjs \
  --base-sha BASE_SHA \
  --head-sha HEAD_SHA \
  --reverted-sha REVERTED_SHA \
  --boundary hosting
```

The verifier requires a single-parent source commit, one non-merge Git revert commit directly above the recorded current-main base, Git's exact full-SHA revert trailer, and a candidate tree exactly equal to Git's clean inverse of the selected commit applied to that base. It also preserves an exact changed-file-set match and rejects crossing into another deployable boundary. Documentation may accompany the selected boundary. A conflict or any content difference is rejected, even when ancestry, trailer, and filenames appear valid. Merge/root-commit recovery, shared frontend/Functions runtime source, and deployment-control changes are rejected as consequential. Run the normal tests, validators, builds, final-diff and ancestry checks, then publish a Draft PR for independent review.

5. Merge only under the active deployment-iteration authorization or separately granted authority, using the repository's exact-head guarded squash procedure. Reverify the resulting GitHub `main`; then dispatch only the matching focused production workflow with that exact new current-main SHA under active deployment authority.
6. For Hosting, require the deployment artifact and live marker to identify the new revert merge SHA and require the automated app-shell smoke check to succeed. Perform the authorized live acceptance appropriate to the recovered behavior. For Functions, rules, or indexes, perform the boundary-specific checks above. Record whether data changed and any follow-up Issue proposal.

Rollback does not replace root-cause review. Starting a revert PR, merging it, or dispatching the focused workflow is not recovery. Recovery requires the exact workflow result, intended boundary, authoritative deployed identity where available, restored critical behavior, and reconciled data impact. Direct rollback workflow and CLI/PAT parity remain optional deferred improvements, not prerequisites for this path.

## Owner-facing workflow

Give the product owner one safe command group at a time when the owner remains the actor. State the expected result and stop point. Without an active class-based authorization, repository merge, deployment, production inspection, and live-data authority remain separate. Within an active window, follow its exact allowlist and expiry; migration, IAM, security-sensitive, and genuine-data actions remain hard stops unless separately authorized.

## GitHub production release boundary

Production deployments use deliberate `workflow_dispatch` GitHub Actions. Focused workflows deploy Hosting, the exact five-Function boundary, Firestore rules, or indexes independently; the full-release workflow sequences the same boundaries with separate jobs and identities. Every run requires the expected full current-main SHA, refuses other refs/events or stale commits, validates both the Function boundary and release controls before WIF authentication, serializes through `production-deployment`, targets project `adaptive-training-app-48892` explicitly, and records an audit artifact. Hosting cannot complete successfully until the live marker and app shell match the exact run. The authorized actor may be Codex through the verified authenticated Chrome pathway or the product owner; actor choice never changes the workflow safeguards or evidence requirements.

Required repository variables are `GCP_PROJECT_ID`, `GCP_PROJECT_NUMBER`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_HOSTING_DEPLOYER_SA`, `GCP_FUNCTIONS_DEPLOYER_SA`, `GCP_FIRESTORE_DEPLOYER_SA`, `FUNCTION_REGION`, and `HOSTING_URL`. WIF, identities, repository variables, runtime secret access, and the narrow Functions-deployer Cloud Run policy role are accepted. Routine releases require applicable active class-based or separately granted owner authorization and normally do not require Cloud Shell.

### Issue #9 callable-boundary and invoker-IAM recovery record

The rollout from main SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef` succeeded for Firestore rules [run 30715062651](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715062651), Functions [run 30715221490](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715221490), and Hosting [run 30715802372](https://github.com/niallfagan/adaptive-training-app/actions/runs/30715802372). Production acceptance created and rendered `imported_workout_1785615338184_9ydyy5`, but Start Workout returned `internal` because that Functions run targeted only `coachingApi`.

PR #42 corrected the target and was squash-merged as `79600d8407522819b551de68a19a129784c7f10e`. Focused Functions [run 30719468591](https://github.com/niallfagan/adaptive-training-app/actions/runs/30719468591) validated the exact five-Function boundary, authenticated through WIF, uploaded source, successfully updated `coachingApi`, and completed each new callable creation far enough to receive its underlying Cloud Run service. Firebase CLI `14.22.0` then failed to set the four service invoker policies because `github-deploy-functions@adaptive-training-app-48892.iam.gserviceaccount.com` lacks `run.services.setIamPolicy` under the documented posture.

At the failure time the four Cloud Functions and Cloud Run services had been created, and Firebase CLI performs no compensating deletion after this policy error. The team therefore inspected and repaired the partial state instead of assuming absence. The one-time recovery succeeded from main SHA `7c636ce773bd6e64110024304f4b8432a98cfcfc` in focused Functions [run 30766330625](https://github.com/niallfagan/adaptive-training-app/actions/runs/30766330625). The numbered procedure below is retained as the recovery/audit record and diagnostic reference; it is not a pending instruction to repeat production mutations.

Run 30719468591 named these exact underlying services:

| Callable Function | Cloud Run service |
|---|---|
| `startStructuredWorkout` | `startstructuredworkout` |
| `controlStructuredProtocol` | `controlstructuredprotocol` |
| `saveStructuredExerciseNotes` | `savestructuredexercisenotes` |
| `finishStructuredWorkout` | `finishstructuredworkout` |

#### 1. Apply the one-time least-privilege deployer role

This is a production IAM change and requires separate owner authorization. Use an authorized Google Cloud administrator in Cloud Shell. Do not grant `roles/run.admin` or `roles/cloudfunctions.admin`: both include the required permission but also grant broad service/function administration already outside or duplicated by the deployer's accepted responsibilities.

First inspect whether the custom role already exists. `NOT_FOUND` is expected before first creation:

```bash
PROJECT_ID="adaptive-training-app-48892"
DEPLOYER_SA="github-deploy-functions@${PROJECT_ID}.iam.gserviceaccount.com"
ROLE_ID="firebaseFunctionsInvokerPolicyManager"
ROLE_NAME="projects/${PROJECT_ID}/roles/${ROLE_ID}"

gcloud iam roles describe "$ROLE_ID" \
  --project="$PROJECT_ID" \
  --format="yaml(name,title,stage,includedPermissions)"
```

If the role is absent, create it with exactly the two Cloud Run service IAM permissions:

```bash
gcloud iam roles create "$ROLE_ID" \
  --project="$PROJECT_ID" \
  --title="Firebase Functions Invoker Policy Manager" \
  --description="Allows the Functions deployer to read and set Cloud Run service IAM policies." \
  --permissions="run.services.getIamPolicy,run.services.setIamPolicy" \
  --stage="GA"
```

If it already exists but differs, update only its title, description, permissions, and stage:

```bash
gcloud iam roles update "$ROLE_ID" \
  --project="$PROJECT_ID" \
  --title="Firebase Functions Invoker Policy Manager" \
  --description="Allows the Functions deployer to read and set Cloud Run service IAM policies." \
  --permissions="run.services.getIamPolicy,run.services.setIamPolicy" \
  --stage="GA"
```

Bind that custom role only to the Functions deployer at project scope. Project scope is required because a service-level binding cannot authorize policy setup for a service that does not yet exist:

```bash
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${DEPLOYER_SA}" \
  --role="$ROLE_NAME" \
  --condition=None
```

#### 2. Verify the role definition and deployer binding

```bash
gcloud iam roles describe "$ROLE_ID" \
  --project="$PROJECT_ID" \
  --format="yaml(name,title,stage,includedPermissions)"

gcloud projects get-iam-policy "$PROJECT_ID" \
  --flatten="bindings[].members" \
  --filter="bindings.role='${ROLE_NAME}' AND bindings.members='serviceAccount:${DEPLOYER_SA}'" \
  --format="table(bindings.role,bindings.members)"
```

Expected result: the role contains exactly `run.services.getIamPolicy` and `run.services.setIamPolicy`, is not disabled, and the single displayed member is the Functions deployer.

#### 3. Inspect the partial callable state before redeployment

These commands are read-only. Run all five descriptions so the existing `coachingApi` update and every callable are visible:

```bash
PROJECT_ID="adaptive-training-app-48892"
REGION="us-central1"
FUNCTIONS=(
  coachingApi
  startStructuredWorkout
  controlStructuredProtocol
  saveStructuredExerciseNotes
  finishStructuredWorkout
)

for FUNCTION in "${FUNCTIONS[@]}"; do
  echo "== ${FUNCTION} =="
  gcloud functions describe "$FUNCTION" \
    --v2 \
    --region="$REGION" \
    --project="$PROJECT_ID" \
    --format="yaml(name,state,updateTime,serviceConfig.service,serviceConfig.uri)"
done
```

For each function that exists, inspect its underlying Cloud Run service. Run the following once per service name returned by `serviceConfig.service`:

```bash
gcloud run services describe SERVICE_NAME \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --format="yaml(metadata.name,status.url,status.conditions)"

gcloud run services get-iam-policy SERVICE_NAME \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --flatten="bindings[].members" \
  --filter="bindings.role='roles/run.invoker' AND bindings.members='allUsers'" \
  --format="table(bindings.role,bindings.members)"
```

Classify each callable before continuing:

- `NOT_FOUND`: absent; do not create it manually. The focused workflow should take the create path after IAM correction.
- `ACTIVE` with `allUsers` / `roles/run.invoker`: present and invokable; no manual policy repair is needed.
- `ACTIVE` with no matching binding: present but not usable by the Firebase callable client; repair the missing binding in the next step.
- any non-`ACTIVE` state, missing underlying service, or other discrepancy: stop. Do not delete or recreate the function; investigate before redeployment.

#### 4. Repair only existing services with a missing invoker binding

This is a production IAM-policy mutation and requires separate owner authorization. For each service classified as `ACTIVE` without the binding, run this command individually using the exact service name returned above:

```bash
gcloud run services add-iam-policy-binding SERVICE_NAME \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --member="allUsers" \
  --role="roles/run.invoker"
```

Re-run `get-iam-policy` and require exactly the expected `allUsers` / `roles/run.invoker` result. Do not change ingress, disable the invoker IAM check, delete a Function, or grant another principal. Public Cloud Run reachability is required for Firebase callable transport; callable authentication and authorization remain enforced by the Function implementation.

#### 5. Rerun the guarded focused Functions workflow

After this corrective pull request is merged and the IAM/state steps above are complete, open **Actions → Deploy Functions to production**. Select `main`, copy the exact then-current 40-character `main` SHA into `expected_sha`, and verify the workflow displays this exact boundary before approving the run:

`functions:coachingApi,functions:startStructuredWorkout,functions:controlStructuredProtocol,functions:saveStructuredExerciseNotes,functions:finishStructuredWorkout`

Run only that focused workflow. Do not dispatch the full release, Hosting, Firestore, a rollback, or a second Functions run concurrently. Require successful validation, WIF authentication, source upload, all five Function results, and the deployment audit artifact.

#### 6. Confirm all five Functions and resume acceptance

Repeat the five `gcloud functions describe` commands and the Cloud Run invoker-policy checks. Require all five Functions to be `ACTIVE`, each expected service URI to be present, and every HTTP/callable service that requires public transport to show `allUsers` in `roles/run.invoker`.

Resumed acceptance created and completed production workout `imported_workout_1785704246833_6fa1nj` dated 2026-08-02, verifying Start Workout, representative structured-protocol control, exercise-note save, and finish. Preserve that completed workout until the resulting UX correction is separately deployed and accepted. Do not clean it up or change other production data without separate authorization, and do not modify the live Strength AI GPT as part of this correction.

Production application commit `5df594d78ece550faec798ad209561dee487918c` completed the controlled full release in [run 29425624578](https://github.com/niallfagan/adaptive-training-app/actions/runs/29425624578). All four component results were successful. PR #25 was subsequently deployed across Hosting and Firestore rules for the owner-only test-workout loader and cleanup capability, and PR #26's correction was deployed Hosting-only from main SHA `d5cdc377c8681d0cdbf4bf65412c3a4f9f318a6f`.

The latest Hosting-only deployment serves main SHA `7d6f2ec0cd319668f6f6b417dc03ba4a0932be82` at `https://adaptive-training-app-48892.web.app`. The manual **Deploy Hosting to production** workflow [run 30300994653](https://github.com/niallfagan/adaptive-training-app/actions/runs/30300994653) completed successfully for project `adaptive-training-app-48892`, project number `898248463756`, and boundary `hosting:adaptive-training-app-48892`. Its audit artifact is `deployment-record-hosting-30300994653-deploy` (ID `8666571456`, digest `sha256:91c29604805e3a9e43fe491aa08540aeb00835a97cdb48e5e5f5e2e16836127c`, retention through 2026-10-25).

The product owner accepted the Mobile Navigation Pilot in production on 2026-07-27, covering the three-item navigation, More drawer, direct Locations context, responsive desktop/mobile behavior, and ordinary navigation operation. No known functional blocker remains. This run deployed Hosting only: it did not deploy or modify Cloud Functions, Firestore rules, Firestore indexes, catalog data, workout data, readiness data, location data, or other live data. Those boundaries retain their separately deployed or stored baselines. No further deployment is required for this enhancement, and later documentation-only closeout commits do not change the deployed application revision.

Rollback uses the governed revert-PR procedure above and then a deliberate focused dispatch for the resulting exact current-main SHA. For a partial full release, inspect the per-boundary results and stop for consequential recovery judgment before reverting or deploying any boundary whose state or data effect is uncertain.

## Pull-request validation

Pull requests targeting `main` automatically run a read-only validation workflow covering fast tests, the production Function boundary, production release controls, root install/lint/build, Functions install/build, production workflow YAML, and static deployment-safety invariants. It has no OIDC permission, Google authentication, Firebase deployment, or production effect. Automatic validation is permitted; automatic deployment remains prohibited.
