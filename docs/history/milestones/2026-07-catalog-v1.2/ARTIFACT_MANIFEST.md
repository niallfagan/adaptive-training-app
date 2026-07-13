# Catalog v1.2 artifact manifest

**Status: Historical evidence**

| Package artifact | SHA-256 | Disposition |
|---|---|---|
| `Strength_AI_Catalog_v1.2_and_GPT_Update_Formal_Milestone_Closeout_Record_v1.0.docx` | `30bd885f8cd765666cabeeded7cac73f1af728a7073d5930e77c34b8a60c7baa` | Durable facts migrated to this milestone’s closeout/evidence; binary omitted |
| `strength_ai_catalog_v1_2_polish_migration_package.xlsx` | `ab9e922e4bbcf76920f81754afed5583b7e2474403b9a711fa36af3d77b464d2` | Intentionally omitted historical workbook; rationale below |
| `Strength_AI_Current_Production_Baseline_Snapshot_v1.0.docx` | `0de6965739a3aae7043b1536bd92599754fdef468ed7ad855886706fa9ef9d9e` | Historical duplicate/snapshot; durable state captured here, binary omitted |
| `Strength_AI_GPT_Canonical_Catalog_and_Substitution_Supplement_v1.0.docx` | `c305f62c4a8064d9a94f88d5d957d1a8be49d20b0e939ca968e764a5767a9ecf` | Superseded source; durable catalog rules represented by current catalog/GPT docs |
| `Strength_AI_Catalog_v1.2_GPT_Knowledge_Addendum_v1.0.docx` | `5cc16fad893ff4e8ea53cc9da05afc8fc89b9e8e628eb7d8258e7f560e23cfb1` | Superseded source; durable rules represented by current GPT/catalog docs |
| `Catalog_v1.2_GPT_Read_Only_Acceptance_Prompt.txt` | `6abd0a58a9e9885f5af90dffb8414f97091dfab07df0bdfd563432f32771ebab` | Historical test prompt intentionally omitted; result retained in acceptance evidence |
| `Adaptive_Training_App_Master_Specification_v3.5.docx` | `2f6176a04e97e968e8d13762e747b1e7b3635429e193a197c1b6cee33c23bafd` | Superseded app source; reusable content migrated to `docs/app/current` |
| `Adaptive_Training_Direct_GPT_Integration_Acceptance_Record_v1.3.docx` | `21d4f9777948ba1fdac316e48fc0f0843f386911a4973ccfd8075bbbfa550e93` | Historical duplicate; result retained in acceptance evidence |
| `Adaptive_Training_GPT_Operating_Specification_v1.6.docx` | `c6e99402e295d74b825f1093156dbb2f73fb9e2e22f5c7db3d461882261b6553` | Superseded by Final Locked GPT-001 |
| `Adaptive_Training_Workout_Import_and_Write_Specification_v1.3.docx` | `b0d2f811f8a99f3f69d45ab9cfd21bce101e82910a9e0d2375488446a0e5edd5` | Superseded by Final Locked GPT-002 and current backend documentation |
| `Strength_AI_GPT_Instructions_v1.6.txt` | `ac44b8b52189ce11dd0b2b38685b7a26e7b9f611f90b1e99d9950bb11e3b2e56` | Superseded by Final Locked GPT-005; omitted duplicate |
| `Strength_AI_GPT_Action_OpenAPI_v2.7.yaml` | `3c24ca57e502e5540f9416a36018ca846e17a20c60286f98e67ae70e27ea01f0` | Superseded by current Action OpenAPI 2.9.2 |
| `README_Strength_AI_Catalog_v1.2_Milestone_Closeout.txt` | `581db9dbaaf89ab3ec843cf75fdad9bcb810171cf3c36477e2d0d7fdcffa68fd` | Package orientation; durable content captured here, omitted duplicate |
| `PACKAGE_CONTENTS.txt` | `8be9a019862b0c96ba767a57055bd7708554c40eca5059b6938d5b06423465f5` | Package inventory; represented by this manifest |
| `SHA256SUMS.txt` | `cf131234ea7080be3a188af7c80dc7a77e6375426201dbcd5a74f249064cb11b` | Historical checksum list retained as evidence only; discrepancy below |
| `START_HERE_New_Chat_Full_Handoff_Prompt.txt` | `fa76971f46b891511e57961cd7f2c6a324fb6a890026cc50d926d15946b356ae` | Intentionally omitted transient handoff prompt |

Each value above is the complete SHA-256 computed from the correspondingly named artifact in the supplied package. Its internal `SHA256SUMS.txt` names OpenAPI v2.6 and instructions v1.5, but the supplied ZIP actually contains OpenAPI v2.7 (`3c24ca57e502e5540f9416a36018ca846e17a20c60286f98e67ae70e27ea01f0`) and instructions v1.6 (`ac44b8b52189ce11dd0b2b38685b7a26e7b9f611f90b1e99d9950bb11e3b2e56`). The naming/checksum mismatch is preserved as a package-integrity limitation rather than silently corrected.

## Workbook disposition

The workbook contains historical decisions that conflict with the accepted final baseline, especially storing bodyweight, floor, and wall in every location. Formal closeout evidence supersedes those decisions: the accepted model treats bodyweight and ordinary floor/wall access as implicit/non-equipment. Remaining durable workbook decisions are represented in committed generated artifacts, reconciliation data, application projections, migration scripts, and closeout evidence. Committing the workbook would therefore introduce a competing historical authority without completing the missing governed source-input layer, so it was intentionally not committed.
