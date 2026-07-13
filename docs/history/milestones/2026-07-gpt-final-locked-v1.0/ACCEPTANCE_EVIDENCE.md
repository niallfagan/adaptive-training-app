# GPT Final Locked v1.0 acceptance evidence

**Status: Historical evidence**

The July 10, 2026 package records preview, create, and revision acceptance as passed. Preview exercised live context/catalog retrieval, bounded canonical resolution, live-equipment precedence, readiness-aware coaching, concise summaries, block/cardinality rules, and pre-write validation without a write.

Create returned `created` for `imported_workout_1783716393477_2rahv3`: Planned status, six canonical exercises, 20 planned sets, accepted workout text/load tuples/Per Hand semantics/block cardinality/rest ownership, one write Action, and no retry. Revision returned `revised` for the same workout, advanced `planVersion` 1→2, kept it Planned, used full replacement, changed only the approved name/summary, preserved six exercises/20 sets, and made one write Action without retry.

## Artifact parity

GPT-001 through GPT-006 were compared with the supplied package and remain substantively preserved; repository changes are limited to approved administrative metadata and the GPT-003 limitation note.

GPT-005 has no substantive mismatch. After excluding the Markdown wrapper and normalizing only final-newline conventions, the Markdown instruction block and exact-text artifact are each 7,727 characters and 7,791 UTF-8 bytes, with normalized SHA-256 `8f31411f8820fb11f0977de57f1dc1d84c7c769c8c7a0803a8cfbba8f97b6fa8`. Including the exact file’s final newline gives 7,728 characters, matching the Markdown document’s stated count. The closeout identifies v1.2 as installed, but deployed Builder bytes were not independently read back.

The package filename, manifest, and closeout identify Action OpenAPI 2.9.2. All five methods/paths match the backend. The repository corrected only stale internal `info.version: 2.9.0` metadata to 2.9.2; deployed schema parity remains unverified without Builder read access.

The shared backend validator’s behavior is correctly inclusive of 32-character `blockLabel` values, while its “under 32 characters” error text is inaccurate. This is a documented post-merge issue; no code was changed here.
