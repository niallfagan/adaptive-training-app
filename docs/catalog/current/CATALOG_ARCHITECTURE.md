# Catalog architecture

**Status: Current — Normative**

The catalog separates reviewed source records from generated projections and runtime Firestore data. It models canonical exercises, equipment, aliases, alternatives, release state/manifests, and migrations. Source CSV/workbook decisions are transformed by scripts into reproducible JSON/reconciliation artifacts; migrations validate and project releases without rewriting historical workout snapshots.

The app reads catalog identities and equipment labels, backend validators enforce exact pairs and location compatibility, and GPT Actions retrieve bounded current projections. Manifests/checksums connect source, generated output, migration, and milestone evidence.
