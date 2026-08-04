# Local Firebase and browser testing

**Status: Current — Normative**

## Purpose and boundary

This workflow lets Codex or a developer launch and inspect the current branch as an authenticated application without deployment. It uses only the Firebase Auth, Firestore, and Functions emulators, Vite, a fixed synthetic user, deterministic synthetic workout data, and Playwright Chromium.

The workflow is not staging or production testing. It must not use a genuine account, OAuth session, credential, cookie, token, browser storage state, Firebase record, or service-account key. The only permitted Firebase project ID is `demo-strength-ai-local`; Firebase treats the `demo-` namespace as non-production and fails attempts to use non-emulated services. The synthetic workout date, browser context, and status-transition helper all use `America/Chicago` so acceptance remains deterministic across developer machines and CI runners.

This authority does not govern authenticated production inspection. A class-based production authorization may permit live inspection only through a separately documented and verified Codex Desktop browser pathway that identifies the actor, account/session boundary, Developer-mode or inspection procedure, permitted interactions, marked-test pathway, monitoring, cleanup, and hard stops. No such Codex production-browser procedure is currently established by the repository. Never adapt this emulator workflow, its synthetic identity, or its production-isolation exceptions into a production route.

## Prerequisites and first-time setup

From the repository root:

```bash
npm ci
npm run test:browser:install
npx playwright install-deps chromium # only when browser libraries are missing
```

The browser-install script uses Playwright's Microsoft download service because some controlled environments block its legacy CDN hostname. Browser binaries are host-local cache content and are not committed. The emulator command resolves the explicitly pinned Firebase CLI 14.22.0 through `npx`; it is not added to the application dependency graph.

On Windows PowerShell, use the equivalent existing Git for Windows Bash shell for the repository's POSIX npm wrappers:

```powershell
$env:PLAYWRIGHT_DOWNLOAD_HOST='https://playwright.download.prss.microsoft.com/dbazure/download/playwright'
npx playwright install chromium
$env:npm_config_script_shell='C:\Program Files\Git\bin\bash.exe'
& 'C:\Program Files\Git\bin\bash.exe' scripts/local/run-browser-evidence.sh
```

The Playwright Vite command itself selects Windows or POSIX environment syntax without changing the guarded demo project, loopback hosts, or required ports.

Java is required by the Firestore emulator. Functions declare Node.js 22. Node 22 is required for acceptance-grade browser or emulator testing when the task changes Functions behavior, Functions runtime parity is materially relevant, the task changes Functions-local safeguards or initialization, or the acceptance claim depends on Node 22 Functions behavior. Firebase CLI reports the actual local Functions runtime when it starts; do not hide a mismatch.

A disclosed Node 20 fallback is acceptable only for frontend-only browser validation when the task does not change Functions behavior, the Functions emulator initializes successfully, the complete browser workflow passes, relevant repository tests and builds pass, the clean pull-request workflow passes in its Node 22 environment, and the completion report states the mismatch and limits the claim accordingly. Node 20 is not generally equivalent to Node 22 and cannot support an acceptance claim that depends on Node 22 Functions behavior.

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
6. launches Chromium, signs in through the emulator-only affordance, inspects the seeded Workout view, exercises the three-item navigation and More drawer across phone, portrait-tablet, wide-desktop, and larger-text layouts, opens the direct Locations context, verifies initial routing for every workout status, and verifies persisted In Progress state;
7. fails on unexpected console errors, uncaught page failures, failed requests, or non-loopback browser requests; and
8. stops Vite and every emulator even after a test failure.

Every run resets first; no emulator export is required or retained. Fixtures are synthetic emulator data only and must never be redirected to production. The seeder resolves every fixture exercise's current canonical `exerciseId` and matching name snapshot through a generated-catalog identity guard before emulator reset or writes; unknown or contradictory identities fail. This guard establishes catalog identity only, not general workout-schema validity or fixture representativeness. Assign `isTestWorkout: true` only inside trusted fixture construction when a test marker is useful; never infer it from a submitted workout payload.

Fixture selection is part of feature test design. Reuse the fixed synthetic workout when it represents the materially affected structures, states, and content; otherwise add the smallest deterministic variation needed. For parsing, recognition, or classification behavior, do not derive every positive input solely from implementation mappings: include acceptance-derived realistic content and meaningful negative controls. Fixture validity means mechanically well-formed, catalog-valid, deterministic, and safe synthetic data; it does not establish fixture representativeness, which is the engineering judgment that the fixture covers acceptance-relevant structures, states, content, and risks.

Extend or reuse repository-approved fixtures as needed through one coherent debugging or acceptance iteration cycle rather than deleting and recreating them after every individual check. A deterministic clean whole-environment reset remains the final acceptance boundary. Add narrower scenario activation or reset helpers only when several mutually exclusive starting states make them necessary. Complete teardown at task closeout and retain no emulator export or disposable emulator state.

An ordinary relevant application change normally requires at least one clean complete run after the final correction. Run twice from reset when changing or accepting this browser/emulator capability, fixture reset or deterministic seeding, or production-isolation safeguards; when specifically evaluating repeatability or flakiness; or when the first run gives reason to doubt deterministic behavior. Also rerun after correcting a browser-discovered defect or when an earlier result was unstable or incomplete. Two runs are not mandatory for every ordinary UI change.

Judge repeatability by stable semantic evidence: the synthetic identity and seeded record identity, essential rendered content, expected state transitions, navigation and persistence assertions, browser-failure results, and teardown. Pixel-identical screenshots or matching screenshot hashes are not required because timers, timestamps, animations, and similar runtime values may legitimately change screenshot bytes.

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

Do not bypass a failed guard, replace the demo project ID, supply cloud credentials, remove an emulator from the command, redirect the browser base URL, use genuine identity or browser state, or bypass browser network monitoring. A failed guard or uncertainty about routing, credentials, required emulators, or unexpected network traffic is a hard stop, never a reason to use production or staging. Resolve the uncertainty locally or report it as a blocker.

## Evidence and troubleshooting

For substantial rendered work, use a short exploratory browser charter limited to material risks not already established by scripted assertions. Completion evidence must distinguish scripted browser assertions from direct exploratory operation and screenshots generated from screenshots actually inspected.

Playwright writes its transient HTML report to `playwright-report/`, failure screenshots/traces/video to `test-results/`, and successful rendered navigation screenshots to `artifacts/browser/`. Browser request monitoring ignores only `net::ERR_ABORTED` failures on the exact local Firestore emulator Listen/Write long-poll channels; every other failed request remains an acceptance failure. Installed dependency trees, host-local browser binaries, reports, screenshots, traces, videos, emulator/debug logs, and disposable emulator state are permitted local artifacts but must remain ignored and uncommitted. Browser artifacts may contain session-like material; inspect them directly and locally, and do not publish them casually. Commit an artifact only when separately approved, redacted, and appropriate to a durable milestone record.

A blocked Firebase metadata-lookup warning in a credential-free environment is a known non-fatal warning only when the explicit project remains `demo-strength-ai-local`, every required emulator route is validated and loopback-only, `npm run test:local:isolation` passes, all expected emulators initialize, the complete browser workflow passes, browser monitoring reports no unexpected non-loopback request, and no credential or genuine identity is present. The warning alone is not evidence of production access. Treat it as a stop condition if it accompanies routing ambiguity, a missing emulator, credentials, guard failure, or unexpected network traffic.

Useful failure output appears directly in the combined command: emulator readiness and logs, Functions initialization, fixture reset/seed status, Vite startup, browser assertions, console/page/request failures, and teardown. Firebase debug logs are also ignored.

After each run, confirm that Vite and all Auth, Firestore, and Functions emulator processes stopped and that the required documented ports are closed. Confirm the final tracked working-tree scope separately; ignored transient evidence must not enter the commit.

## Private GitHub browser-evidence handoff

The path-scoped **Browser evidence** pull-request workflow runs the same isolation suite and complete browser workflow on Node 22 when a change can materially affect the integrated rendered result. Its positive path filter covers application and public assets, Firebase/runtime configuration, runtime-consumed generated catalog data, shared and Functions sources, fixtures, browser tests, test configuration, dependency lockfiles, and the evidence workflows themselves. Documentation-only, archive/history-only, repository-administration, and clearly isolated lower-layer changes are ineligible unless they also change one of those runtime dependencies. The workflow must not be configured as a universal required check whose correct absence blocks an ineligible pull request.

The workflow uses only `contents: read`, disables persisted checkout credentials, uses the dedicated demo Firebase project and synthetic emulator state, runs no Google authentication or deployment, and uploads through GitHub Actions only. Direct isolation checks run before browser orchestration. Ordinary test failures still reach the always-run manifest and artifact steps where the runner remains available; a final enforcement step preserves the failing acceptance result. Missing or uncertain emulator initialization, monitoring, routing, evidence, or teardown fails closed.

The private artifact name includes the PR number, exact tested head SHA, run ID, and run attempt. It is retained for **3 days**, the shortest practical review window that supports owner and ChatGPT Project review while limiting persistence of session-like synthetic evidence. It contains, when available, the successful rendered screenshot, Playwright HTML report, failure screenshots/traces/video, isolation and browser/emulator logs, structured monitoring results, teardown result, and `evidence-manifest.json`. The manifest records repository and run identity, Node runtime, test outcomes, emulator initialization, browser-monitoring counts, included files, teardown, retention, and a sensitivity warning.

Emulator initialization evidence is evaluated after stripping terminal formatting and must still positively identify the requested Auth/Firestore/Functions set, Firestore readiness, the `coachingApi` Functions endpoint, and browser-script execution. The manifest excludes hidden files because the artifact uploader does not include them by default, keeping its inventory aligned with the downloaded archive.

Codex reports the workflow name, run reference, artifact name, tested PR head, retention, and high-level contents in the pull request and completion report. The product owner is not the routine courier. When proportionate to visual significance, risk, ambiguity, or unresolved acceptance doubt, ChatGPT Project independently retrieves and inspects the artifact through its private GitHub access. This review-candidate handoff does not interrupt Codex's autonomous local iteration, and reviewers need not inspect every intermediate or final artifact.

GitHub evidence remains transient and outside repository history. Never commit the artifact, its screenshots, HTML, traces, video, logs, or disposable emulator state, and do not republish it casually. A separately approved and redacted milestone-evidence decision is the only exception. Neither a local browser run nor this GitHub artifact is deployment, production access, live-data evidence, or proof of production behavior.

If direct TypeScript validation reports missing generated Functions shared modules, run `npm --prefix functions run sync:shared` before retrying. The standard browser and lint commands already synchronize them.
