# Local Firebase and browser testing

**Status: Current — Normative**

## Purpose and boundary

This workflow lets Codex or a developer launch and inspect the current branch as an authenticated application without deployment. It uses only the Firebase Auth, Firestore, and Functions emulators, Vite, a fixed synthetic user, deterministic synthetic workout data, and Playwright Chromium.

The workflow is not staging or production testing. It must not use a genuine account, OAuth session, credential, cookie, token, browser storage state, Firebase record, or service-account key. The only permitted Firebase project ID is `demo-strength-ai-local`; Firebase treats the `demo-` namespace as non-production and fails attempts to use non-emulated services.

## Prerequisites and first-time setup

From the repository root:

```bash
npm ci
npm run test:browser:install
npx playwright install-deps chromium # only when browser libraries are missing
```

The browser-install script uses Playwright's Microsoft download service because some controlled environments block its legacy CDN hostname. Browser binaries are host-local cache content and are not committed. The emulator command resolves the explicitly pinned Firebase CLI 14.22.0 through `npx`; it is not added to the application dependency graph.

Java is required by the Firestore emulator. Functions declare Node.js 22; use a Node 22 host where available. Firebase CLI reports the actual local Functions runtime when it starts, so a mismatch is visible rather than hidden.

## Proven commands

```bash
# Direct expected-failure coverage for unsafe configuration
npm run test:local:isolation

# Complete reset, launch, browser run, evidence capture, and teardown
npm run test:browser
```

`npm run test:browser` performs the complete sequence:

1. synchronizes shared Functions sources and builds Functions;
2. starts Auth on `127.0.0.1:9099`, Firestore on `127.0.0.1:8080`, and Functions on `127.0.0.1:5001` under `demo-strength-ai-local`;
3. deletes only emulator Auth and Firestore state;
4. recreates fixed synthetic user `local-strength-ai-user` and a current-date synthetic workout;
5. starts Vite on `127.0.0.1:3000` with the complete guarded emulator configuration;
6. launches Chromium, signs in through the emulator-only affordance, inspects the seeded Today view, starts the workout, navigates to History and back, and verifies persisted rendered state;
7. fails on unexpected console errors, uncaught page failures, failed requests, or non-loopback browser requests; and
8. stops Vite and every emulator even after a test failure.

Every run resets first. Run the same command again for a predictable clean rerun; no emulator export is required or retained.

## Production-isolation safeguards

Isolation is independently enforced at several boundaries:

- `src/localFirebaseSafety.ts` requires explicit local mode, the exact demo project, a loopback app origin, and strictly parsed host-only authorities for Auth, Firestore, and Functions. It rejects schemes, userinfo, paths, queries, fragments, malformed syntax, remote hosts, and extra or incorrect ports.
- `src/firebase.ts` validates the entire contract before Firebase initialization and only then connects Auth and Firestore emulators. Missing or partial routing throws instead of falling back to production.
- `scripts/local/assert-emulator-environment.ts` separately protects Admin fixture tooling. It rejects the production project, non-loopback routes, absent services, disabled local mode, `GOOGLE_APPLICATION_CREDENTIALS`, and `FIREBASE_TOKEN`.
- Fixture reset URLs and Firebase Admin emulator environment values are constructed only from normalized parsed authorities, never the ambiguous raw environment strings.
- Emulated Functions independently validate and normalize required Auth/Firestore authorities before Admin SDK initialization and validate the Functions authority when that value is exposed inside the Functions process; standalone workout emulator scripts strictly parse and normalize Firestore routing before their Admin clients initialize.
- Firebase CLI is invoked with the explicit demo project and all required emulators.
- Playwright aborts any browser request outside `127.0.0.1`/`localhost` and records it as a test failure.
- `npm run test:local:isolation` directly verifies expected failures—before fetch or Firebase initialization—for production, remote, incomplete, credentialed, disabled, userinfo-injected, scheme-prefixed, path/query/fragment-suffixed, extra/incorrect-port, malformed, and non-loopback configurations.

Do not bypass a failed guard, replace the demo project ID, supply cloud credentials, remove an emulator from the command, or redirect the browser base URL. A safety failure is a stop condition, never a reason to use production.

## Evidence and troubleshooting

Playwright writes its transient HTML report to `playwright-report/`, failure screenshots/traces/video to `test-results/`, and the successful synthetic workout screenshot to `artifacts/browser/phase-1-local-workout.png`. These paths are ignored because traces and browser artifacts can contain session material; inspect them locally, do not commit them.

Useful failure output appears directly in the combined command: emulator readiness and logs, Functions initialization, fixture reset/seed status, Vite startup, browser assertions, console/page/request failures, and teardown. Firebase debug logs are also ignored.

If direct TypeScript validation reports missing generated Functions shared modules, run `npm --prefix functions run sync:shared` before retrying. The standard browser and lint commands already synchronize them.
