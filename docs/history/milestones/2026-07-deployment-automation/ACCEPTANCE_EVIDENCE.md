# Acceptance evidence

## Implementation history

- PR [#3](https://github.com/niallfagan/adaptive-training-app/pull/3) established deployment automation and was squash-merged as `5bdb11a33a25cc2c97fc07621caebce0ffd43edb`.
- PR [#4](https://github.com/niallfagan/adaptive-training-app/pull/4) corrected composite-action project-number plumbing and action runtime pins and was squash-merged as `216a17a885c0cfbf6f8c0a3cf5076d5481b9de9e`.
- PR [#5](https://github.com/niallfagan/adaptive-training-app/pull/5) corrected private-repository current-main verification and was squash-merged as `5df594d78ece550faec798ad209561dee487918c`.
- The production-deployed application SHA is `5df594d78ece550faec798ad209561dee487918c`.

## Static security evidence

- All five production workflows are manual-only and require the exact approved current-main SHA.
- Production permissions are limited to `contents: read` and `id-token: write`; the non-deploying full-release summary narrows to `contents: read`.
- Checkout credential persistence is disabled. Current-main verification compares the approved SHA, event SHA, local `HEAD`, and GitHub API current-main SHA.
- Every deployment names project `adaptive-training-app-48892` and exactly one component target.
- Firebase CLI `14.22.0` is installed and verified before WIF authentication. After authentication, only the installed `firebase` binary is invoked.
- No service-account JSON key, `FIREBASE_TOKEN`, or other permanent Google deployment credential is used.
- Source at the deployed SHA configures `coachingApi` to run as `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`.

## Production workflow evidence

Full approved release [run 29425624578](https://github.com/niallfagan/adaptive-training-app/actions/runs/29425624578) ran for `5df594d78ece550faec798ad209561dee487918c` and completed:

| Job | Job ID | Conclusion |
|---|---:|---|
| Approval | `87387153367` | Success |
| Hosting | `87387193249` | Success |
| Functions | `87387600033` | Success |
| Firestore rules | `87388414910` | Success |
| Firestore indexes | `87388785615` | Success |
| Release summary | `87389168470` | Success |

The release summary recorded `success/success/success/success`. Component logs show the explicit boundaries `hosting:adaptive-training-app-48892`, `functions:coachingApi`, `firestore:rules`, and `firestore:indexes`. The Functions log records a successful Node.js 22 second-generation `coachingApi` update. The Hosting log records a completed release and `https://adaptive-training-app-48892.web.app`.

Available audit artifacts for the run are:

| Artifact | Artifact ID | Recorded result |
|---|---:|---|
| Hosting deployment record | `8347165882` | Success |
| Functions deployment record | `8347260259` | Success |
| Firestore rules deployment record | `8347305045` | Success |
| Firestore indexes deployment record | `8347348221` | Success |
| Full-release record | `8347353859` | `success/success/success/success` |

## Operational verification

The focused Hosting, Functions, Firestore rules, and Firestore indexes deployments succeeded before the controlled full release. Hosting was visually verified. A normal production coaching request succeeded. Active-workout and workout-history views loaded without missing-index errors. The subsequent full release independently exercised the same four explicit deployment boundaries successfully.

Project: `adaptive-training-app-48892`  
Project number: `898248463756`  
Hosting URL: `https://adaptive-training-app-48892.web.app`

## IAM and runtime acceptance

The Functions deployment identity received Service Account User only on required deployment service accounts, including the App Engine default service account after the Firebase CLI identified the need for `iam.serviceAccounts.ActAs`. It received Secret Manager Viewer on `COACH_API_KEY` and `AUTHORIZED_USER_UID` so the CLI can inspect secret metadata during deployment.

The dedicated runtime identity retains Secret Accessor on both secrets. The legacy default Compute service account's Secret Accessor bindings were removed from both secrets only after the dedicated runtime identity and a normal production coaching operation were verified. No secret values are recorded.

## Safe failure chronology

1. The first Hosting attempt failed while GitHub loaded the composite action because direct `vars.GCP_PROJECT_NUMBER` access is unsupported there. Authentication and deployment did not run.
2. Hosting run `29347782588` failed before authentication when private, credential-free checkout could not support a later unauthenticated `git fetch`. Deployment did not run.
3. An initial Functions attempt surfaced missing `iam.serviceAccounts.ActAs` on the App Engine default service account.
4. A subsequent Functions attempt surfaced missing `secretmanager.secrets.get` on the two Function-bound secrets.

The first two were corrected through PRs #4 and #5. The IAM blockers were corrected narrowly without adding permanent credentials. Final focused deployments and full release run `29425624578` succeeded.

## Non-blocking warnings and accepted limitations

- Pinned setup-node and Google authentication actions emitted Node.js 20 action-runtime warnings.
- Installing pinned Firebase CLI `14.22.0` emitted deprecated transitive-dependency warnings.
- The production build emitted an approximately 1.4 MB JavaScript chunk warning.
- The recurring Regional Access Boundary/Gaia warning was non-blocking and needs action only if it becomes operationally disruptive.
- No GitHub plan upgrade or environment-reviewer gate is currently approved.
- Cloud Shell remains reserved for exceptional IAM, secret, billing, architecture, or emergency operations.
- No deliberate live-production rollback exercise was performed; the reviewed rollback procedure remains the accepted control.

The action/toolchain and bundle-size warnings are captured as separate low-priority proposals. They do not weaken or reopen deployment acceptance.

## Final acceptance

Deployment automation is implemented, deployed, and verified. Production application SHA `5df594d78ece550faec798ad209561dee487918c` is accepted. The later closeout commit changes documentation only, does not change the deployed application revision, and requires no deployment.
