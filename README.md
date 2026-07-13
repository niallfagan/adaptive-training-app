# Strength AI / Adaptive Training System

Strength AI is a private, single-user adaptive training PWA for readiness check-ins, location-aware exercise selection, planned strength workouts, set logging, history, and GPT-assisted coaching.

The implementation uses React, TypeScript, Vite, and PWA support; Firebase Authentication and Firestore; Cloud Functions for the coaching API and GPT Actions; and a versioned canonical exercise/equipment catalog.

Start with [docs/START_HERE.md](docs/START_HERE.md). Current documents describe intended behavior; deployed validators and Firestore rules govern what production accepts.

## Local development

```bash
npm ci
npm run dev
npm run lint
npm run build
```

Functions are built separately with `npm ci` and `npm run build` from `functions/`. Copy placeholder-only `.env.example` values into an ignored local file as needed. Never commit secrets or deploy without explicit authorization.
