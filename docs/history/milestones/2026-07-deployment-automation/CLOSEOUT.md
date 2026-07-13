# Deployment automation milestone closeout

**Classification:** Milestone  
**Branch:** `agent/deployment-automation-milestone`  
**Base SHA:** `ee8bf3e3e0c84362d22ecdc434c66720da6e1b32`  
**Pull request / final SHA:** recorded in the draft PR; merge SHA is not yet available.

## Result

Five manual-only production workflows establish separate Hosting, Functions, Firestore rules, Firestore indexes, and controlled full-release boundaries. They require an approved full current-main SHA, serialize production work, validate before WIF authentication, use pinned actions, deploy explicit targets, and emit audit summaries/artifacts. The full release uses separate jobs and the three narrow deployment identities, and reports partial completion.

`coachingApi` is configured to preserve the dedicated runtime service account. No cloud identity, IAM binding, API, GitHub variable/secret/environment setting, live secret, data, GPT, catalog, or production resource was changed.

**Deployment disposition:** deployment required but not authorized.

## Remaining setup

Enable Security Token Service if needed; create the provider and four documented service accounts; apply least-privilege roles; restrict WIF claims to the documented IDs/ref/event/workflow paths; add the nine repository variables; verify the runtime identity can access the two existing secrets and required Firestore resources; review and merge the PR; then deliberately dispatch a focused workflow or the full release from current main.

## Governance

No document was superseded and no repository reorganization occurred. The milestone folder follows the existing history convention. No Issues were created. One proposed operations Issue is to execute and evidence the one-time Google/GitHub setup and first authorized release.
