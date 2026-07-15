# Artifact manifest

## Source and governance artifacts

| Artifact | Purpose |
|---|---|
| `.github/actions/deploy-production/action.yml` | Shared current-main guard, pre-auth Firebase CLI installation, validation, WIF authentication, explicit deployment, and audit recording |
| `.github/workflows/validate-pull-request.yml` | Read-only automatic PR build, YAML, and deployment-safety validation; never authenticates or deploys |
| `.github/workflows/deploy-hosting-production.yml` | Hosting-only manual deployment |
| `.github/workflows/deploy-functions-production.yml` | `coachingApi`-only manual deployment |
| `.github/workflows/deploy-firestore-rules-production.yml` | Rules-only manual deployment |
| `.github/workflows/deploy-firestore-indexes-production.yml` | Indexes-only manual deployment |
| `.github/workflows/deploy-full-release-production.yml` | Sequenced, boundary-separated approved release |
| `functions/src/index.ts` | Dedicated `coachingApi` runtime identity configuration |
| `docs/app/current/DEPLOYMENT_AND_OPERATIONS.md` | Reusable operational procedure and accepted deployment baseline |
| `docs/app/current/DEPLOYMENT_SECURITY.md` | Normative authentication, least-privilege, and approval boundary |
| `docs/history/milestones/2026-07-deployment-automation/CLOSEOUT.md` | Final milestone disposition and proposed future-work register |
| `docs/history/milestones/2026-07-deployment-automation/ACCEPTANCE_EVIDENCE.md` | Static, workflow, artifact, IAM, and production verification evidence |

## Implementation and deployment references

| Reference | Identifier |
|---|---|
| Deployment automation PR | [#3](https://github.com/niallfagan/adaptive-training-app/pull/3) |
| Project-number corrective PR | [#4](https://github.com/niallfagan/adaptive-training-app/pull/4) |
| Private-main verification corrective PR | [#5](https://github.com/niallfagan/adaptive-training-app/pull/5) |
| Production-deployed application commit | [`5df594d78ece550faec798ad209561dee487918c`](https://github.com/niallfagan/adaptive-training-app/commit/5df594d78ece550faec798ad209561dee487918c) |
| Full approved release | [Run 29425624578](https://github.com/niallfagan/adaptive-training-app/actions/runs/29425624578) |
| Hosting deployment record | Artifact `8347165882`; `sha256:d0f4637f75429fce1e407dbcbc3dc74c85158e33c443e1e2c14a6a85eeb87a4c` |
| Functions deployment record | Artifact `8347260259`; `sha256:833a686ab4c1791c12992a31d1edb7d508108879ba2131a462b8ec29bca95e39` |
| Firestore rules deployment record | Artifact `8347305045`; `sha256:5bba86cfb6c77d91734e9a331e73ad6258b65a005cad860a3cbe03012e5578cf` |
| Firestore indexes deployment record | Artifact `8347348221`; `sha256:c8d87d092dd4b04aa8ca2ed662f9d69d92137451f37614fa659b5e2c0c69bfd2` |
| Full-release record | Artifact `8347353859`; `sha256:2b7391dd02c20c22d1778749bc493fa0e0ba1729ea25e940dca26c51cba243e8` |

The full-release record reports `success/success/success/success` for Hosting, Functions, rules, and indexes. Component records preserve actor, project, project number, component, workflow, deployed Git SHA, explicit boundary, timestamps, result, target, and rollback guidance. The downloadable artifacts expire on 2026-10-13.

## Omitted artifacts

No repository ZIP, credential, service-account key, secret value, Firebase token, live response payload, or user data is included. The committed milestone evidence permanently preserves the deployed SHA, workflow run ID, artifact identifiers, SHA-256 digests, and recorded outcomes after the downloadable artifact files expire. The later documentation-only closeout commit is distinct from the production-deployed application commit and does not require deployment.
