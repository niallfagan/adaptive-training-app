# Mobile Navigation Pilot — Failed-Run Recovery Brief v1

**Status:** Task input only — not implementation authority and must not enter the implementation PR.

## Purpose

A launch-approved Codex implementation run completed the feature, tests, documentation, commit, and final report locally, but the Codex task UI ended with `An unknown error occurred` before the local commit or draft PR was published to GitHub. A second retry repeated the implementation successfully and failed at the same final delivery stage.

This brief preserves the useful implementation evidence so a fresh recovery task can reproduce the result without repeating unnecessary investigation. The controlling product requirements remain the complete Codex task prompt and the approved HTML source in this task-input directory.

## Verified repository inputs

- Verified implementation base / `main`: `e2602c0aa760cb73284098c17ef90848840b8c3e`
- Task-input reference commit before this recovery brief: `249e22663a130c597888117b444df44484cedbd7`
- HTML path: `task-inputs/mobile-navigation-pilot/Strength_AI_Mobile_Navigation_Pilot_Mockups_v1.1.html`
- HTML blob SHA: `684801bacd88d726976bb9693a04cefa11c18af9`

The implementation must be rooted at the verified `main` commit. Task-input commits and files must remain outside implementation ancestry and diff.

## Completed local result from the failed Codex run

The failed task reported this clean local implementation commit:

- Local branch: `mobile-navigation-pilot`
- Local commit: `a583a27fae2a6fe91fbae787c6608aa8c2692c89`
- Subject: `Implement mobile navigation pilot`
- Parent/base: `e2602c0aa760cb73284098c17ef90848840b8c3e`
- Scope: 8 files changed, 456 insertions, 143 deletions
- Working tree: clean

The local commit never reached GitHub and cannot be fetched from the repository.

### Reported changed files

- `CHANGELOG.md`
- `docs/CURRENT_PROJECT_STATE.md`
- `docs/app/current/FRONTEND_AND_UX.md`
- `docs/app/current/LOCAL_BROWSER_TESTING.md`
- `src/App.tsx`
- `src/components/LayoutShell.tsx`
- `src/components/LocationsView.tsx` — new
- `tests/browser/local-foundation.spec.ts`

## Reported implementation outcome

- Persistent bottom navigation at all authenticated layout widths: `More | Check In | Workout`.
- Wide desktop retains the existing sidebar in addition to the bottom bar.
- More opens a left drawer with exact order: Exercises, Locations, History, Settings.
- Drawer supports visible close, outside activation, Escape, More toggle, destination selection, and browser-Back-first dismissal.
- Drawer contains focus, returns focus to More, makes the application region inert, and disables Check In / Workout while open.
- Active state is route-derived and not color-only.
- Added protected `/locations` route and `LocationsView` wrapper reusing `TrainingLocationsSettings`.
- Locations direct link and refresh preserve Locations context.
- Initial routing remains Planned/In Progress -> Workout; Completed/Cancelled -> Check In.
- In Progress workout state survives navigation.
- Phone, portrait tablet, larger-text, and wide-desktop layouts were exercised.
- No data-contract, Firebase-rule, Functions, catalog, GPT, deployment, production, or live-data change.

## Browser-test defects found and corrected during the failed run

The recovery implementation should avoid reintroducing these already-resolved defects:

1. Drawer item assertion accidentally included the icon-only close button. The corrected test targeted `drawer.locator('nav button')`.
2. Direct Firestore REST mutation of the synthetic workout returned 403. The corrected test used Firebase Admin against the emulator with project `demo-strength-ai-local` and the fixed synthetic user/workout.
3. More focus restoration initially failed after browser Back / close. The implementation used explicit focus-restoration state and `requestAnimationFrame` focus on the More button.
4. Route changes generated expected aborted Firestore long-poll Listen/Write requests. Browser monitoring ignored only `net::ERR_ABORTED` requests matching the local Firestore emulator Listen/Write channel; all other failed requests remained failures.
5. Playwright Chromium and host dependencies had to be installed before the browser workflow.

## Reported final validation

The failed task reported all of the following as passing after final correction:

- `npm run lint`
- `npm run build`
- `npm run test:local:isolation`
- `npm run test:browser:evidence-regression`
- complete `npm run test:browser:evidence` workflow
- two Playwright tests passed
- required Auth, Firestore, and Functions emulators initialized
- zero console errors
- zero page errors
- zero unexpected failed requests
- zero non-loopback traffic
- teardown completed
- ports 3000, 5001, 8080, and 9099 closed
- `git diff --check`
- reference commit not in implementation ancestry
- no `task-inputs/` path in implementation diff

Reported local evidence inventory:

- `mobile-more-drawer.png`
- `mobile-locations.png`
- `portrait-tablet-navigation.png`
- `wide-desktop-navigation.png`

These were ignored and uncommitted.

## Recovery execution strategy

The prior runs each took approximately 15–17 minutes and failed only during final task delivery. To establish a durable checkpoint before another long acceptance cycle, recovery should be split:

### Stage 1 — reproduce and publish a draft checkpoint

- Work from verified `main`, not task-input ancestry.
- Reproduce the approved implementation using the full task prompt, HTML, and this brief.
- Run proportionate static/focused checks sufficient to ensure the checkpoint is coherent: lint, build, diff/ancestry/reference isolation, and focused tests that do not require the full emulator/browser evidence cycle.
- Commit the complete code, test, and documentation scope.
- Complete the platform-supported draft-PR publication/handoff as early as practical.
- Do not merge or deploy.

### Stage 2 — acceptance validation on the durable implementation branch

A subsequent Codex task should select the published implementation branch and run the complete production-isolated emulator/browser workflow, directly inspect final evidence, correct defects, update the same draft PR, and report GitHub workflow/artifact status.

Splitting execution changes only durability and ordering. It does not weaken the accepted product requirements or final validation standard.
