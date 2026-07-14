# Deployment automation milestone closeout

**Classification:** Milestone  
**Branch:** `agent/deployment-automation-milestone`  
**Base SHA:** `ee8bf3e3e0c84362d22ecdc434c66720da6e1b32`  
**Pull request / final SHA:** recorded in the draft PR; merge SHA is not yet available.

## Result

Five manual-only production workflows establish separate Hosting, Functions, Firestore rules, Firestore indexes, and controlled full-release boundaries. They require an approved full current-main SHA, serialize production work, validate before WIF authentication, use pinned actions, deploy explicit targets, and emit audit summaries/artifacts. The full release uses separate jobs and the three narrow deployment identities, and reports partial completion.

`coachingApi` is configured to preserve the dedicated runtime service account. No cloud identity, IAM binding, API, GitHub variable/secret/environment setting, live secret, data, GPT, catalog, or production resource was changed.

**Deployment disposition:** deployment required. The first authorized Hosting attempt failed safely during composite-action template validation. The second attempt, from main SHA `216a17a885c0cfbf6f8c0a3cf5076d5481b9de9e`, failed safely when credential-free checkout prevented a later private-repository `git fetch`; dependency installation, Google authentication, and Firebase deployment did not run. The corrective patch verifies current `main` through the read-only GitHub API token while preserving `persist-credentials: false`. Production remains unchanged, and a new owner-authorized deployment attempt is still required.

## Remaining setup

Enable Security Token Service if needed; create the provider and four documented service accounts; apply least-privilege roles; restrict WIF claims to the documented IDs/ref/event/workflow paths; add the nine repository variables; verify the runtime identity can access the two existing secrets and required Firestore resources; review and merge the PR; then deliberately dispatch a focused workflow or the full release from current main.

## Governance

No document was superseded and no repository reorganization occurred. The milestone folder follows the existing history convention. No Issues were created.

## Proposed Issue register

### Complete and evidence one-time production deployment setup

- **Type:** Operations / security
- **Outcome:** Create and restrict WIF and the four documented identities, apply least-privilege IAM, add the documented GitHub variables, and evidence the first separately authorized deployment.
- **Priority/readiness:** Required before deployment; ready after product-owner authorization.

### Add manually triggered browser previews for unpublished application changes

- **Type:** Enhancement / operations / developer workflow
- **Current limitation:** Review is limited to temporary Codex previews and screenshots; there is no durable browser-accessible URL for an unpublished branch or pull-request commit.
- **Desired outcome:** A manual-only preview workflow accepts an exact commit SHA and creates a temporary Firebase Hosting preview URL for that unpublished commit, with defined expiration and cleanup.
- **Safety boundary:** It must not affect production Hosting. Prefer a separate Firebase preview project and narrowly scoped preview identity. Production remains a separate post-merge manual action.
- **Priority/readiness:** Priority is undecided, it is not designated as the next enhancement, and implementation requires a separate product decision and authorization.
