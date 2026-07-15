# Deployment automation milestone closeout

**Classification:** Milestone  
**Implementation branch:** `agent/deployment-automation-milestone`  
**Implementation base SHA:** `ee8bf3e3e0c84362d22ecdc434c66720da6e1b32`  
**Implementation pull requests:** [#3](https://github.com/niallfagan/adaptive-training-app/pull/3), [#4](https://github.com/niallfagan/adaptive-training-app/pull/4), and [#5](https://github.com/niallfagan/adaptive-training-app/pull/5)  
**Production-deployed application SHA:** `5df594d78ece550faec798ad209561dee487918c`  
**Post-deployment closeout branch:** `agent/closeout-deployment-automation-milestone`

## Final result

The milestone is operationally accepted. Five manual-only workflows provide separate Hosting, Functions, Firestore rules, Firestore indexes, and controlled full-release boundaries. They require the exact approved current-main SHA, serialize production work, validate and install the pinned Firebase CLI before WIF authentication, use immutable action pins, deploy explicit component targets, and emit audit summaries and artifacts.

Production project `adaptive-training-app-48892` (project number `898248463756`) runs the accepted application revision at `https://adaptive-training-app-48892.web.app`. Hosting, `coachingApi`, Firestore rules, and Firestore indexes were deployed and verified. Full approved release [run 29425624578](https://github.com/niallfagan/adaptive-training-app/actions/runs/29425624578) completed approval, Hosting, Functions, rules, indexes, and release-summary jobs successfully; the summary recorded `success/success/success/success`.

The `coachingApi` runtime identity is `coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com`. A normal production coaching request succeeded, and the active-workout and workout-history views loaded without missing-index errors. Hosting was visually verified.

## IAM and credential disposition

The Functions deployment identity has Service Account User only on the service accounts required by deployment, including the App Engine default service account after the Firebase CLI identified that requirement. It has Secret Manager Viewer on `COACH_API_KEY` and `AUTHORIZED_USER_UID` so deployment can inspect secret metadata. The dedicated runtime identity retains Secret Accessor on both secrets. After runtime and production coaching verification, the legacy default Compute service account's Secret Accessor bindings were removed from both secrets.

No secret values are included. Deployment uses short-lived Workload Identity Federation; no permanent Google credential, service-account JSON key, or `FIREBASE_TOKEN` is used.

## Failure chronology

Four failed attempts or blockers were surfaced clearly and corrected without permanent credentials:

1. unsupported direct `vars` access in the composite action failed workflow loading before authentication or deployment;
2. credential-free checkout in the private repository made a later `git fetch` fail before authentication or deployment;
3. Functions deployment identified missing `iam.serviceAccounts.ActAs` on the App Engine default service account; and
4. Functions deployment identified missing `secretmanager.secrets.get` on the two Function-bound secrets.

The first two produced reviewed code patches in PRs #4 and #5. The latter two were resolved with narrowly scoped one-time IAM changes before final successful deployment. These chronological failures do not supersede the final successful acceptance evidence.

## Commit and deployment distinction

The production application revision remains `5df594d78ece550faec798ad209561dee487918c`. This closeout is a later documentation-only commit on the closeout draft pull request. Merging that pull request will move repository `main` without changing the deployed application revision. No production deployment is required for the closeout pull request.

## Governance and repository disposition

Implementation documentation accompanied the implementation pull requests. Final production-state, operational acceptance, artifact-manifest, and milestone-closeout claims were completed only after separately approved merge, deployment, and verification. Merge approval, deployment approval, and final closeout remain separate gates.

No document was superseded, no repository reorganization occurred, and no GitHub Issues were created. The old proposal to complete one-time production deployment setup is retired because setup and operational acceptance are complete. The separate preview proposal is folded into the next operations workstream below.

## Accepted limitations

- No GitHub plan upgrade or environment-reviewer gate is currently approved.
- Cloud Shell remains available only for exceptional IAM, secret, billing, architecture, or emergency operations.
- The recurring Regional Access Boundary/Gaia warning was non-blocking and requires action only if it becomes operationally disruptive.
- No deliberate live-production rollback exercise was performed. The reviewed rollback procedure remains the accepted control.

## Proposed Issue register

### Codex-operated delivery and preview

- **Type:** Enhancement / operations / developer workflow / security
- **Status:** Approved next operations workstream; no Issue created
- **Phase 1:** After explicit product-owner approval, allow Codex to dispatch only allowlisted production workflows from current `main` for the exact approved SHA, then monitor and report the run.
- **Phase 2:** Create a temporary browser-accessible preview for an exact unpublished branch or pull-request SHA, preferably with a separate Firebase preview project and narrowly scoped preview identity, plus expiration and cleanup.
- **Phase 3:** Add a read-only production-access preflight and automated post-deployment smoke checks.
- **Safety boundaries:** No arbitrary workflow dispatch, broad Google Cloud administration, production secrets exposed to Codex, permanent Google credentials, or bypass of the current-main SHA guard. GitHub's audit record must identify the dispatching integration and preserve the owner-approved SHA. Rollback remains a separate deliberate approved dispatch.
- **Impact/priority:** This is the approved next operations workstream. Unrelated enhancements remain deferred.
- **Readiness:** Requires separate design, implementation, security review, and product-owner authorization.

### Refresh pinned deployment toolchain runtimes and dependencies

- **Type:** Maintenance / operations
- **Evidence:** The pinned setup-node and Google authentication actions emit Node.js 20 runtime warnings. Installing pinned Firebase CLI `14.22.0` emits deprecated transitive-dependency warnings.
- **Desired outcome:** Review official successors, use immutable reviewed action and toolchain pins, and repeat proportionate deployment acceptance.
- **Impact/priority:** Low priority; the warnings did not block accepted deployment.
- **Readiness:** Ready for a separate maintenance decision. Action and Firebase CLI pins are intentionally unchanged by this documentation-only closeout.

### Investigate frontend production bundle size

- **Type:** Maintenance / frontend / performance
- **Evidence:** The production build emitted an approximately 1.4 MB JavaScript chunk warning.
- **Desired outcome:** Investigate safe code splitting and load-performance improvements without sacrificing functionality, coaching quality, or application reliability.
- **Impact/priority:** Low priority and unrelated to deployment acceptance.
- **Readiness:** Ready for a separate investigation decision; no Issue has been created.
