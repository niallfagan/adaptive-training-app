# Strength AI catalog

**Status: Executable authority (projection and migration role)**

Catalog v1.2 is the current recorded release. The committed catalog baseline consists of generated v1.2 JSON and reconciliation data in `catalog/generated/v1.2`, application projections in `src/data`, release manifests, and the validation/migration scripts in `scripts/catalog`. Historical approved-package material and release evidence are recorded in `docs/history/milestones/2026-07-catalog-v1.2`.

There is no complete committed reviewed-input CSV/workbook layer under `catalog/source` at this revision. Do not describe generated projections as their own reproducible source. That governance gap is tracked in `docs/BACKLOG.md`; the historical workbook is deliberately not current authority.

Use the repository's `scripts/catalog/` commands to validate the committed projections, compare counts and manifests, and dry-run migrations. Apply or deploy only with explicit authorization and an independently preserved backup. Current governance is in [`docs/catalog/current`](../docs/catalog/current/CATALOG_ARCHITECTURE.md).
