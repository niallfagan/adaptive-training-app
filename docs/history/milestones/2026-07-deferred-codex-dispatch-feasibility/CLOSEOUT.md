# Deferred Codex deployment-dispatch feasibility closeout

**Classification:** Milestone closeout — documentation and governance only; implementation deferred  
**Branch:** `agent/closeout-deferred-codex-dispatch-feasibility`  
**Base SHA:** `a36e6dc8d12fc43bad2a9f010e5385f94b4ef8ab`  
**Production application revision:** `5df594d78ece550faec798ad209561dee487918c`  
**Deployment disposition:** No deployment required

## Purpose and disposition

This record closes the Phase 1 investigation into owner-approved Codex dispatch of production GitHub Actions workflows. Read-only discovery confirmed that the installed GitHub integration can inspect repository and Actions information but does not expose the required narrowly constrained workflow-dispatch capability.

A possible custom control plane using a narrow MCP/app, OAuth, Cloud Run, Auth0, a dedicated GitHub App, transactional challenges, audit storage, and revocation controls was assessed. It was not implemented. Controlled surface-feasibility attempts were intentionally fail-closed and did not reach a production workflow dispatch. This was a controlled architecture investigation and test effort stopped before production implementation, not a failed production deployment.

The approach would add substantial setup, security, identity, hosting, credential, maintenance, testing, and operational burden for the limited convenience of avoiding the final manual GitHub step. The product owner therefore deferred Phase 1.

No Phase 1 production capability, service, GitHub App, Auth0 configuration, cloud project, credential, permission, or durable binary artifact exists. Existing deployment automation remains authoritative:

`Codex implementation → GitHub pull request → approved merge → separate manual GitHub workflow_dispatch → WIF-authenticated Firebase/Google Cloud deployment`

Routine Cloud Shell use remains eliminated. Manual GitHub dispatch remains acceptable.

## Revisit criteria

Reconsider Phase 1 only if at least one condition applies:

- OpenAI or the installed GitHub integration provides a native, supportable, narrowly constrained workflow-dispatch action with reliable per-call owner approval;
- GitHub provides a materially simpler native approval model suitable for this private repository/account;
- deployment frequency or operational burden makes the manual GitHub step meaningfully costly; or
- the product owner separately reauthorizes a custom deployment-control service after reviewing its continuing security and maintenance burden.

Future work must verify then-current OpenAI and GitHub capabilities. The historical Cloud Run/Auth0/custom-MCP research is not a committed architecture and requires fresh review and authorization.

## Historical evidence and uncertainty

The owner-supplied disposition is the authority for the external feasibility effort. The final local feasibility retry was force-closed after the Codex UI became unresponsive and produced no completion report. No unreported action is characterized as successful or failed. That retry did not authorize GitHub, Firebase, production Google Cloud, production Auth0, billing, or workflow dispatch. Transient local workspace cleanup is outside repository authority.

No secret, local absolute path, session token, browser cookie, or unnecessary personal-account identifier is recorded here.

## Separate deferred enhancements and proposed Issue disposition

No GitHub Issues were created. The following remain separate proposals, are not combined with this closeout, and are not automatically next:

| Proposed title | Type | Evidence and desired outcome | Priority and readiness |
|---|---|---|---|
| Revisit narrowly approved Codex workflow dispatch | Enhancement / operations / security | Revisit only when a listed criterion is met; verify current native capabilities and preserve exact-SHA, per-call owner approval, audit, and revocation boundaries | Deferred; needs a product and architecture decision |
| Add temporary exact-SHA browser previews | Enhancement / developer workflow / security | Provide expiring previews for an unpublished branch or PR SHA, preferably with a separate preview project, narrow identity, and cleanup | Deferred; needs product, security, and architecture decisions |
| Add read-only deployment preflight and smoke checks | Enhancement / operations | Add non-mutating preflight and automated post-deployment verification without broadening deployment authority | Deferred; needs separate scope and approval |
| Refresh pinned action and Firebase CLI dependencies | Maintenance / operations | Review deprecation warnings and supported successors while retaining immutable reviewed pins | Low priority; ready only after prioritization |
| Investigate frontend bundle size and code splitting | Maintenance / frontend / performance | Evaluate the approximately 1.4 MB production chunk and safe load-performance improvements | Low priority; ready only after prioritization |

## Documentation review

Changed:

- `AGENTS.md`: added durable Library/downloadable handoff, packaging, authority, filename, and sensitive-material rules.
- `docs/OWNER_WORKFLOW.md`: made GitHub authority explicit and added the owner-facing Library/ZIP handoff policy.
- `docs/BACKLOG.md`: replaced the previously approved-next dispatch workstream with the deferred disposition, narrow revisit criteria, and separate preview/preflight enhancements.
- `docs/CURRENT_PROJECT_STATE.md`: recorded manual dispatch as the current operational baseline and clarified that the feasibility effort created no capability or configuration.
- `CHANGELOG.md`: recorded the governance closeout and handoff-policy change.
- this closeout: preserves the historical disposition, evidence boundary, proposed Issue register, documentation review, and deployment status.

Considered but unchanged:

- `README.md`: already states that production deploys require separate manual GitHub Actions and that Codex tasks and PRs do not deploy.
- `docs/START_HERE.md`: reading order and authority routing remain accurate.
- `docs/DOCUMENTATION_AUTHORITY.md`: the existing hierarchy already separates current authority from historical evidence.
- `docs/history/README.md`: existing proportional closeout rules support this historical record; empty evidence or artifact files would misrepresent the investigation.
- `docs/app/current/DEPLOYMENT_AND_OPERATIONS.md`: already defines manual-only dispatch, separate approval, read-only PR validation, and no deployment for documentation.
- `docs/app/current/DEPLOYMENT_SECURITY.md`: current WIF, least-privilege, audit, and manual-approval security boundaries remain unchanged.
- `docs/app/current/SYSTEM_ARCHITECTURE.md`: no implemented component or architecture changed.
- all files under `.github/workflows/`: reviewed; no workflow behavior change is authorized or required.
- `.github/actions/deploy-production/action.yml`: reviewed; the production guard and deployment behavior remain unchanged.
- completed deployment-automation milestone records: remain accurate historical evidence and are not superseded.
- artifact/evidence manifest: none created because this closeout has no durable binary artifact or independent acceptance artifact.
- supersession register: no document was superseded.
- repository structure: the existing milestone-history location is appropriate; no reorganization is needed.

## Validation and acceptance boundary

Normal automatic pull-request validation is permitted and is the only workflow execution expected. No production workflow may be dispatched, rerun, canceled, or approved. Final validation run and draft pull-request identifiers are recorded in the pull request and final Codex report because they do not exist at branch-record creation time.

Final production-state claims and operational acceptance evidence remain governed by the existing rule: implementation-facing documentation is updated during implementation, while production-state claims are finalized only after separately approved deployment and verification. This documentation-only closeout requires no deployment.

## Final governance disposition

Phase 1 implementation is deferred. Existing manual GitHub deployment remains the approved routine method. No implementation, account, credential, cloud, GitHub configuration, workflow dispatch, or production change occurred. No Issue was created. This record does not supersede the completed deployment-automation milestone.
