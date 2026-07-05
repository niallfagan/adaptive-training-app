#!/usr/bin/env python3
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
import sys

REPO = Path(__file__).resolve().parents[2]
LEGACY = REPO / "src/data/exercises_seed.json"
GENERATED = REPO / "catalog/generated/v1.1/exerciseCatalog.json"
REPORT = REPO / "catalog/generated/v1.1/runtimeEnrichmentAudit.json"

FIELDS = [
    "exerciseTier",
    "defaultRepRange",
    "fatigueCost",
    "progressionType",
    "defaultLoadUnit",
    "defaultLoadType",
    "techniqueCues",
    "programmingIntent",
    "notes",
]


def present(value: object) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, list):
        return len(value) > 0
    return True


def main() -> int:
    if not LEGACY.is_file():
        print(f"ERROR: Missing legacy seed: {LEGACY}", file=sys.stderr)
        return 1
    if not GENERATED.is_file():
        print(f"ERROR: Missing generated catalog: {GENERATED}", file=sys.stderr)
        return 1

    legacy = json.loads(LEGACY.read_text(encoding="utf-8"))
    generated = json.loads(GENERATED.read_text(encoding="utf-8"))

    legacy_by_id = {row["exerciseId"]: row for row in legacy}
    active_by_id = {row["exerciseId"]: row for row in generated}

    inherited_ids = sorted(set(legacy_by_id) & set(active_by_id))
    new_ids = sorted(set(active_by_id) - set(legacy_by_id))
    retired_ids = sorted(set(legacy_by_id) - set(active_by_id))

    field_stats: dict[str, dict[str, int]] = {}
    examples_missing: dict[str, list[dict[str, str]]] = {}

    for field in FIELDS:
        inherited_present = 0
        inherited_blank = 0
        new_without_source = 0
        missing_examples: list[dict[str, str]] = []

        for exercise_id in inherited_ids:
            old = legacy_by_id[exercise_id]
            if present(old.get(field)):
                inherited_present += 1
            else:
                inherited_blank += 1
                if len(missing_examples) < 15:
                    missing_examples.append({
                        "exerciseId": exercise_id,
                        "exerciseName": active_by_id[exercise_id]["exerciseName"],
                    })

        for exercise_id in new_ids:
            new_without_source += 1

        field_stats[field] = {
            "inheritedExercisesWithValue": inherited_present,
            "inheritedExercisesBlank": inherited_blank,
            "newExercisesWithoutLegacySource": new_without_source,
            "totalExercisesNeedingDecisionOrEnrichment": (
                inherited_blank + new_without_source
            ),
        }
        examples_missing[field] = missing_examples

    legacy_active_counts = Counter(
        "active" if row.get("active") else "inactive"
        for row in legacy
    )

    category_counts = Counter(row["exerciseCategory"] for row in generated)

    recommendations = {
        "requiredForCatalogIdentityAndSelection": [
            "exerciseId",
            "exerciseName",
            "exerciseCategory",
            "movementPattern",
            "exercisePurpose",
            "unilateral",
            "requiredEquipmentIds",
            "active",
            "catalogVersion",
        ],
        "safeToRetainWhenTrustedLegacyValueExists": [
            "defaultRepRange",
            "fatigueCost",
            "progressionType",
            "defaultLoadUnit",
            "defaultLoadType",
            "techniqueCues",
            "programmingIntent",
            "notes",
        ],
        "candidateForDeletion": [
            "exerciseTier",
            "equipment",
        ],
        "notRequiredToBlockCatalogRelease": [
            "defaultRepRange",
            "fatigueCost",
            "progressionType",
            "defaultLoadUnit",
            "defaultLoadType",
            "techniqueCues",
            "programmingIntent",
            "notes",
        ],
        "recommendedPolicy": (
            "Use the audited catalog fields as the complete required canonical "
            "record. Inherit trusted legacy enrichment only for surviving IDs. "
            "Do not invent enrichment for new exercises. Make enrichment fields "
            "optional in the runtime type and UI, then improve them later through "
            "a separate controlled enrichment release."
        ),
    }

    report = {
        "status": "PASS",
        "legacySeedCount": len(legacy),
        "generatedActiveCount": len(generated),
        "survivingIdsWithLegacySource": len(inherited_ids),
        "newIdsWithoutLegacySource": len(new_ids),
        "legacyIdsNotActiveInNewCatalog": len(retired_ids),
        "legacyActiveCounts": dict(sorted(legacy_active_counts.items())),
        "newCatalogCategoryCounts": dict(sorted(category_counts.items())),
        "fieldCoverage": field_stats,
        "missingLegacyExamples": examples_missing,
        "retiredLegacyIds": retired_ids,
        "recommendations": recommendations,
    }

    REPORT.write_text(
        json.dumps(report, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    print("=== RUNTIME ENRICHMENT AUDIT ===")
    print(f"Legacy seed exercises:             {len(legacy)}")
    print(f"Generated active exercises:        {len(generated)}")
    print(f"Surviving IDs with legacy source:  {len(inherited_ids)}")
    print(f"New IDs without legacy source:     {len(new_ids)}")
    print(f"Legacy IDs not active in v1.1:     {len(retired_ids)}")
    print()

    print("Field coverage:")
    for field in FIELDS:
        stats = field_stats[field]
        print(
            f"  {field}: "
            f"{stats['inheritedExercisesWithValue']} inherited values; "
            f"{stats['inheritedExercisesBlank']} inherited blanks; "
            f"{stats['newExercisesWithoutLegacySource']} new without source"
        )

    print()
    print("Recommended schema policy:")
    print(
        "  Canonical identity fields required; legacy enrichment optional. "
        "Delete exerciseTier and free-text equipment. Do not block catalog "
        "release on enrichment for new exercises."
    )
    print()
    print(f"Report written to: {REPORT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
