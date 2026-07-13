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
