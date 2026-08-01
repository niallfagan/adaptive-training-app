# Deployment security

**Status: Current — Normative**

Production deployment is a separate, deliberate action after merge. Only the five production workflows may deploy, and each is triggered only with `workflow_dispatch` from current `main` with the approved full SHA. Pushes, pull requests, merges, schedules, and Codex tasks cannot deploy.

Google authentication uses short-lived Workload Identity Federation credentials. No service-account key, `FIREBASE_TOKEN`, or permanent deployment secret is stored in GitHub. The provider must restrict repository ID `1287464476`, owner ID `299234756`, repository, `refs/heads/main`, `workflow_dispatch`, and the exact workflow paths.

Deployment identities are boundary-specific: `github-deploy-hosting`, `github-deploy-functions`, and `github-deploy-firestore`. The exact Functions release boundary is `coachingApi`, `startStructuredWorkout`, `controlStructuredProtocol`, `saveStructuredExerciseNotes`, and `finishStructuredWorkout`. The `coachingApi` runtime uses `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`; the structured-workout callables bind no secrets or custom runtime identity. Secret values are never retrieved by workflows. GitHub summaries/artifacts and Google Cloud audit logs preserve actor, SHA, boundary, and result.

Automatic pull-request validation targeting `main` is permitted because it has only `contents: read`, never requests an OIDC token, never authenticates to Google, and never deploys. Automatic deployment remains prohibited. The Firebase CLI is installed and version-checked before WIF authentication; no npm installation, package resolution, or `npx` execution occurs while production credentials exist. Before authentication, a checked-in validator requires the intended production Function list, the deployable `onCall`/`onRequest` exports, and the focused/full-release workflow boundaries to agree exactly.

## Accepted production posture

Production deployment automation is operationally accepted for application commit `5df594d78ece550faec798ad209561dee487918c`. The Functions deployment identity has Service Account User only on the service accounts required by deployment, including the App Engine default service account identified by the Firebase CLI. It has Secret Manager Viewer on `COACH_API_KEY` and `AUTHORIZED_USER_UID` only to inspect deployment-time secret metadata. The dedicated `coachingApi` runtime identity retains Secret Accessor on both secrets; the legacy default Compute service account's Secret Accessor bindings were removed from both after runtime and production coaching verification. The successful WIF-authenticated Functions run for SHA `16cbcaa0dab8cb30934551b11a31cee2dc92acef`, together with the accepted create/update and service-account impersonation evidence, supports deploying the four no-secret callables without an IAM change. The authorized redeployment remains the operational confirmation point; no broader IAM grant is justified by the current evidence.

No secret values are recorded here. No permanent Google credential, service-account JSON key, or `FIREBASE_TOKEN` is used.
