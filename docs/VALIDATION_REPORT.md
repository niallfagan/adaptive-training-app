# Documentation architecture validation

**Status: Current — Reference**  
**Verified: 2026-07-13**

Validation was performed against baseline `03cffe3af397ea5103ebe35b8422540d1b969b28`, corrective starting head `f95d39bf8513563517f5d5330cc667d881741e88`, the complete updated PR diff, current implementation files, and both supplied milestone packages. Final remote blob hashes were compared with all 24 validated local corrective files after publication.

- The durable operational, API, and security content of the four deleted root documents was migrated into current app/catalog guidance and catalog milestone evidence before deletion remained in effect.
- App, catalog, and GPT authority is separated; executable, current, deployment, historical, archive, and backlog roles are distinguished.
- Firestore documentation now reflects user-scoped exercises/alternatives. Firestore rules validate shapes/fields, not canonical ID/name pairs across documents.
- The responsibility split is corrected: GPT checks location/equipment feasibility before writing; backend validates payload/canonical identity and snapshots context; backend does not enforce full required-equipment compatibility.
- Catalog claims match the committed generated JSON, reconciliation CSV, application projections, manifests, and scripts. The absent complete source-input layer is backlog work.
- Catalog milestone records include accepted counts, SHA, deployment evidence, backup, affected IDs/mappings, checksums/dispositions, supersession, and workbook rationale.
- GPT milestone records map each artifact to a current/historical/omitted/superseded/backlog disposition. GPT-001 through GPT-006 remain substantively preserved subject only to approved administrative changes and the GPT-003 limitation note.
- GPT-005 parity passes: 7,727 normalized characters, 7,791 UTF-8 bytes, SHA-256 `8f31411f8820fb11f0977de57f1dc1d84c7c769c8c7a0803a8cfbba8f97b6fa8`; deployed Builder bytes remain unavailable.
- Action OpenAPI’s supported artifact designation is 2.9.2. Only stale internal `info.version` metadata was changed from 2.9.0 to 2.9.2; all five routes match the backend. Deployed schema parity remains unavailable.
- The `blockLabel` behavior is verified inclusive of 32 characters; only the “under 32 characters” error is inaccurate. No code change belongs in this PR; create a later Issue.
- `docs/CURRENT_PROJECT_STATE.md` was added and linked from `docs/START_HERE.md`.
- The v1.2 workbook was omitted because its store-everywhere bodyweight/floor/wall decisions conflict with the accepted implicit/non-equipment baseline; remaining durable decisions are represented elsewhere.
- Required documents are non-empty and substantive; relative Markdown links resolve; no revoked credential, secret value, or unnecessary personal identifier was introduced.
- Changes are limited to documentation plus the single OpenAPI metadata line. No application code, Firestore/Firebase configuration, catalog data, generated output, deployment, or production state changed.

Package limitations preserved: the catalog ZIP’s checksum list names older GPT/OpenAPI filenames than the files actually supplied. Live Firebase state and deployed GPT Builder fields were not independently read back; package closeout records are historical evidence, not current telemetry.
