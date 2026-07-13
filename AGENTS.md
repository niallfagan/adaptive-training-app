# Repository instructions for agents

- Never work directly on `main`; use a dedicated branch and draft pull request.
- Never deploy without explicit authorization.
- During documentation-only tasks, do not change application code, Firebase configuration, Firestore rules, catalog data, generated outputs, or production state.
- Keep `current`, `history`, and `archive` distinct. Archived material must name its replacement.
- Inspect implementation, validators, rules, tests, and configuration before asserting accuracy.
- Do not expose secrets or personal identifiers. Report discrepancies instead of guessing.
- Give Niall plain-language, safe, concise, copy-paste-ready operational instructions. Group safe command sequences.
- Report files changed, checks run, unresolved conflicts, and limitations.
