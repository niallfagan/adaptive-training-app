# Production-isolated local Firebase and browser foundation acceptance evidence

**Status: Local acceptance complete; repository review pending**
**Environment date:** 2026-07-26

## Direct evidence

| Criterion | Command/evidence | Observed result |
|---|---|---|
| Complete local stack | `npm run test:browser` | Auth, Firestore, and Functions emulators started; `coachingApi` initialized on loopback; Vite served the branch; all services tore down. |
| Synthetic authentication | Same | Auth emulator recreated verified synthetic UID `local-strength-ai-user`; Chromium used the local-only sign-in button and reached `/today`. |
| Meaningful deterministic data | Same | Reset seeded the current-date `Local Foundation Strength Session`, `TEST` marker, Barbell Back Squat, and two sets. |
| Browser navigation and interaction | Same | Chromium asserted Today, started the workout, verified In Progress, navigated to History and back, and reverified persisted state. |
| Failure surfacing | `tests/browser/local-foundation.spec.ts` execution | The passing run had no unexpected console error, page error, failed request, or non-loopback request; listeners make any such event fail with its detail. |
| Browser artifacts | Same | Playwright produced its HTML report and a full-page successful screenshot; trace, screenshot, and video are retained on failure. |
| Reset and repeatability | Two complete successful `npm run test:browser` executions after the Functions build correction | Each reset deleted emulator state, recreated the same identity/data, passed the same rendered assertions, and shut down cleanly. |
| Hard production isolation | `npm run test:local:isolation` | Passed direct pre-network expected-failure coverage for production project, remote/missing routes, credentials, disabled mode, non-loopback origin, userinfo injection, scheme, path, query, fragment, extra/incorrect port, and malformed authority syntax. Parsed authorities were normalized before use. |
| Chromium installed and executed | `PLAYWRIGHT_DOWNLOAD_HOST=... npm run test:browser:install`; browser test | Playwright Chromium 140.0.7339.16 build 1187, headless shell, and FFmpeg downloaded; browser process completed the suite. |
| Existing validation | `npm run lint`; `npm run build`; Functions build and focused existing checks | TypeScript, production build, Functions compilation, and relevant regression tests passed as recorded below. |

## Implementation–inspection–correction chronology

1. The first integrated browser run launched Auth and Firestore and passed the rendered browser test, but emulator output revealed that Functions could not load generated shared modules.
2. Diagnosis showed that the integrated command needed the repository-required Functions shared-source synchronization/build before Firebase inspected the Functions codebase.
3. A `pretest:browser` Functions build was added.
4. An attempted fake Admin credential removed metadata lookup but Firestore correctly rejected that unsupported credential form; it was removed rather than weakening safety.
5. The corrected command loaded and initialized `coachingApi`, reset and seeded emulators, executed Chromium, produced the inspected screenshot, passed all browser assertions, and shut down.
6. The corrected complete command was repeated from reset with the same result.

This demonstrates change, launch, rendered inspection, diagnostic use of application output, correction, relaunch, and verification without merge, deployment, or owner action.

## Safety evidence

The browser and fixture use the exact `demo-strength-ai-local` project and loopback endpoints. The fixture guard runs before Admin initialization or reset. The browser request route aborts every HTTP(S) host other than `127.0.0.1` or `localhost` and treats the attempt as a failure. Firebase CLI reported that the demo configuration fails attempts to access non-emulated services.

No production record, credential, cookie, token, storage state, or genuine account was used. The screenshot contains synthetic workout content only and remains ignored as transient local evidence.

## Results and limitations

- `npm run test:local:isolation` — pass.
- `npm run test:browser` — pass with one Chromium test, including complete emulator launch and teardown; repeated successfully.
- `npm run lint` — pass after adding Vite environment typing.
- `npm run build` — pass.
- `npm --prefix functions run build` — pass and incorporated into browser preflight.
- An earlier local run warned that the then-active Node 20 host differed from the Functions-declared Node 22. Final correction validation ran the exact clean workflow and complete browser command with Node 22; Firebase confirmed `Using node@22 from host`, and the function loaded and initialized. Production remains unchanged.
- Firebase tooling emitted a blocked metadata lookup warning in this credential-free environment. The local guard rejects credential variables, all fixture/browser service traffic is loopback-only, and the run remained on the explicit demo project.
- The first current Playwright package resolved from npm, but its Chromium artifact selected a blocked CDN. The repository uses Playwright 1.55.0 and its supported Microsoft download mirror, which downloaded and executed successfully.
- PR validation initially exposed that Node 22/its clean dependency graph inferred the `import.meta.env ?? {}` fallback as a union containing `{}`, while the earlier local dependency graph accepted the accesses. The environment value now has an explicit `ImportMetaEnv` type, and the exact Node 22 workflow sequence passes without weakening TypeScript validation.
- The originally generated lockfile had broad unrelated dependency re-resolution from adding Firebase CLI as a root dependency. Firebase CLI is now version-pinned in the command through `npx`; the lockfile retains only 64 Playwright-related added lines and preserves every pre-existing resolution.
- Independent review identified that the original split/`endsWith` host check could accept userinfo-based authority injection. Strict URL authority parsing now rejects every ambiguous component, returns normalized loopback endpoints for frontend/reset/Admin use, normalizes standalone emulator tooling, and independently guards the Auth/Firestore routes used by emulated Functions before Admin initialization (plus its Functions authority when exposed in-process). The expanded isolation suite directly covers each bypass class before any network or Firebase operation.

No acceptance criterion remains unproven within the approved local Phase 1 boundary.
