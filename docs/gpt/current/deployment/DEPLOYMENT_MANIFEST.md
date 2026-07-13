# GPT deployment manifest

**Status: Current — Deployment artifact**

- GPT name: Strength AI
- Knowledge files: GPT-001, GPT-002, GPT-003, GPT-004, GPT-006
- Builder instruction source: `GPT-005_BUILDER_INSTRUCTIONS.md`
- Exact instruction artifact: `GPT-005_BUILDER_INSTRUCTIONS_EXACT.txt`
- Action schema: `../actions/ACTION_OPENAPI_CURRENT.yaml`
- Supported Action artifact/release designation: 2.9.2
- Package: `Strength_AI_GPT_Final_Locked_v1.0`
- Document versions: GPT-001 1.0; GPT-002 2.0.1; GPT-003 1.1; GPT-004 1.1; GPT-005 1.2; GPT-006 1.1
- Repository verification: 2026-07-13

GPT-005 intended Builder text matches. Excluding the Markdown heading/separator wrapper and normalizing only the final-newline convention, both representations contain 7,727 characters, 7,791 UTF-8 bytes, and SHA-256 `8f31411f8820fb11f0977de57f1dc1d84c7c769c8c7a0803a8cfbba8f97b6fa8`. Including the exact artifact’s final newline gives 7,728 characters, matching the Markdown document’s stated count. The package closeout identifies this as the installed v1.2 baseline; byte-level readback of the currently deployed Builder field was not available.

The package filename, package manifest, and closeout identify Action OpenAPI 2.9.2, and all five methods/paths match current backend routes. The imported YAML’s internal `info.version` value of 2.9.0 was stale metadata and is corrected to 2.9.2 without other schema changes. Deployed Action-schema parity still requires read-only Builder configuration access.
