#!/usr/bin/env python3
from __future__ import annotations

import csv
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

CATALOG_VERSION = "1.1"
EXPECTED_COUNTS = {
    "equipment": 71,
    "exercises": 446,
    "aliases": 794,
    "migration": 205,
}

REPO = Path(__file__).resolve().parents[2]
SOURCE = REPO / "catalog/source/v1.1/approved-package"
OUTPUT = REPO / "catalog/generated/v1.1"
LEGACY_EXERCISES = REPO / "src/data/exercises_seed.json"

FILES = {
    "equipment": SOURCE / "01_human_audited_equipment_taxonomy_v1.1.csv",
    "exercises": SOURCE / "02_human_audited_active_exercise_library_v1.1.csv",
    "aliases": SOURCE / "03_human_audited_alias_and_search_terms_v1.1.csv",
    "migration": SOURCE / "04_human_audited_migration_and_history_v1.1.csv",
}

OUTPUT_FILES = {
    "equipment": OUTPUT / "equipmentCatalog.json",
    "exercises": OUTPUT / "exerciseCatalog.json",
    "aliases": OUTPUT / "exerciseAliases.json",
    "migration": OUTPUT / "migrationHistory.json",
    "manifest": OUTPUT / "catalogManifest.json",
    "validation": OUTPUT / "validationReport.json",
    "gpt": OUTPUT / "gptActiveCatalog.json",
}

EXERCISE_ID_RE = re.compile(r"^EX(\d+)$")


class CatalogBuildError(RuntimeError):
    pass


def read_csv(path: Path) -> list[dict[str, str]]:
    if not path.is_file():
        raise CatalogBuildError(f"Missing source file: {path}")

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None:
            raise CatalogBuildError(f"No CSV header found: {path}")
        return [
            {key: (value or "").strip() for key, value in row.items()}
            for row in reader
        ]


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    path.write_text(text, encoding="utf-8")


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


def sha256_hex(value: Any) -> str:
    return hashlib.sha256(canonical_bytes(value)).hexdigest()


def normalize_name(value: str) -> str:
    return " ".join(value.casefold().split())


def normalize_alias(value: str) -> str:
    normalized = value.casefold().strip()
    normalized = re.sub(r"[‐‑‒–—−]", "-", normalized)
    normalized = re.sub(r"[^\w\s/-]", " ", normalized)
    normalized = re.sub(r"[\s_-]+", " ", normalized)
    return normalized.strip()


def parse_bool(value: str, *, field: str) -> bool:
    normalized = value.strip().casefold()
    if normalized in {"yes", "true", "1"}:
        return True
    if normalized in {"no", "false", "0"}:
        return False
    raise CatalogBuildError(f"Invalid boolean for {field}: {value!r}")


def split_semicolon(value: str) -> list[str]:
    return [part.strip() for part in value.split(";") if part.strip()]


def has_value(value: Any) -> bool:
    if value is None:
        return False
    if isinstance(value, str):
        return bool(value.strip())
    if isinstance(value, list):
        return len(value) > 0
    return True


def exercise_id_number(value: str) -> int:
    match = EXERCISE_ID_RE.fullmatch(value)
    if match is None:
        raise CatalogBuildError(f"Invalid exercise ID: {value!r}")
    return int(match.group(1))


def format_exercise_id(number: int) -> str:
    return f"EX{number:04d}"


def deterministic_alias_id(
    normalized_alias: str,
    alias_type: str,
    target_exercise_id: str,
) -> str:
    digest_source = (
        f"{normalized_alias}\n{alias_type}\n{target_exercise_id}"
    ).encode("utf-8")
    digest = hashlib.sha256(digest_source).hexdigest()[:16]
    return f"ALIAS_{digest.upper()}"


def load_existing_manifest() -> dict[str, Any] | None:
    path = OUTPUT_FILES["manifest"]
    if not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise CatalogBuildError(
            f"Existing manifest is invalid JSON: {path}"
        ) from exc


def validate_source_counts(data: dict[str, list[dict[str, str]]]) -> None:
    for key, expected in EXPECTED_COUNTS.items():
        actual = len(data[key])
        if actual != expected:
            raise CatalogBuildError(
                f"{key} count mismatch: expected {expected}, found {actual}"
            )


def build_catalog() -> dict[str, Any]:
    source = {key: read_csv(path) for key, path in FILES.items()}
    validate_source_counts(source)

    if not LEGACY_EXERCISES.is_file():
        raise CatalogBuildError(
            f"Missing legacy enrichment source: {LEGACY_EXERCISES}"
        )

    try:
        legacy_exercises = json.loads(
            LEGACY_EXERCISES.read_text(encoding="utf-8")
        )
    except json.JSONDecodeError as exc:
        raise CatalogBuildError(
            f"Legacy enrichment source is invalid JSON: {LEGACY_EXERCISES}"
        ) from exc

    legacy_by_id = {
        row["exerciseId"]: row
        for row in legacy_exercises
        if row.get("exerciseId")
    }

    equipment_rows = source["equipment"]
    exercise_rows = source["exercises"]
    alias_rows = source["aliases"]
    migration_rows = source["migration"]

    equipment_ids = [row["EquipmentId"] for row in equipment_rows]
    duplicate_equipment_ids = sorted(
        key for key, count in Counter(equipment_ids).items() if count > 1
    )
    if duplicate_equipment_ids:
        raise CatalogBuildError(
            f"Duplicate equipment IDs: {duplicate_equipment_ids}"
        )

    existing_ids = [
        row["ExistingExerciseId"]
        for row in exercise_rows
        if row["ExistingExerciseId"]
    ]
    duplicate_existing_ids = sorted(
        key for key, count in Counter(existing_ids).items() if count > 1
    )
    if duplicate_existing_ids:
        raise CatalogBuildError(
            f"Duplicate existing exercise IDs: {duplicate_existing_ids}"
        )

    existing_numbers = [exercise_id_number(value) for value in existing_ids]

    migration_source_ids = [
        row["SourceExerciseId"]
        for row in migration_rows
    ]
    migration_source_numbers = [
        exercise_id_number(value)
        for value in migration_source_ids
    ]

    # Never reuse any legacy exercise ID, even during a clean cutover.
    # The migration artifact reserves all historical IDs as prior identities.
    reserved_numbers = existing_numbers + migration_source_numbers
    highest_existing = max(reserved_numbers, default=0)

    names = [row["ProposedCanonicalName"] for row in exercise_rows]
    normalized_names = [normalize_name(name) for name in names]
    duplicate_names = sorted(
        key for key, count in Counter(normalized_names).items() if count > 1
    )
    if duplicate_names:
        raise CatalogBuildError(
            f"Duplicate normalized canonical names: {duplicate_names}"
        )

    new_rows = sorted(
        (
            row
            for row in exercise_rows
            if not row["ExistingExerciseId"]
        ),
        key=lambda row: (
            normalize_name(row["ProposedCanonicalName"]),
            row["ProposedCanonicalName"],
        ),
    )

    assigned_new_ids: dict[str, str] = {}
    next_number = highest_existing + 1

    for row in new_rows:
        name = row["ProposedCanonicalName"]
        assigned_new_ids[name] = format_exercise_id(next_number)
        next_number += 1

    name_to_id: dict[str, str] = {}
    id_to_name: dict[str, str] = {}

    exercises: list[dict[str, Any]] = []
    unknown_equipment_refs: set[str] = set()

    equipment_id_set = set(equipment_ids)

    for row in sorted(
        exercise_rows,
        key=lambda item: normalize_name(item["ProposedCanonicalName"]),
    ):
        name = row["ProposedCanonicalName"]
        exercise_id = (
            row["ExistingExerciseId"]
            or assigned_new_ids[name]
        )

        required_equipment_ids = split_semicolon(
            row["RequiredEquipmentIds"]
        )
        for equipment_id in required_equipment_ids:
            if equipment_id not in equipment_id_set:
                unknown_equipment_refs.add(equipment_id)

        normalized_name = normalize_name(name)
        name_to_id[normalized_name] = exercise_id
        id_to_name[exercise_id] = name

        exercise = {
            "exerciseId": exercise_id,
            "exerciseName": name,
            "exerciseCategory": row["ExerciseCategory"],
            "movementPattern": row["MovementPattern"],
            "exercisePurpose": row["ExercisePurpose"],
            "unilateral": parse_bool(
                row["Unilateral"],
                field=f"{name}.Unilateral",
            ),
            "requiredEquipmentIds": required_equipment_ids,
            "active": True,
            "catalogVersion": CATALOG_VERSION,
        }

        # Carry forward trusted optional runtime enrichment only when the
        # approved active identity retains an existing legacy exercise ID.
        # Never copy the retired exerciseTier or free-text equipment fields.
        legacy = legacy_by_id.get(exercise_id)
        if legacy is not None:
            optional_scalar_fields = [
                "defaultRepRange",
                "fatigueCost",
                "progressionType",
                "defaultLoadUnit",
                "defaultLoadType",
                "programmingIntent",
                "notes",
            ]
            for field in optional_scalar_fields:
                value = legacy.get(field)
                if has_value(value):
                    exercise[field] = value.strip() if isinstance(value, str) else value

            technique_cues = legacy.get("techniqueCues")
            if has_value(technique_cues):
                exercise["techniqueCues"] = technique_cues

        exercises.append(exercise)

    if unknown_equipment_refs:
        raise CatalogBuildError(
            "Unknown equipment references: "
            + ", ".join(sorted(unknown_equipment_refs))
        )

    exercise_ids = [row["exerciseId"] for row in exercises]
    duplicate_final_ids = sorted(
        key for key, count in Counter(exercise_ids).items() if count > 1
    )
    if duplicate_final_ids:
        raise CatalogBuildError(
            f"Duplicate final exercise IDs: {duplicate_final_ids}"
        )

    aliases: list[dict[str, Any]] = []
    auto_alias_targets: dict[str, set[str]] = defaultdict(set)

    for row in alias_rows:
        canonical_name = row["TargetCanonicalName"]
        normalized_canonical_name = normalize_name(canonical_name)

        resolved_target_id = (
            row["TargetExerciseId"]
            or name_to_id.get(normalized_canonical_name, "")
        )

        if not resolved_target_id:
            raise CatalogBuildError(
                "Alias target could not be resolved: "
                f"{row['AliasText']!r} -> {canonical_name!r}"
            )

        if resolved_target_id not in id_to_name:
            raise CatalogBuildError(
                "Alias target ID is not active: "
                f"{row['AliasText']!r} -> {resolved_target_id}"
            )

        expected_name = id_to_name[resolved_target_id]
        if normalize_name(expected_name) != normalized_canonical_name:
            raise CatalogBuildError(
                "Alias target ID/name mismatch: "
                f"{row['AliasText']!r} -> "
                f"{resolved_target_id} / {canonical_name!r}; "
                f"active name is {expected_name!r}"
            )

        auto_resolve = parse_bool(
            row["AutoResolve"],
            field=f"Alias {row['AliasText']}.AutoResolve",
        )
        normalized_alias = normalize_alias(row["AliasText"])

        if auto_resolve:
            auto_alias_targets[normalized_alias].add(resolved_target_id)

        aliases.append(
            {
                "aliasId": deterministic_alias_id(
                    normalized_alias,
                    row["AliasType"],
                    resolved_target_id,
                ),
                "aliasText": row["AliasText"],
                "normalizedAlias": normalized_alias,
                "aliasType": row["AliasType"],
                "targetExerciseId": resolved_target_id,
                "targetCanonicalName": expected_name,
                "autoResolve": auto_resolve,
                "source": row["Source"],
                "notes": row["Notes"],
                "reviewFlag": row["ReviewFlag"],
                "active": True,
                "catalogVersion": CATALOG_VERSION,
            }
        )

    auto_alias_conflicts = {
        alias: sorted(targets)
        for alias, targets in auto_alias_targets.items()
        if len(targets) > 1
    }
    if auto_alias_conflicts:
        raise CatalogBuildError(
            "Conflicting auto-resolving aliases: "
            + json.dumps(auto_alias_conflicts, sort_keys=True)
        )

    alias_ids = [row["aliasId"] for row in aliases]
    duplicate_alias_ids = sorted(
        key for key, count in Counter(alias_ids).items() if count > 1
    )
    if duplicate_alias_ids:
        raise CatalogBuildError(
            f"Duplicate alias IDs: {duplicate_alias_ids}"
        )

    migration: list[dict[str, Any]] = []

    for row in migration_rows:
        source_id = row["SourceExerciseId"]
        exercise_id_number(source_id)

        target_name = row["TargetCanonicalName"]
        target_id = row["TargetExerciseId"]

        if target_name and not target_id:
            target_id = name_to_id.get(normalize_name(target_name), "")

        if row["MigrationAction"] != "Deprecate":
            if not target_id:
                raise CatalogBuildError(
                    f"Migration target could not be resolved for {source_id}"
                )
            if target_id not in id_to_name:
                raise CatalogBuildError(
                    f"Migration target is not active: {source_id} -> {target_id}"
                )

        migration.append(
            {
                "sourceExerciseId": source_id,
                "sourceExerciseName": row["SourceExerciseName"],
                "migrationAction": row["MigrationAction"],
                "targetExerciseId": target_id or None,
                "targetCanonicalName": (
                    id_to_name[target_id]
                    if target_id
                    else None
                ),
                "legacyAliasToCreate": row["LegacyAliasToCreate"] or None,
                "historicalTreatment": row["HistoricalTreatment"],
                "reason": row["Reason"],
                "reviewFlag": row["ReviewFlag"],
                "catalogVersion": CATALOG_VERSION,
            }
        )

    duplicate_migration_sources = sorted(
        key
        for key, count in Counter(migration_source_ids).items()
        if count > 1
    )
    if duplicate_migration_sources:
        raise CatalogBuildError(
            f"Duplicate migration source IDs: {duplicate_migration_sources}"
        )

    equipment = [
        {
            "equipmentId": row["EquipmentId"],
            "equipmentName": row["EquipmentName"],
            "equipmentCategory": row["EquipmentCategory"],
            "shortIdentificationDescription": (
                row["ShortIdentificationDescription"]
            ),
            "referenceIllustrationPriority": (
                row["ReferenceIllustrationPriority"]
            ),
            "isActive": True,
            "sortOrder": index + 1,
            "catalogVersion": CATALOG_VERSION,
        }
        for index, row in enumerate(equipment_rows)
    ]

    optional_enrichment_fields = [
        "defaultRepRange",
        "fatigueCost",
        "progressionType",
        "defaultLoadUnit",
        "defaultLoadType",
        "techniqueCues",
        "programmingIntent",
        "notes",
    ]

    enrichment_coverage = {
        field: sum(1 for exercise in exercises if has_value(exercise.get(field)))
        for field in optional_enrichment_fields
    }

    gpt_catalog = [
        {
            "exerciseId": row["exerciseId"],
            "exerciseName": row["exerciseName"],
            "exerciseCategory": row["exerciseCategory"],
            "movementPattern": row["movementPattern"],
            "exercisePurpose": row["exercisePurpose"],
            "unilateral": row["unilateral"],
            "requiredEquipmentIds": row["requiredEquipmentIds"],
        }
        for row in exercises
    ]

    core_artifacts = {
        "equipmentCatalog": equipment,
        "exerciseCatalog": exercises,
        "exerciseAliases": aliases,
        "migrationHistory": migration,
    }
    release_checksum = sha256_hex(core_artifacts)

    id_mapping = {
        row["exerciseName"]: row["exerciseId"]
        for row in exercises
    }

    proposed_manifest = {
        "catalogVersion": CATALOG_VERSION,
        "exerciseCatalogVersion": CATALOG_VERSION,
        "equipmentCatalogVersion": CATALOG_VERSION,
        "aliasCatalogVersion": CATALOG_VERSION,
        "releaseChecksum": release_checksum,
        "counts": {
            "activeExercises": len(exercises),
            "equipmentTypes": len(equipment),
            "aliasRecords": len(aliases),
            "migrationRows": len(migration),
        },
        "idAllocation": {
            "existingExerciseCount": len(existing_ids),
            "newExerciseCount": len(new_rows),
            "highestReservedLegacyExerciseId": (
                format_exercise_id(highest_existing)
                if highest_existing
                else None
            ),
            "firstNewExerciseId": (
                assigned_new_ids[new_rows[0]["ProposedCanonicalName"]]
                if new_rows
                else None
            ),
            "lastNewExerciseId": (
                format_exercise_id(next_number - 1)
                if new_rows
                else None
            ),
            "exerciseNameToId": id_mapping,
        },
        "sourceChecksumsFile": (
            "catalog/source/v1.1/approved-package/SHA256SUMS"
        ),
        "runtimeSchema": {
            "requiredFieldsComplete": True,
            "optionalEnrichmentPolicy": (
                "Trusted legacy enrichment is inherited only for surviving "
                "exercise IDs. Optional enrichment is omitted when unavailable. "
                "The release does not invent defaults for new exercises."
            ),
            "optionalEnrichmentCoverage": enrichment_coverage,
            "removedLegacyFields": [
                "exerciseTier",
                "equipment",
            ],
        },
    }

    existing_manifest = load_existing_manifest()
    if existing_manifest is not None:
        old_mapping = (
            existing_manifest
            .get("idAllocation", {})
            .get("exerciseNameToId", {})
        )
        if old_mapping != id_mapping:
            raise CatalogBuildError(
                "Existing manifest contains a different exercise ID mapping. "
                "Refusing to reallocate IDs."
            )

    validation_report = {
        "status": "PASS",
        "catalogVersion": CATALOG_VERSION,
        "releaseChecksum": release_checksum,
        "counts": proposed_manifest["counts"],
        "idAllocation": {
            key: value
            for key, value in proposed_manifest["idAllocation"].items()
            if key != "exerciseNameToId"
        },
        "categoryCounts": dict(
            sorted(
                Counter(
                    row["exerciseCategory"] for row in exercises
                ).items()
            )
        ),
        "equipmentCategoryCounts": dict(
            sorted(
                Counter(
                    row["equipmentCategory"] for row in equipment
                ).items()
            )
        ),
        "aliasTypeCounts": dict(
            sorted(
                Counter(row["aliasType"] for row in aliases).items()
            )
        ),
        "autoResolveCounts": {
            "true": sum(1 for row in aliases if row["autoResolve"]),
            "false": sum(1 for row in aliases if not row["autoResolve"]),
        },
        "unknownEquipmentReferences": [],
        "duplicateCanonicalNames": [],
        "duplicateExerciseIds": [],
        "duplicateAliasIds": [],
        "autoAliasConflicts": {},
        "duplicateMigrationSourceIds": [],
        "requiredRuntimeSchemaComplete": True,
        "optionalEnrichmentCoverage": enrichment_coverage,
        "removedLegacyFields": [
            "exerciseTier",
            "equipment",
        ],
    }

    return {
        "equipment": equipment,
        "exercises": exercises,
        "aliases": aliases,
        "migration": migration,
        "manifest": proposed_manifest,
        "validation": validation_report,
        "gpt": gpt_catalog,
    }


def main() -> int:
    try:
        result = build_catalog()

        write_json(OUTPUT_FILES["equipment"], result["equipment"])
        write_json(OUTPUT_FILES["exercises"], result["exercises"])
        write_json(OUTPUT_FILES["aliases"], result["aliases"])
        write_json(OUTPUT_FILES["migration"], result["migration"])
        write_json(OUTPUT_FILES["manifest"], result["manifest"])
        write_json(OUTPUT_FILES["validation"], result["validation"])
        write_json(OUTPUT_FILES["gpt"], result["gpt"])

        print("=== CATALOG V1.1 BUILD COMPLETE ===")
        print(f"Output directory: {OUTPUT}")
        print(
            "Active exercises: "
            f"{result['manifest']['counts']['activeExercises']}"
        )
        print(
            "Equipment types: "
            f"{result['manifest']['counts']['equipmentTypes']}"
        )
        print(
            "Alias records: "
            f"{result['manifest']['counts']['aliasRecords']}"
        )
        print(
            "Migration rows: "
            f"{result['manifest']['counts']['migrationRows']}"
        )
        print(
            "Existing active IDs preserved: "
            f"{result['manifest']['idAllocation']['existingExerciseCount']}"
        )
        print(
            "Highest reserved legacy ID: "
            f"{result['manifest']['idAllocation']['highestReservedLegacyExerciseId']}"
        )
        print(
            "New exercise IDs: "
            f"{result['manifest']['idAllocation']['newExerciseCount']}"
        )
        print(
            "First new exercise ID: "
            f"{result['manifest']['idAllocation']['firstNewExerciseId']}"
        )
        print(
            "Last new exercise ID: "
            f"{result['manifest']['idAllocation']['lastNewExerciseId']}"
        )
        print(
            "Release checksum: "
            f"{result['manifest']['releaseChecksum']}"
        )
        print()
        print(
            "Runtime schema is complete. Optional enrichment was inherited "
            "only where trusted legacy values exist."
        )
        return 0

    except CatalogBuildError as exc:
        print(f"CATALOG BUILD FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
