# Strength AI / Adaptive Training System

Strength AI is a private, single-user adaptive training PWA for readiness check-ins, location-aware exercise selection, planned strength workouts, set logging, history, and GPT-assisted coaching.

The implementation uses React, TypeScript, Vite, and PWA support; Firebase Authentication and Firestore; Cloud Functions for the coaching API, GPT Actions, and schema-4 structured-workout runtime; and a versioned canonical exercise/equipment catalog.

Start with [docs/START_HERE.md](docs/START_HERE.md). Current documents describe intended behavior; deployed validators and Firestore rules govern what production accepts.

## Local development

```bash
npm ci
npm run dev
npm test
npm run lint
npm run build
```

`npm test` runs the automatically discovered, deterministic fast-test class; it does not start emulators or a browser. Functions are built separately with `npm ci` and `npm run build` from `functions/`. Copy placeholder-only `.env.example` values into an ignored local file as needed. Never commit secrets or deploy without explicit authorization.

## Production-isolated local browser testing

The repository includes a fail-closed Firebase Emulator Suite and Playwright Chromium workflow with a disposable synthetic user and deterministic workout:

```bash
npm ci
npm run test:browser:install
npx playwright install-deps chromium # only when the host image lacks browser libraries
npm run test:local:isolation
npm run test:browser
```

`test:browser` builds Functions, starts the Auth, Firestore, and Functions emulators against the dedicated `demo-strength-ai-local` project, resets and seeds synthetic data, starts Vite, runs Chromium, and tears the stack down. It must never be pointed at production. See [local browser testing](docs/app/current/LOCAL_BROWSER_TESTING.md) for safeguards, evidence, reset behavior, and troubleshooting.

Pull requests that change an integrated browser-runtime dependency automatically run the same foundation on Node 22 and publish a private, three-day GitHub Actions evidence artifact. Documentation-only and other ineligible changes do not run it. The artifact is a temporary review handoff, not repository content or production evidence; the technical authority documents its exact trigger and handling boundary.

## Production deployment

Production deploys run only through the guarded GitHub Actions workflows documented in [deployment operations](docs/app/current/DEPLOYMENT_AND_OPERATIONS.md). They use an approved current-main SHA and short-lived Workload Identity Federation credentials; pushes, pull requests, merges, and schedules never deploy automatically. Hosting builds expose a non-cacheable exact-SHA/run marker and must pass post-deployment identity and app-shell smoke verification. The governed rollback path is a checked revert PR followed by a focused exact-current-main deployment. The applicable class-based owner authorization may combine bounded merge, deployment, inspection, correction, and rollback authority, but it can activate only verified technical capabilities. Dispatch remains deliberate `workflow_dispatch`; authenticated Chrome controlled from Codex Desktop is the verified Codex pathway for authorized dispatch and production inspection, subject to the documented session, SHA, evidence, and hard-stop safeguards.
