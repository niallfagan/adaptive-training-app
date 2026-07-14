# Artifact manifest

| Artifact | Purpose |
|---|---|
| `.github/actions/deploy-production/action.yml` | Shared guard, pre-auth Firebase CLI installation, validation, WIF authentication, deployment, and audit recording |
| `.github/workflows/validate-pull-request.yml` | Read-only automatic PR build, YAML, and deployment-safety validation; never authenticates or deploys |
| `.github/workflows/deploy-hosting-production.yml` | Hosting-only manual deployment |
| `.github/workflows/deploy-functions-production.yml` | `coachingApi`-only manual deployment |
| `.github/workflows/deploy-firestore-rules-production.yml` | Rules-only manual deployment |
| `.github/workflows/deploy-firestore-indexes-production.yml` | Indexes-only manual deployment |
| `.github/workflows/deploy-full-release-production.yml` | Sequenced, boundary-separated approved release |
| `functions/src/index.ts` | Dedicated runtime identity |
| `docs/app/current/DEPLOYMENT_SECURITY.md` | Normative authentication and approval boundary |

No generated binary, repository ZIP, credential, secret value, deployment output, tag, or release is included. Branch and PR preserve exact content history; the merge SHA is pending.
