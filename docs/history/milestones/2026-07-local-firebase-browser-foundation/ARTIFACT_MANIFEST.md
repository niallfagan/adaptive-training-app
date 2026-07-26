# Production-isolated local Firebase and browser foundation artifact manifest

**Status: Implementation evidence prepared; published-head confirmation pending**

## Authoritative repository artifacts

| Artifact | Role |
|---|---|
| `src/localFirebaseSafety.ts` | Shared exact-project, loopback-origin, and complete emulator-route safety contract. |
| `src/firebase.ts` | Validates local mode and connects browser Auth/Firestore emulators before application use. |
| `src/context/AuthContext.tsx`, `src/components/LoginView.tsx` | Emulator-only deterministic sign-in with unchanged production Google flow. |
| `scripts/local/assert-emulator-environment.ts` | Independent Admin/fixture production-isolation guard. |
| `scripts/local/seed-emulators.ts` | Emulator-only reset and deterministic synthetic fixture. |
| `scripts/local/test-isolation.ts` | Direct negative safeguard coverage. |
| `firebase.json`, `package.json`, `package-lock.json` | Fixed emulator topology, repeatable commands, Firebase CLI, and Playwright dependencies. |
| `playwright.config.ts`, `tests/browser/local-foundation.spec.ts` | Chromium orchestration, rendered workflow, request/error monitoring, and evidence policy. |
| `docs/app/current/LOCAL_BROWSER_TESTING.md` | Current operating and safety authority. |
| This milestone directory | Scope, chronology, acceptance, and artifact disposition. |

## Transient local evidence intentionally omitted from Git

| Path | Disposition and reason |
|---|---|
| `artifacts/browser/phase-1-local-workout.png` | Inspected successful screenshot of synthetic state; ignored to avoid turning transient browser evidence into repository authority. |
| `playwright-report/` | Ignored generated HTML report; reproducible from the documented command. |
| `test-results/` | Ignored failure screenshots, traces, and videos because browser artifacts may contain session material. |
| `.firebase/`, `*-debug.log` | Ignored emulator cache/log output; reproducible and not authoritative. |
| Playwright browser cache | Host-local downloaded binary; reproduced by `npm run test:browser:install`. |
| Auth/Firestore emulator data | Reset on every run and never exported or committed. |

No ZIP, generated authentication state, credential, token, cookie, secret, production data, catalog projection, GPT artifact, deployment artifact, tag, or release is included. No prior document or artifact is superseded.
