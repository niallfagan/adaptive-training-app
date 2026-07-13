# Catalog validation

**Status: Current — Normative**

## Static acceptance

Validate unique exercise IDs/names; exact canonical pairs; unique aliases with existing targets; equipment references; retirement mappings; stable ordering; manifest counts; reconciliation completeness; and checksums. For v1.2 the accepted projections contain 452 exercises, 72 equipment records, 794 aliases, 205 reconciliation/migration rows, and zero alternatives.

“Clean regeneration from source” is a separate provenance test and must not be claimed when the independent reviewed-input layer is absent. The current tree can validate internal consistency across generated JSON, application projections, manifests, scripts, and reconciliation data; restoring a complete input layer remains backlog work.

## Migration acceptance

Dry-run and apply reports must reconcile to the reviewed change set. Capture exact affected IDs and counts, preserve the pre-migration backup, and verify unchanged unrelated workout/readiness/history data. Apply requires explicit authorization. A successful command is insufficient without runtime verification.

## Runtime and integration acceptance

Confirm catalog status/version/counts, bounded library retrieval, exact canonical-pair behavior, aliases, presentation labels, and expected location mappings. Exercise feasibility is layered: the GPT compares required equipment with live location context; the backend validates payload structure and canonical identity but does not enforce the complete equipment intersection.

## Release evidence

Record repository/production SHAs, test results, manual checks, deployment state, backup, checksums, limitations, and every package artifact’s disposition. Preserve mismatches—such as the v1.2 package’s stale checksum-list filenames—rather than normalizing them away.
