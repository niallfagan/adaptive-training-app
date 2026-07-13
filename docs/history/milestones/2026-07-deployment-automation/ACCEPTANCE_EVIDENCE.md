# Acceptance evidence

## Static evidence

- All five production workflow files declare only `workflow_dispatch`.
- Workflow permissions are only `contents: read` and `id-token: write`; the non-deploying full-release summary narrows to `contents: read`.
- Checkout, setup-node, upload-artifact, and Google auth use reviewed full commit SHAs.
- The shared action rejects non-dispatch, non-main, malformed SHA, checkout/origin-main mismatch, and non-contained commits.
- Every deployment names the Firebase project and exactly one component target.
- Authentication follows install, lint, build, workflow-YAML validation, and applicable Functions build.
- Audit records are written and uploaded on success or failure; production jobs do not use `continue-on-error`.
- Source inspection confirms Functions SDK `6.0.1` supports second-generation `onRequest` options and the runtime service-account option is set without changing routes, secrets, region, memory, or authentication.

## Execution evidence

Repository API inspection was completed without a local clone, local Git, GitHub CLI, Google authentication, or production access. Build commands were not executed in this API-only task runner. Each production workflow repeats `npm ci`, root lint/build, YAML validation, and the Functions build where applicable before authentication. These checks must succeed in the first deliberate dry review/authorized dispatch.

## Acceptance

Implementation is ready for draft-PR review. Deployment and production verification remain required but not authorized. Production did not change.
