# Production-isolated local Firebase and browser foundation closeout

**Status: Implementation complete; review pending; deployment not required**

## Objective and classification

This milestone establishes a repeatable, production-isolated local Strength AI application environment and browser inspection/correction loop. It is milestone work because it creates a durable safety and engineering baseline across client initialization, Auth, Firestore, Functions, fixtures, browser automation, and operating documentation.

The work began from task branch `work` at recorded GitHub `main` SHA `428ce08fdf441f4741489425914699c8839d1319` (`Close owner-only test-workout operations rollout (#27)`). The earlier launch-preparation SHA `d5cdc377c8681d0cdbf4bf65412c3a4f9f318a6f` is its immediate ancestor. Final published head and pull-request identity belong in confirmed pull-request evidence because the commit cannot record its own SHA.

## Implemented scope

- Added exact demo-project and loopback-only Firebase safety validation before local client initialization.
- Connected the browser to Auth and Firestore emulators only after the complete configuration passes.
- Added an emulator-only synthetic sign-in path without changing production Google sign-in.
- Added independently guarded Admin reset/fixture tooling and deterministic synthetic user/workout state.
- Added one command that builds and launches Auth, Firestore, Functions, Vite, Playwright Chromium, reset/seed, evidence capture, and teardown.
- Added direct unsafe-configuration tests and browser monitoring for console errors, page errors, failed requests, and non-local requests.
- Added focused rendered interaction covering authentication, Today state, workout start, History navigation, return navigation, and persisted state.
- Added current operating documentation and ignored transient browser/session artifacts.
- Corrected the clean Node 22 TypeScript environment typing surfaced by PR validation and reduced the lockfile delta to the Playwright dependency only; Firebase CLI remains reproducibly pinned in the command without entering the application graph.
- Replaced ambiguous string host checks with strict authority parsing and normalized endpoint use across the frontend, fixture reset/Admin environment, standalone emulator scripts, and emulated Functions; expanded pre-network negative coverage for all reviewed parser-bypass classes.

Out of scope remained GitHub Actions browser execution, staging or preview environments, production smoke tests, Firefox/WebKit, broad regression, accessibility/performance auditing, production access, deployment, merge, cloud infrastructure, catalog changes, and locked Strength AI GPT changes.

## Documentation and governance disposition

- `README.md`, `docs/START_HERE.md`, `docs/CURRENT_PROJECT_STATE.md`, `CHANGELOG.md`, and the new current local-browser authority were updated.
- App security/authorization and system architecture were reviewed. Their production contracts remain correct; the focused local-testing authority avoids duplicating detailed commands there.
- Catalog and locked Strength AI GPT documents were reviewed for impact and require no change because fixtures are synthetic and coaching/catalog authority is unchanged.
- `docs/BACKLOG.md` requires no change; no enduring product/architecture decision was deferred.
- No GitHub Issue was created or proposed; installation-host and first-run orchestration failures were resolved in scope.
- No existing authority was superseded, so the supersession register requires no update.
- Repository structure gains conventional `tests/browser`, `scripts/local`, and one milestone directory; no documentation-authority or top-level subsystem reorganization occurred.

## Deployment and acceptance

Deployment is not required and was not authorized or performed. No production Firebase service or live data was accessed or changed. No genuine account, credential, OAuth session, cookie, token, or browser state was used or committed. Merge and repository acceptance remain owner-controlled and pending review.

See `ACCEPTANCE_EVIDENCE.md` for executed proof and `ARTIFACT_MANIFEST.md` for source and transient evidence disposition.
