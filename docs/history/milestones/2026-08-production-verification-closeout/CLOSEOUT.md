# Production verification enhancement closeout

**Status:** Operationally closed

**Owner acceptance:** 2026-08-05 America/Chicago

## Objective and classification

This feature/enhancement hardened production identity, post-deployment Hosting verification, audit truthfulness, GitHub Free repository controls, and governed rollback preparation. Its production release and security evidence have meaningful audit value, so this proportional milestone record preserves the formal closeout without reclassifying the approved product scope as a milestone.

The implementation and its first live release are complete. This closeout task is documentation-only and began from verified `main` commit `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` on branch `codex/close-production-verification`. Closeout Draft PR [#48](https://github.com/niallfagan/adaptive-training-app/pull/48) records the exact published head authoritatively; a documentation commit cannot contain its own eventual commit identity.

## Implementation and repository acceptance

- Repository: `niallfagan/adaptive-training-app`
- Implementation pull request: [#47](https://github.com/niallfagan/adaptive-training-app/pull/47)
- Independently accepted exact implementation head: `2e25a0c2ad422c8b3cb55341f3605f8420f5f768`
- Prior verified `main`: `51f2abf4ecbc43d1e013f0f2ed39586d8128b906`
- Expected-head guarded squash merge: `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`
- Relationship: the squash commit has the prior verified `main` as its sole parent, and its tree exactly matches the independently accepted implementation head.

PR #47 added exact Hosting build identity, bounded live-marker and app-shell smoke verification, fail-closed deployment audit evidence, checked single-boundary revert-PR validation, related automated coverage, current operations/security guidance, and compatible GitHub Free hardening. Exact-head independent review accepted the published implementation candidate before merge and first release.

## Deployment and operational acceptance

Deployment disposition: **deployment completed and verified**.

Hosting-only [workflow run 31060147406](https://github.com/niallfagan/adaptive-training-app/actions/runs/31060147406), attempt 1, completed successfully from `main` at exact commit `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` through boundary `hosting:adaptive-training-app-48892`. Deployment artifact `deployment-record-hosting-31060147406-deploy`, ID `8951790578`, digest `sha256:d09b278eaefa8157beb5c0a8799ae59160a1e9effe7d9562394093d1777a1bfe`, records project `adaptive-training-app-48892`, project number `898248463756`, workflow attempt 1, and deployment, smoke, and overall success. Smoke passed on attempt 1 and recorded the exact deployed SHA, workflow run ID, and run attempt.

A separate public marker read returned HTTP 200, `application/json`, `Cache-Control: no-store, max-age=0, must-revalidate`, and the same exact SHA/run identity. Authenticated live inspection rendered the application online and cloud-synced, navigated to Settings, reloaded the route successfully, and found no visible alert. No production record was created or changed. After cumulative independent review and that live inspection, the product owner explicitly accepted the result as complete on 2026-08-05 America/Chicago.

No Functions, Firestore rules or indexes, IAM, secrets, live data, GitHub settings or plan, or Strength AI GPT configuration changed during the Hosting-only release. The documentation-only closeout pull request does not require deployment or another inspection of the unchanged live application.

## Documentation disposition

- Updated `CHANGELOG.md`, `docs/CURRENT_PROJECT_STATE.md`, current deployment operations/security guidance, and `docs/BACKLOG.md` from implementation-candidate/deployment-pending language to the accepted deployed state.
- Added this closeout, acceptance-evidence record, and artifact manifest because the release controls and production evidence have enduring audit value.
- `README.md`, `AGENTS.md`, `docs/START_HERE.md`, app product/architecture documents, catalog documents, GPT documents, and `docs/archive/SUPERSESSION_REGISTER.md` remain accurate and require no change. The enhancement does not change reading order, product behavior beyond the already documented release controls, catalog or GPT baselines, or document authority; it supersedes no document.
- Repository structure is unchanged apart from this proportional record in the existing milestone-history family. No new current authority or document family was created.

## Follow-up disposition

### Proposed Issue: Refresh pinned deployment action runtimes and Firebase CLI dependencies

| Field | Proposed content |
|---|---|
| Title | Refresh pinned deployment action runtimes and Firebase CLI dependencies |
| Type | Maintenance / operations / security |
| Suggested labels | `maintenance`, `operations`, `security` |
| Evidence | GitHub warned that the pinned `actions/setup-node` and `google-github-actions/auth` releases target deprecated Node.js 20 action runtimes and are currently forced to Node.js 24. The exact pinned upstream `action.yml` files still declare `runs.using: node20`. Installing pinned Firebase CLI `14.22.0` also emits deprecated transitive-dependency warnings. Repository Issue searches for these terms returned no matching open Issue. |
| Desired outcome | Review supported official successors, update only to immutable reviewed action and toolchain pins compatible with repository allowlists and WIF, preserve all deployment guards, and repeat proportionate pull-request and authorized deployment acceptance. |
| Impact and urgency | Low-priority preventive maintenance. The warnings did not block or invalidate the accepted release, but delayed refresh increases the risk of a later forced-runtime incompatibility. |
| Dependencies or blockers | Product-owner approval; review of current upstream releases and immutable SHAs; Actions allowlist compatibility; separate deployment authority for production acceptance. |
| References | `.github/actions/deploy-production/action.yml`; `.github/workflows/validate-pull-request.yml`; `.github/workflows/browser-evidence.yml`; `docs/BACKLOG.md`; PR #47; run 31060147406; pinned [`actions/setup-node` definition](https://github.com/actions/setup-node/blob/49933ea5288caeca8642d1e84afbd3f7d6820020/action.yml); pinned [`google-github-actions/auth` definition](https://github.com/google-github-actions/auth/blob/c200f3691d83b41bf9bbd8638997a462592937ed/action.yml) |
| Readiness | Ready for a separate Codex maintenance task after product-owner approval; no product decision is required beyond priority and authorization. |

No Issue was created for this warning because this task has no Issue-creation authority. CLI/PAT parity and a direct rollback workflow remain optional backlog context, not closeout blockers or proposed Issues here. First-class page-error/network capture and action-specific permission preflight also remain backlog context. The two identical initial browser-extension messaging-channel console errors observed during live inspection did not recur during navigation or reload and had no visible application effect; they are not actionable product evidence unless they recur in a product-owned context.

### Proposed Issue: Triage and remediate production dependency advisories

| Field | Proposed content |
|---|---|
| Title | Triage and remediate production dependency advisories |
| Type | Security / maintenance / dependencies |
| Suggested labels | `security`, `maintenance`, `dependencies` |
| Evidence | Lockfile installation reported 18 total advisories. A read-only `npm audit --omit=dev --json` reported 16 production-dependency advisories: 6 high, 9 moderate, and 1 low. Direct affected packages were `react-router-dom` (high) and `firebase-admin` (moderate); transitive findings included `react-router`, `postcss`, `fast-xml-parser`, `fast-uri`, `brace-expansion`, `@google-cloud/firestore`, `@google-cloud/storage`, `gaxios`, `google-gax`, `protobufjs`, `retry-request`, `teeny-request`, `uuid`, and `body-parser`. Repository Issue searches found no matching dedicated open Issue. |
| Desired outcome | Reproduce the audit on current `main`; map each advisory to bundled, server, build-only, or unreachable paths; identify supported non-breaking or deliberately reviewed major upgrades; update lockfiles and tests; and document any accepted residual risk. Do not use an unreviewed bulk `npm audit fix --force`. |
| Impact and urgency | Medium-priority security triage because six production-graph advisories are rated high. This closeout did not establish exploitability or user impact, and the documentation task introduced none of the dependencies. |
| Dependencies or blockers | Product-owner approval; current advisory review; compatibility testing for React Router and Firebase Admin; proportionate frontend, Functions, and browser validation; separate release authority if runtime dependencies change production output. |
| References | `package.json`; `package-lock.json`; `functions/package.json`; `functions/package-lock.json`; documentation-only closeout validation output |
| Readiness | Ready for a separate Codex security-maintenance investigation after product-owner approval; remediation scope depends on reachability and compatibility findings. |

No Issue was created for this finding. It is not a closeout blocker because it predates this documentation-only task and no application, dependency, or production state changed here; it is nevertheless actionable and requires durable security triage.

## Independent closeout review decision

Independent review of PR #48 at exact head `6c7620fca98c9cf9c853a0581c99155f18976ed2` confirmed the closeout except for one factual manifest path: `scripts/validate-revert-pr.mjs` did not exist. Repository inspection confirmed that the checked verifier is `scripts/verify-revert-pr.mjs`, which is imported by the fast tests and required by the production release-control validator. This deterministic documentation correction was approved together with expected-head guarded squash-merge authority for the corrected PR head.

## Final disposition

The implementation is repository accepted, deployed, verified, and owner accepted. Independent closeout review is complete, every substantive prerequisite for operational closure is reconciled in this record, and repository acceptance is established by the expected-head guarded squash merge recorded authoritatively in PR #48. Nothing here authorizes later deployment, live-data mutation, security administration, dependency remediation, or Strength AI GPT changes.
