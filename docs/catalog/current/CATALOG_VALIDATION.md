# Catalog validation

**Status: Current — Normative**

## Static acceptance

Validate unique exercise IDs/names; exact canonical pairs; unique aliases with existing targets; equipment references; retirement mappings; stable ordering; manifest counts; reconciliation completeness; and checksums. For v1.2 the accepted projections contain 452 exercises, 72 equipment records, 794 aliases, 205 reconciliation/migration rows, and zero alternatives.

“Clean regeneration from source” is a separate provenance test and must not be claimed when the independent reviewed-input layer is absent. The current tree can validate internal consistency across generated JSON, application projections, manifests, scripts, and reconciliation data; restoring a complete input layer remains backlog work.

For the retained v1.2 implementation, the exact repository validation sequence is:

```bash
npm ci
npm run lint
npm run build
(cd functions && npm ci && npm run build)
node scripts/catalog/test_catalog_v1_2_polish.cjs
```

Expected result: frontend and Functions builds succeed and the static v1.2 acceptance script reports no catalog, alias, equipment-reference, reconciliation, or count failure.

## Migration acceptance

Dry-run and apply reports must reconcile to the reviewed change set. Capture exact affected IDs and counts, preserve the pre-migration backup, and verify unchanged unrelated workout/readiness/history data. Apply requires explicit authorization. A successful command is insufficient without runtime verification.

The still-present v1.2 migration script is invoked in no-write mode as follows. Replace the placeholder with the authorized account UID through an approved secure source; never copy a personal UID into documentation or command history.

```bash
node scripts/catalog/migrate_catalog_v1_2_polish.cjs \
  --project-id=adaptive-training-app-48892 \
  --user-id="REPLACE_WITH_AUTHORIZED_USER_UID"
```

The dry run must report only the reviewed location/catalog changes and perform no writes. Applying the accepted v1.2 migration used the same command with `--apply`:

```bash
node scripts/catalog/migrate_catalog_v1_2_polish.cjs \
  --project-id=adaptive-training-app-48892 \
  --user-id="REPLACE_WITH_AUTHORIZED_USER_UID" \
  --apply
```

This is a production data operation. Before `--apply`, require explicit authorization, confirm the exact project and user, review the dry-run output, and confirm the backup destination. These commands are specific to the retained v1.2 script and are not automatically safe for a future catalog release.

## Runtime and integration acceptance

Confirm catalog status/version/counts, bounded library retrieval, exact canonical-pair behavior, aliases, presentation labels, and expected location mappings. Exercise feasibility is layered: the GPT compares required equipment with live location context; the backend validates payload structure and canonical identity but does not enforce the complete equipment intersection.

After an authorized v1.2 apply, rerun the migration without `--apply` using the dry-run command above. Expected result: `locationChanges: []`. Then rerun:

```bash
node scripts/catalog/test_catalog_v1_2_polish.cjs
```

Verify live catalog/API status reports schema/catalog 1.2, 452 exercises, 72 equipment records, 794 aliases, structured equipment, and no legacy fields; confirm the six added exercise IDs resolve; confirm `Air / Assault Bike`, `TRX Bands`, and `EZ Curl Bar` presentation; save both retained locations without an unknown-equipment error; and confirm workout/readiness/import counts are unchanged. Record evidence rather than treating the commands alone as acceptance.

## Release evidence

Record repository/production SHAs, test results, manual checks, deployment state, backup, checksums, limitations, and every package artifact’s disposition. Preserve mismatches—such as the v1.2 package’s stale checksum-list filenames—rather than normalizing them away.
