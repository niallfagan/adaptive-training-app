# Backlog

**Status: Backlog — Unimplemented**

## Multi-user identity and tenancy

The current system is single-user. Future design must resolve account ownership, roles, Firestore isolation, profile storage, migration, and admin/coach access. Do not design it as part of current documentation work.

## Multi-user coaching layer

Future work must separate universal doctrine, profile facts, derived user coaching policy, runtime readiness/history/preferences, and deployment instructions. Niall-derived rules intentionally remain distributed across GPT-003, GPT-004, and GPT-005.

## Isolated staging environment before additional genuine users

Before another genuine user depends on Strength AI, create a separate Firebase staging project, URL, users, credentials, and disposable data with production-like but isolated deployment and verification boundaries. A Firebase Hosting preview connected to production backend resources is not staging. This architecture is not required to use the current owner-approved bounded production-iteration model while the product owner remains the sole user, and this governance decision does not authorize staging implementation.

## Catalog source-input provenance

The v1.2 tree contains generated JSON, reconciliation data, application projections, manifests, and migration scripts, but no complete committed reviewed source-input CSV/workbook layer. Define and commit a governed input format in a later catalog change, with provenance and deterministic regeneration tests. Do not promote the omitted historical workbook: some of its decisions conflict with the accepted final baseline.

## Technical cleanup candidates

Review, but do not delete without separate authorization: `metadata.json`, incomplete/vestigial `users.json`, duplicate Firebase client configuration, referenced legacy v7 files, and freshness issues in `firebase-blueprint.json`.

## Residual Codex production-iteration capability gaps

The historical custom-control-plane Phase 1 remains deferred and is not the approved architecture. The installed GitHub integration can inspect repository and Actions information and merge an exact pull-request head but does not expose initial production workflow dispatch. Authenticated Chrome controlled from Codex Desktop is now the verified supportable Codex pathway for deliberate GitHub Actions dispatch and authenticated production application inspection under an active class-based authorization. The earlier possible MCP/app, OAuth, Cloud Run, Auth0, dedicated GitHub App, transactional challenge, audit-storage, and revocation design was assessed but not implemented and is not needed for the current route.

Automatic post-Hosting deployment smoke verification, an authoritative non-cacheable live build-SHA/run marker, and a checked revert-PR recovery procedure are implemented, deployed, verified, and owner accepted. Remaining optional gaps are first-class network-request and page-error capture, action-specific permission preflight, exact marked-test cleanup evidence when that pathway is used, CLI/PAT parity, and a direct rollback workflow. None blocks the accepted low-intervention workflow. Do not revive the historical custom service by default.

Prefer incremental improvements to the current native Chrome/GitHub route unless evidence establishes that a narrower supportable capability is insufficient. Any capability task must verify then-current tools and permissions, preserve deliberate workflow triggers, current-main-SHA and boundary guards, WIF, audit, revocation, hard stops, and current production safeguards, and obtain separate implementation authorization. Governance and documented capability never authorize production use without the applicable active class-based authorization.

## Temporary unpublished previews

Keep these as separate deferred enhancements, not part of the Phase 1 closeout and not automatically next:

- temporary browser-accessible previews for an exact unpublished branch or pull-request SHA, preferably through a separate preview project and narrow identity with expiration and cleanup.

No GitHub Issues have been created. Each enhancement requires a separate product decision, security review, prioritization, and authorization.

## Refresh pinned deployment toolchain runtimes and dependencies

A separate low-priority maintenance change should review the Node.js 20 runtime warnings emitted by the pinned setup-node and Google authentication actions, which GitHub currently forces onto the Node.js 24 action runtime, plus deprecated transitive-dependency warnings emitted while installing pinned Firebase CLI `14.22.0`. The pinned upstream action definitions still declare `runs.using: node20`, so the warning remains actionable. Review official successors, use immutable reviewed action and toolchain pins, and repeat proportionate deployment acceptance. No matching open GitHub Issue exists, and this documentation-only closeout intentionally does not change any action or Firebase CLI pin.

## Investigate frontend production bundle size

The production build emitted a warning for an approximately 1.4 MB JavaScript chunk. A separate low-priority investigation should evaluate safe code splitting and load-performance improvements without sacrificing functionality, coaching quality, or application reliability. This proposal is unrelated to deployment acceptance and no GitHub Issue has been created.
