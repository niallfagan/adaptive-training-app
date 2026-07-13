# Catalog v1.2 artifact manifest

**Status: Historical evidence**

| Package artifact | SHA-256 | Disposition |
|---|---|---|
| `Strength_AI_Catalog_v1.2_and_GPT_Update_Formal_Milestone_Closeout_Record_v1.0.docx` | `30bd88…` | Durable facts migrated to this milestone’s closeout/evidence; binary omitted |
| `strength_ai_catalog_v1_2_polish_migration_package.xlsx` | `ab9e92…` | Intentionally omitted historical workbook; rationale below |
| `Strength_AI_Current_Production_Baseline_Snapshot_v1.0.docx` | `0de696…` | Historical duplicate/snapshot; durable state captured here, binary omitted |
| `Strength_AI_GPT_Canonical_Catalog_and_Substitution_Supplement_v1.0.docx` | `c305f6…` | Superseded source; durable catalog rules represented by current catalog/GPT docs |
| `Strength_AI_Catalog_v1.2_GPT_Knowledge_Addendum_v1.0.docx` | `5cc16f…` | Superseded source; durable rules represented by current GPT/catalog docs |
| `Catalog_v1.2_GPT_Read_Only_Acceptance_Prompt.txt` | `6abd0a…` | Historical test prompt intentionally omitted; result retained in acceptance evidence |
| `Adaptive_Training_App_Master_Specification_v3.5.docx` | `2f6176…` | Superseded app source; reusable content migrated to `docs/app/current` |
| `Adaptive_Training_Direct_GPT_Integration_Acceptance_Record_v1.3.docx` | `21d4f9…` | Historical duplicate; result retained in acceptance evidence |
| `Adaptive_Training_GPT_Operating_Specification_v1.6.docx` | `c6e994…` | Superseded by Final Locked GPT-001 |
| `Adaptive_Training_Workout_Import_and_Write_Specification_v1.3.docx` | `b0d2f8…` | Superseded by Final Locked GPT-002 and current backend documentation |
| `Strength_AI_GPT_Instructions_v1.6.txt` | `ac44b8…` | Superseded by Final Locked GPT-005; omitted duplicate |
| `Strength_AI_GPT_Action_OpenAPI_v2.7.yaml` | `3c24ca…` | Superseded by current Action OpenAPI 2.9.2 |
| `README_Strength_AI_Catalog_v1.2_Milestone_Closeout.txt` | `581db9…` | Package orientation; durable content captured here, omitted duplicate |
| `PACKAGE_CONTENTS.txt` | `8be9a0…` | Package inventory; represented by this manifest |
| `SHA256SUMS.txt` | package-provided | Historical checksum list retained as evidence only; discrepancy below |
| `START_HERE_New_Chat_Full_Handoff_Prompt.txt` | `fa7697…` | Intentionally omitted transient handoff prompt |

Hashes are abbreviated in this human-readable record; the source package remains the comparison authority. Its `SHA256SUMS.txt` names OpenAPI v2.6 and instructions v1.5, but the supplied ZIP actually contains OpenAPI v2.7 (`3c24ca57…`) and instructions v1.6 (`ac44b8…`). The naming/checksum mismatch is preserved as a package-integrity limitation rather than silently corrected.

## Workbook disposition

The workbook contains historical decisions that conflict with the accepted final baseline, especially storing bodyweight, floor, and wall in every location. Formal closeout evidence supersedes those decisions: the accepted model treats bodyweight and ordinary floor/wall access as implicit/non-equipment. Remaining durable workbook decisions are represented in committed generated artifacts, reconciliation data, application projections, migration scripts, and closeout evidence. Committing the workbook would therefore introduce a competing historical authority without completing the missing governed source-input layer, so it was intentionally not committed.
