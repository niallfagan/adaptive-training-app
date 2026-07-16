# Backlog

**Status: Backlog — Unimplemented**

## Multi-user identity and tenancy

The current system is single-user. Future design must resolve account ownership, roles, Firestore isolation, profile storage, migration, and admin/coach access. Do not design it as part of current documentation work.

## Multi-user coaching layer

Future work must separate universal doctrine, profile facts, derived user coaching policy, runtime readiness/history/preferences, and deployment instructions. Niall-derived rules intentionally remain distributed across GPT-003, GPT-004, and GPT-005.

## Block-label wording

The shared workout-import validator accepts `blockLabel` values of exactly 32 characters and rejects only values longer than 32, but its error says “under 32 characters.” The behavior is correctly inclusive; the message is inaccurate. This documentation PR intentionally makes no code change. Create a GitHub Issue for the message-only correction after this PR is merged.

## Catalog source-input provenance

The v1.2 tree contains generated JSON, reconciliation data, application projections, manifests, and migration scripts, but no complete committed reviewed source-input CSV/workbook layer. Define and commit a governed input format in a later catalog change, with provenance and deterministic regeneration tests. Do not promote the omitted historical workbook: some of its decisions conflict with the accepted final baseline.

## Technical cleanup candidates

Review, but do not delete without separate authorization: `metadata.json`, incomplete/vestigial `users.json`, duplicate Firebase client configuration, referenced legacy v7 files, and freshness issues in `firebase-blueprint.json`.

## Deferred Codex deployment-dispatch feasibility

Phase 1 is deferred and is not the approved next architecture. Read-only discovery confirmed that the installed GitHub integration can inspect repository and Actions information but does not expose the required narrowly constrained production workflow-dispatch capability. A custom control plane involving a narrow MCP/app, OAuth, Cloud Run, Auth0, a dedicated GitHub App, transactional challenges, audit storage, and revocation controls was assessed but not implemented. Controlled surface-feasibility attempts failed closed and did not reach a production workflow dispatch.

The custom approach imposed disproportionate identity, hosting, credential, security, maintenance, testing, and operational burden for the limited convenience gained. Manual GitHub `workflow_dispatch` therefore remains the approved routine deployment method.

Reconsider only if a native, supportable OpenAI/GitHub action provides narrow dispatch with reliable per-call owner approval; GitHub offers a materially simpler suitable native approval model; deployment frequency makes the manual step meaningfully costly; or the product owner separately reauthorizes a custom service after reviewing its ongoing burden. Any future work must verify then-current capabilities and obtain fresh approval rather than treating the historical custom-service design as committed.

## Temporary unpublished previews and deployment checks

Keep these as separate deferred enhancements, not part of the Phase 1 closeout and not automatically next:

- temporary browser-accessible previews for an exact unpublished branch or pull-request SHA, preferably through a separate preview project and narrow identity with expiration and cleanup; and
- read-only production preflight plus automated post-deployment smoke checks.

No GitHub Issues have been created. Each enhancement requires a separate product decision, security review, prioritization, and authorization.

## Refresh pinned deployment toolchain runtimes and dependencies

A separate low-priority maintenance change should review the Node.js 20 runtime warnings emitted by the pinned setup-node and Google authentication actions, plus deprecated transitive-dependency warnings emitted while installing pinned Firebase CLI `14.22.0`. Review official successors, use immutable reviewed action and toolchain pins, and repeat proportionate deployment acceptance. This documentation-only closeout intentionally does not change any action or Firebase CLI pin.

## Investigate frontend production bundle size

The production build emitted a warning for an approximately 1.4 MB JavaScript chunk. A separate low-priority investigation should evaluate safe code splitting and load-performance improvements without sacrificing functionality, coaching quality, or application reliability. This proposal is unrelated to deployment acceptance and no GitHub Issue has been created.
