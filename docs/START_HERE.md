# Start here

**Status: Current — Normative**

Strength AI is a private, single-user adaptive training system. The React/Vite PWA writes user-scoped Firestore data; Cloud Functions expose authenticated coaching reads and planned-workout create/revise Actions; the canonical catalog constrains exercise and equipment identity; the locked GPT document set controls coaching and payload construction.

Read in this order: [current project state](CURRENT_PROJECT_STATE.md), [authority](DOCUMENTATION_AUTHORITY.md), [owner workflow](OWNER_WORKFLOW.md), [product](app/current/PRODUCT_SPECIFICATION.md), [system architecture](app/current/SYSTEM_ARCHITECTURE.md), [structured workout protocols](app/current/STRUCTURED_WORKOUT_PROTOCOLS.md) when working on schema 4.0 execution, [catalog](catalog/current/CATALOG_ARCHITECTURE.md), then [GPT routing](gpt/current/deployment/GPT-006_KNOWLEDGE_MAP.md). Deferred work is in [BACKLOG.md](BACKLOG.md); it is context, not implementation authorization.

For production-isolated local application inspection, use [local browser testing](app/current/LOCAL_BROWSER_TESTING.md). It is the command and safety authority for the Firebase Emulator Suite and Playwright foundation.

Historical milestone standards and records begin at [docs/history/README.md](history/README.md). The canonical non-controlling workflow-improvement process is discoverable there but is not part of ordinary repository task reading.

Current documents define intended behavior. Implementation, validators, deployed rules, and runtime configuration must be checked before changes. Historical ZIP packages are captured through milestone records and manifests; they are not required to orient or operate the repository.

The latest documentation-only checks and known verification limits are in [VALIDATION_REPORT.md](VALIDATION_REPORT.md).
