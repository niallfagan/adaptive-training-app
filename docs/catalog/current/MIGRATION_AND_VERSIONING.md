# Migration and versioning

**Status: Current — Normative**

## Release procedure

1. Establish reviewed source decisions and identify the repository projections expected to change.
2. Validate unique IDs/names, aliases, equipment references, retirement mappings, and deterministic ordering.
3. Generate projections and compare them with the release manifest and reconciliation report. A clean-regeneration claim requires committed independent source inputs; v1.2 does not currently meet that condition.
4. Run the migration in no-write mode. Review exact additions, updates, removals, counts, and unrelated-data invariants.
5. Preserve a dated pre-migration backup and record its reference.
6. Apply only with explicit authorization. Verify Firestore/runtime status, app projections, GPT reads, and unchanged workout/readiness history.
7. Close with commit/production SHA, commands/tests, counts, affected IDs, backup, checksums, limitations, per-artifact dispositions, and supersession impact.

Never use a historical workbook as current executable authority, silently rewrite historical workout snapshots, or infer production state from a package alone. Rollback uses the recorded backup and prior manifest, followed by the same validation and runtime checks.

Catalog v1.2 evidence includes production SHA `69f8d22` and backup `catalog/backups/v1.2/2026-07-06T15-53-41-520Z/pre-migration.json`.
