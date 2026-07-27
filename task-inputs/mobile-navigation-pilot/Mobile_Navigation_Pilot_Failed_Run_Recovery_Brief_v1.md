# Mobile Navigation Pilot — Failed-Run Recovery Brief

**Status:** Task input only — not implementation authority and must not enter the implementation PR.  
**Updated:** July 27, 2026

## Purpose

Three Codex cloud runs completed useful implementation work locally but ended with `An unknown error occurred` before any implementation branch, commit, or draft pull request reached GitHub.

This brief preserves the useful evidence so recovery can continue in a persistent Git worktree without repeating unnecessary investigation. The controlling product requirements remain the approved Codex task prompt, current repository authorities, and the approved HTML source in this task-input directory.

## Verified repository inputs

- Verified implementation base / `main`: `e2602c0aa760cb73284098c17ef90848840b8c3e`
- Approved HTML task-input commit: `249e22663a130c597888117b444df44484cedbd7`
- HTML path: `task-inputs/mobile-navigation-pilot/Strength_AI_Mobile_Navigation_Pilot_Mockups_v1.1.html`
- HTML blob SHA: `684801bacd88d726976bb9693a04cefa11c18af9`

The implementation must be rooted directly at the verified `main` commit. Task-input commits and files must remain outside implementation ancestry and diff.

## Failed cloud-run chronology

### Full implementation run

A launch-approved run reported this clean local commit:

- branch: `mobile-navigation-pilot`
- local commit: `a583a27fae2a6fe91fbae787c6608aa8c2692c89`
- subject: `Implement mobile navigation pilot`
- parent/base: `e2602c0aa760cb73284098c17ef90848840b8c3e`
- scope: 8 files changed, 456 insertions, 143 deletions
- working tree: clean

It completed the full production-isolated browser workflow after correcting several defects, generated a final report, and invoked PR metadata handoff. The local commit never reached GitHub.

### Shortened Stage 1 recovery run

A new task intentionally omitted Playwright installation and the complete emulator/browser workflow. It reported this clean local commit:

- branch: `codex/mobile-navigation-pilot-recovery`
- local commit: `55c783fe56ea7c166e7c11bbac3f63142e1a001a`
- subject: `Implement mobile navigation pilot`
- parent/base: `e2602c0aa760cb73284098c17ef90848840b8c3e`
- scope: 8 files changed, 230 insertions, 158 deletions
- working tree: clean

It passed:

- `npm run lint`
- `npm run build`
- `npm run test:local:isolation`
- `npm run test:browser:evidence-regression`
- `git diff --check`
- merge-base verification
- task-input ancestry exclusion
- task-input diff exclusion

It generated a concise final report and invoked the draft-PR metadata handoff. The task still ended with `An unknown error occurred` after roughly five displayed minutes. GitHub received no branch, commit, or PR.

This shorter failure shows that prompt splitting and deferring the browser suite did not solve the publication problem. The strongest current inference is a Codex cloud finalization and/or GitHub publication-handoff failure.

## Reported changed files

Both completed implementations used the same coherent eight-file scope:

- `CHANGELOG.md`
- `docs/CURRENT_PROJECT_STATE.md`
- `docs/app/current/FRONTEND_AND_UX.md`
- `docs/app/current/LOCAL_BROWSER_TESTING.md`
- `src/App.tsx`
- `src/components/LayoutShell.tsx`
- `src/components/LocationsView.tsx` — new
- `tests/browser/local-foundation.spec.ts`

## Product outcome

- Persistent bottom navigation at every authenticated width: `More | Check In | Workout`.
- Wide desktop retains the existing sidebar in addition to the bottom bar.
- More opens a left drawer with exact order: Exercises, Locations, History, Settings.
- Drawer supports visible close, outside activation, Escape, More toggle, destination selection, and browser-Back-first dismissal.
- Drawer contains focus, restores focus to More, makes the application region inert, and disables Check In / Workout while open.
- Active state is route-derived and not color-only.
- Added protected `/locations` context reusing `TrainingLocationsSettings`.
- Direct navigation and refresh preserve Locations context.
- Initial routing remains Planned/In Progress -> Workout; Completed/Cancelled -> Check In.
- In Progress workout state survives navigation.
- No data-contract, Firebase-rule, Functions, catalog, Strength AI GPT, deployment, production, or live-data change.

## Browser defects already found and corrected

Recovery should avoid reintroducing these resolved defects:

1. Drawer destination-order assertion must target destination navigation buttons, not the icon-only close button. The successful selector was equivalent to `drawer.locator('nav button')`.
2. Do not use unauthenticated direct Firestore REST mutation for the synthetic workout; it returned 403. Use Firebase Admin against the emulator with project `demo-strength-ai-local` and the fixed synthetic user/workout.
3. Restore More focus explicitly after Back and close, using pending restoration state and scheduled focus after the drawer closes.
4. Browser monitoring may ignore only local Firestore emulator Listen/Write channel requests that fail with exactly `net::ERR_ABORTED`. Do not broadly suppress failed requests.
5. Install Playwright Chromium and required host dependencies before Stage 2 browser acceptance.

## Full-run acceptance evidence

The earlier full implementation run reported, after final correction:

- lint and build passed;
- direct isolation and evidence-parser regression passed;
- complete `npm run test:browser:evidence` passed;
- two Playwright tests passed;
- Auth, Firestore, and Functions emulators initialized;
- zero console errors;
- zero page errors;
- zero unexpected failed requests;
- zero non-loopback traffic;
- teardown passed;
- ports 3000, 5001, 8080, and 9099 closed;
- reference commits absent from implementation ancestry;
- no `task-inputs/` path in the implementation diff.

These results describe the lost local commit and cannot substitute for acceptance evidence on the reconstructed published head.

## Current recovery direction

Do not open another Codex cloud implementation task and do not press Retry.

Use a persistent local Codex checkout or another persistent GitHub-capable worktree that can:

1. start directly from verified main `e2602c0…`;
2. reconstruct the approved implementation using this brief, the HTML, current authorities, and the prior logs;
3. run focused checks;
4. commit and push the branch to GitHub before long final reporting;
5. open a draft PR targeting `main`;
6. run the complete production-isolated browser workflow against the published branch;
7. correct any defect and push updates to the same branch;
8. inspect GitHub Browser evidence;
9. leave the PR draft pending independent review.

No merge or deployment is authorized.
