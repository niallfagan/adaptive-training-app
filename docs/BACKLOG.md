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

## Deferred Codex deployment-dispatch feasibility

The historical custom-control-plane Phase 1 remains deferred and is not the approved architecture. Read-only discovery still confirms that the installed GitHub integration can inspect repository and Actions information and merge an exact pull-request head but does not expose the required narrowly constrained initial production workflow-dispatch capability. The earlier possible MCP/app, OAuth, Cloud Run, Auth0, dedicated GitHub App, transactional challenge, audit-storage, and revocation design was assessed but not implemented. Controlled feasibility attempts failed closed and did not reach production dispatch.

The owner has since approved a class-based bounded production-iteration operating model, but governance approval does not create its technical prerequisites. Manual GitHub `workflow_dispatch` remains the current routine route. The narrowest activation task is to verify or add a supportable Codex-capable initial dispatch operation that enforces the active window, expiry, exact SHA, and boundary, then establish a governed authenticated Codex Desktop production-browser procedure, permission preflight, automatic or reliably repeatable post-deployment smoke verification, exact marked-test cleanup verification, and a verified rollback route. Do not revive the historical custom service by default.

Prefer a native, supportable OpenAI/GitHub action with reliable active-window scope and expiry enforcement or a materially simpler GitHub-native route. Any capability task must verify then-current tools and permissions, preserve deliberate workflow triggers, current-main-SHA and boundary guards, WIF, audit, revocation, hard stops, and current production safeguards, and obtain separate implementation authorization. The class-based governance decision supplies the operating outcome but does not authorize production use during capability development.

## Temporary unpublished previews and deployment checks

Keep these as separate deferred enhancements, not part of the Phase 1 closeout and not automatically next:

- temporary browser-accessible previews for an exact unpublished branch or pull-request SHA, preferably through a separate preview project and narrow identity with expiration and cleanup; and
- read-only production preflight plus automated post-deployment smoke checks.

No GitHub Issues have been created. Each enhancement requires a separate product decision, security review, prioritization, and authorization.

## Refresh pinned deployment toolchain runtimes and dependencies

A separate low-priority maintenance change should review the Node.js 20 runtime warnings emitted by the pinned setup-node and Google authentication actions, plus deprecated transitive-dependency warnings emitted while installing pinned Firebase CLI `14.22.0`. Review official successors, use immutable reviewed action and toolchain pins, and repeat proportionate deployment acceptance. This documentation-only closeout intentionally does not change any action or Firebase CLI pin.

## Investigate frontend production bundle size

The production build emitted a warning for an approximately 1.4 MB JavaScript chunk. A separate low-priority investigation should evaluate safe code splitting and load-performance improvements without sacrificing functionality, coaching quality, or application reliability. This proposal is unrelated to deployment acceptance and no GitHub Issue has been created.
