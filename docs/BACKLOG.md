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

## Codex-operated delivery and preview

This is the approved next operations workstream, but no GitHub Issue has been created. Its planned phases are:

1. after explicit product-owner approval, allow Codex to dispatch only allowlisted production workflows from current `main` for the exact approved SHA, then monitor and report the run;
2. add temporary browser-accessible previews for an exact unpublished branch or pull-request SHA, preferably through a separate Firebase preview project and narrowly scoped identity, with expiration and cleanup; and
3. add a read-only production-access preflight and automated post-deployment smoke checks.

The safety boundary excludes arbitrary workflow dispatch, broad Google Cloud administration, production secrets exposed to Codex, permanent Google credentials, and any bypass of the current-main SHA guard. GitHub's audit record must identify the dispatching integration and preserve the owner-approved SHA. Rollback remains a separate deliberate approved dispatch. Other proposed enhancements remain deferred.

## Refresh pinned deployment toolchain runtimes and dependencies

A separate low-priority maintenance change should review the Node.js 20 runtime warnings emitted by the pinned setup-node and Google authentication actions, plus deprecated transitive-dependency warnings emitted while installing pinned Firebase CLI `14.22.0`. Review official successors, use immutable reviewed action and toolchain pins, and repeat proportionate deployment acceptance. This documentation-only closeout intentionally does not change any action or Firebase CLI pin.

## Investigate frontend production bundle size

The production build emitted a warning for an approximately 1.4 MB JavaScript chunk. A separate low-priority investigation should evaluate safe code splitting and load-performance improvements without sacrificing functionality, coaching quality, or application reliability. This proposal is unrelated to deployment acceptance and no GitHub Issue has been created.
