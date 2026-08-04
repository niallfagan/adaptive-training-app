# Deployment security

**Status: Current — Normative**

Only the five production workflows may deploy, and each is triggered deliberately with `workflow_dispatch` from current `main` with the approved full SHA. Pushes, pull requests, merges, schedules, and ordinary Codex task execution cannot deploy automatically. Production authority exists only through the applicable class-based owner authorization in [owner workflow](../../OWNER_WORKFLOW.md): a patch launch may combine a bounded live loop, while an enhancement or milestone requires exact-head independent acceptance and explicit first-live-release authorization before its window opens. Outside an active allowlist, merge, dispatch, authenticated production inspection, test-data operations, correction, redeployment, and rollback remain prohibited.

Governance authority does not prove technical capability. The installed GitHub integration can inspect Actions information and merge an exact pull-request head but exposes no initial production-workflow dispatch operation. The repository also has no governed Codex Desktop procedure establishing an authenticated production-browser session, automatic post-deployment smoke verification, or direct rollback workflow. Until those prerequisites are implemented and verified, a person must perform the deliberate dispatch, production inspection is limited to a separately verified safe actor/path, and rollback requires restoring the desired reviewed revision as current `main` before a focused dispatch. Do not weaken the workflow, WIF, SHA, environment, identity, or audit safeguards to close those gaps.

Google authentication uses short-lived Workload Identity Federation credentials. No service-account key, `FIREBASE_TOKEN`, or permanent deployment secret is stored in GitHub. The provider must restrict repository ID `1287464476`, owner ID `299234756`, repository, `refs/heads/main`, `workflow_dispatch`, and the exact workflow paths.

Deployment identities are boundary-specific: `github-deploy-hosting`, `github-deploy-functions`, and `github-deploy-firestore`. The exact Functions release boundary is `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. The `coachingApi` runtime uses `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`; the structured-workout callables bind no secrets or custom runtime identity. Secret values are never retrieved by workflows. GitHub summaries/artifacts and Google Cloud audit logs preserve actor, SHA, boundary, and result.

Automatic pull-request validation targeting `main` is permitted because it has only `contents: read`, never requests an OIDC token, never authenticates to Google, and never deploys. Automatic deployment remains prohibited. The Firebase CLI is installed and version-checked before WIF authentication; no npm installation, package resolution, or `npx` execution occurs while production credentials exist. Before authentication, a checked-in validator requires the intended production Function list, the deployable `onCall`/`onRequest` exports, and the focused/full-release workflow boundaries to agree exactly.

## Accepted production posture

Production deployment automation is operationally accepted for application commit `5df594d78ece550faec798ad209561dee487918c`. The Functions deployment identity has Service Account User only on the service accounts required by deployment, including the App Engine default service account identified by the Firebase CLI. It has Secret Manager Viewer on `COACH_API_KEY` and `AUTHORIZED_USER_UID` only to inspect deployment-time secret metadata. The dedicated `coachingApi` runtime identity retains Secret Accessor on both secrets; the legacy default Compute service account's Secret Accessor bindings were removed from both after runtime and production coaching verification.

That accepted posture covered updating the existing `coachingApi`; it did not prove authority to set IAM on a newly created second-generation Function's Cloud Run service. Focused Functions [run 30719468591](https://github.com/niallfagan/adaptive-training-app/actions/runs/30719468591) used `github-deploy-functions@adaptive-training-app-48892.iam.gserviceaccount.com`, successfully updated `coachingApi`, and created all four structured callables far enough to reach their Cloud Run services, then failed on each `services.setIamPolicy` request. Under Firebase CLI `14.22.0`, callable creation sets `allUsers` in `roles/run.invoker` through Cloud Run; the exact missing write permission is `run.services.setIamPolicy`.

## Functions invoker-policy role

The approved corrective design is one project-level custom role bound only to `github-deploy-functions@adaptive-training-app-48892.iam.gserviceaccount.com`, containing exactly:

- `run.services.getIamPolicy`, for policy inspection and safe read-modify-write repair; and
- `run.services.setIamPolicy`, for the invoker binding Firebase CLI must create.

Project scope is necessary because a service-level grant cannot authorize policy setup for a service that does not exist yet. Do not substitute `roles/run.admin`: it grants broad Cloud Run service, job, worker-pool, execution, and administrative access. Do not substitute `roles/cloudfunctions.admin`: it grants broad Cloud Functions, Eventarc, build, artifact, and supporting-resource administration that duplicates or exceeds the deployer's accepted responsibilities. The [Cloud Run IAM reference](https://cloud.google.com/run/docs/reference/iam/roles) confirms that both predefined roles contain substantially broader permissions; the custom role isolates the two Cloud Run service IAM operations needed for this boundary.

Creating or binding the custom role, repairing an existing service's `allUsers` / `roles/run.invoker` binding, or dispatching a deployment are separate production actions requiring owner authorization. The repository records the required posture but does not apply it.

No secret values are recorded here. No permanent Google credential, service-account JSON key, or `FIREBASE_TOKEN` is used.
