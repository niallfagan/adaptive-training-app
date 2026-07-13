# System architecture

**Status: Current — Normative**

React 19 and TypeScript run through Vite with PWA support. Firebase Authentication identifies the browser user; Firestore stores user-scoped readiness, locations, workouts, nested exercises/sets, settings, imports, and program/catalog projections. Cloud Functions v2 host an Express coaching API. Bearer-authenticated GPT Actions read coaching context and catalog projections and create/revise Planned workouts.

Read flow: UI or authenticated Action → Firebase/Function → user-scoped Firestore → typed response. Write flow: UI through Firestore rules, or Action → auth → request validation → canonical/catalog validation → transactional create/revise → receipt/version response. Catalog source and generated artifacts feed migrations/runtime projections; GPT uses bounded live reads before writes.

Hosting, Functions, Firestore rules/indexes, Secret Manager, GPT Builder, and GPT Action configuration are separate deployment boundaries. Documentation changes deploy none of them.
