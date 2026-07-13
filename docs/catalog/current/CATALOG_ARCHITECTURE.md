# Catalog architecture

**Status: Current — Normative**

## Current committed layers

Catalog v1.2 has four observable repository layers:

1. `catalog/generated/v1.2/`: generated equipment, exercise, and alias JSON; `catalogManifest.json`; and `catalog_reconciliation_v1_2.csv`.
2. `src/data/equipmentCatalog.ts` and `src/data/exercises_v7.ts`: application projections consumed by current code.
3. `scripts/catalog/`: validators, migration utilities, and acceptance checks, including the v1.2 migration path.
4. `docs/history/milestones/2026-07-catalog-v1.2/`: retained package evidence, counts, checksums, dispositions, production SHA, and backup reference.

The repository does not contain a complete reviewed source-input layer under `catalog/source`. The committed generated data, application projections, manifests, and scripts establish the implemented baseline, but do not prove clean regeneration from independently committed source inputs. This is a governance gap, not permission to recover input data from a superseded workbook.

## Identity and runtime projection

Canonical exercise identity is the exact `exerciseId` and `exerciseName` pair. Equipment IDs and aliases are separately governed. Runtime exercises and alternatives are user-scoped under `users/{uid}` in Firestore. Historical workout snapshots remain historical; a catalog migration must not silently rewrite them.

The backend checks canonical exercise ID/name pairs and payload structure. It does not load `requiredEquipmentIds` to prove complete location-equipment feasibility. The GPT must perform that pre-write feasibility check using live coaching context and catalog reads; the backend snapshots the selected location/equipment context.

## Authority

Executable repository projections and validators control current behavior. Release manifests and milestone records prove what was accepted. The omitted v1.2 workbook is historical input only: its store-everywhere treatment of bodyweight, floor, and wall conflicts with the accepted closeout, which treats them as implicit/non-equipment. See the milestone artifact manifest for its disposition.
