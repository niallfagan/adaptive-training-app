# Acceptance evidence

## Static evidence

- All five production workflow files declare only `workflow_dispatch`.
- Workflow permissions are only `contents: read` and `id-token: write`; the non-deploying full-release summary narrows to `contents: read`.
- Checkout, setup-node, upload-artifact, and Google auth use reviewed full commit SHAs.
- The shared action rejects non-dispatch, non-main, malformed SHA, checkout/origin-main mismatch, and non-contained commits.
- Every deployment names the Firebase project and exactly one component target.
- The pinned Firebase CLI is installed and version-checked before authentication; after authentication only the installed `firebase` binary is invoked.
- Authentication follows install, lint, build, workflow-YAML validation, applicable Functions build, and Firebase CLI installation.
- Audit records are written and uploaded on success or failure; production jobs do not use `continue-on-error`.
- Source inspection confirms Functions SDK `6.0.1` supports second-generation `onRequest` options and the runtime service-account option is set without changing routes, secrets, region, memory, or authentication.

## Execution evidence

Repository API inspection was completed without a local clone, local Git, GitHub CLI, Google authentication, or production access. The read-only pull-request validation workflow now runs root install/lint/build, the Functions install/build, workflow YAML validation, and deployment-safety invariants automatically without OIDC, Google authentication, or deployment. Its actual GitHub result is authoritative and must be reported before merge.

## Acceptance

Implementation is ready for draft-PR review. Deployment and production verification remain required but not authorized. Production did not change.

## Deferred preview enhancement evidence

The milestone preserves a proposed, unimplemented enhancement for a manually triggered browser-accessible preview of an exact unpublished branch or PR SHA. The preview would use a temporary Firebase Hosting URL with expiration and cleanup, would not affect production Hosting, and should preferably use a separate preview project and identity. Current review remains limited to temporary Codex previews/screenshots. Priority is undecided and the enhancement is not next by default. No Issue was created.

## First Hosting attempt and corrective patch

The first manually dispatched Hosting workflow attempt from main SHA `5bdb11a33a25cc2c97fc07621caebce0ffd43edb` failed safely while GitHub loaded the local composite action. GitHub rejected the unsupported direct `vars.GCP_PROJECT_NUMBER` reference before any Google authentication step and before any Firebase deployment; production did not change.

The patch makes `project_number` a required composite-action input, passes the existing repository variable from all eight caller sites, preserves it in the JSON record and job summary, and adds dependency-free contract checks. All workflow checkout uses are pinned to official `actions/checkout` v7.0.0 SHA `9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0`, whose official action metadata uses Node.js 24.
