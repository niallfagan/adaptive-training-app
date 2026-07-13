# GPT deployment manifest

**Status: Current — Deployment artifact**

- GPT name: Strength AI
- Knowledge files: GPT-001, GPT-002, GPT-003, GPT-004, GPT-006
- Builder instruction source: `GPT-005_BUILDER_INSTRUCTIONS.md`
- Exact instruction artifact: `GPT-005_BUILDER_INSTRUCTIONS_EXACT.txt`
- Action schema: `../actions/ACTION_OPENAPI_CURRENT.yaml`
- Package: `Strength_AI_GPT_Final_Locked_v1.0`
- Document versions: GPT-001 1.0; GPT-002 2.0.1; GPT-003 1.1; GPT-004 1.1; GPT-005 1.2; GPT-006 1.1
- Last repository verification: 2026-07-12

The package filename says OpenAPI 2.9.2 while `info.version` says 2.9.0. Routes align conceptually with the current backend, but no read-only deployed Builder inspection was available; the discrepancy remains unresolved and neither identifier was guessed. Source artifacts describe the locked package; deployed configuration remains runtime authority.

GPT-005 parity check failed after final-newline normalization: the Markdown exact-text section measured 7,734 characters and the exact `.txt` artifact measured 7,727 characters. Both package artifacts are preserved without silently selecting or rewriting either one; deployment must verify the installed Builder text against the intended source.
