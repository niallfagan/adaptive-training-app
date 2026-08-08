import {readFileSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {deleteApp, getApps, initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {expect, Page, test} from '@playwright/test';

const allowedHosts = new Set(['127.0.0.1', 'localhost']);
const projectId = 'demo-strength-ai-local';
const userId = 'local-strength-ai-user';
let browserFailures: string[] = [];
const productionAcceptanceFixture = JSON.parse(readFileSync(
  new URL('../fixtures/issue9-production-acceptance.schema4.json', import.meta.url),
  'utf8',
));
// The literal fixture stays date-pinned for deterministic import tests; browser execution needs an actionable local-date workout.
productionAcceptanceFixture.workoutDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
const productionAcceptancePayload = JSON.stringify(productionAcceptanceFixture);

function isExpectedFirestoreAbort(requestUrl: string, errorText?: string): boolean {
  if (errorText !== 'net::ERR_ABORTED') return false;
  const url = new URL(requestUrl);
  return url.hostname === '127.0.0.1'
    && url.port === '8080'
    && /\/google\.firestore\.v1\.Firestore\/(?:Listen|Write)\/channel$/.test(url.pathname);
}

async function monitorBrowser(page: Page) {
  browserFailures = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !allowedHosts.has(url.hostname)) {
      browserFailures.push(`non-local request blocked by test policy: ${route.request().url()}`);
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  });
  page.on('console', (message) => {
    if (message.type() === 'error') browserFailures.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => browserFailures.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    const errorText = request.failure()?.errorText;
    if (!isExpectedFirestoreAbort(request.url(), errorText)) {
      browserFailures.push(`requestfailed: ${request.method()} ${request.url()} (${errorText})`);
    }
  });
}

async function setSyntheticWorkoutStatus(status: 'Planned' | 'In Progress' | 'Completed' | 'Cancelled') {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const appName = `browser-status-${status.replace(/\s/g, '-').toLowerCase()}`;
  const existing = getApps().find((app) => app.name === appName);
  const app = existing ?? initializeApp({projectId}, appName);
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  await getFirestore(app)
    .doc(`users/${userId}/workouts/local_workout_${date}`)
    .update({workoutStatus: status});
  await deleteApp(app);
}

async function activateStructuredProtocolFixture() {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const appName = 'browser-structured-protocol-fixture';
  const existing = getApps().find((app) => app.name === appName);
  const app = existing ?? initializeApp({projectId}, appName);
  const date = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const db = getFirestore(app);
  await Promise.all([
    db.doc(`users/${userId}/workouts/local_workout_${date}`).update({workoutStatus: 'Cancelled'}),
    db.doc(`users/${userId}/workouts/local_protocol_workout_${date}`).update({workoutDate: date, workoutStatus: 'Planned'}),
  ]);
  await deleteApp(app);
}

async function readStructuredWorkoutStatus(): Promise<string | undefined> {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const appName = 'browser-structured-protocol-status';
  const existing = getApps().find((app) => app.name === appName);
  const app = existing ?? initializeApp({projectId}, appName);
  const date = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
  const snapshot = await getFirestore(app).doc(`users/${userId}/workouts/local_protocol_workout_${date}`).get();
  const status = snapshot.data()?.workoutStatus as string | undefined;
  await deleteApp(app);
  return status;
}

async function readImportedWorkout(workoutId: string) {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const appName = `browser-import-${workoutId}`;
  const existing = getApps().find((app) => app.name === appName);
  const app = existing ?? initializeApp({projectId}, appName);
  const db = getFirestore(app);
  const root = await db.doc(`users/${userId}/workouts/${workoutId}`).get();
  const blocks = await db.collection(`users/${userId}/workouts/${workoutId}/blocks`).orderBy('blockOrder').get();
  const nested = [];
  for (const block of blocks.docs) {
    const exercises = await block.ref.collection('exercises').orderBy('exerciseOrderInBlock').get();
    for (const exercise of exercises.docs) {
      const sets = await exercise.ref.collection('sets').orderBy('setNumber').get();
      nested.push({blockId: block.id, block: block.data(), exerciseId: exercise.id, exercise: exercise.data(), sets: sets.docs.map(set => set.data())});
    }
  }
  const legacyExercises = await db.collection(`users/${userId}/workouts/${workoutId}/exercises`).get();
  const attempts = await db.collection(`users/${userId}/workouts/${workoutId}/protocolAttempts`).get();
  const receipts = await db.collection(`users/${userId}/workoutImports`).where('workoutId', '==', workoutId).get();
  const result = {root: root.data(), blocks: blocks.docs.map(block => block.data()), nested, legacyExerciseCount: legacyExercises.size, attempts: attempts.docs.map(attempt => attempt.data()), receipts: receipts.docs.map(receipt => receipt.data())};
  await deleteApp(app);
  return result;
}

async function seedNonTestImportReceipt(importRequestId: string, workoutId: string, payloadHash: string) {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const appName = `browser-non-test-receipt-${workoutId}`;
  const app = initializeApp({projectId}, appName);
  const db = getFirestore(app);
  const batch = db.batch();
  batch.set(db.doc(`users/${userId}/workouts/${workoutId}`), {
    workoutId,
    workoutName: 'Unmarked imported workout',
    workoutDate: '2026-08-01',
    workoutType: 'Strength',
    workoutStatus: 'Planned',
    source: 'Imported',
    schemaVersion: '3.0',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  batch.set(db.doc(`users/${userId}/workoutImports/${importRequestId}`), {
    importRequestId,
    workoutId,
    payloadHash,
    status: 'Completed',
    schemaVersion: '1.0',
    createdAt: new Date(),
  });
  await batch.commit();
  await deleteApp(app);
}

test.afterEach(async ({}, testInfo) => {
  await mkdir('artifacts/browser-evidence', {recursive: true});
  const categories = {
    consoleErrors: browserFailures.filter((failure) => failure.startsWith('console:')).length,
    pageErrors: browserFailures.filter((failure) => failure.startsWith('pageerror:')).length,
    failedRequests: browserFailures.filter((failure) => failure.startsWith('requestfailed:')).length,
    nonLoopbackTraffic: browserFailures.filter((failure) => failure.startsWith('non-local request')).length,
  };
  await writeFile('artifacts/browser-evidence/browser-monitoring.json', `${JSON.stringify({
    outcome: testInfo.status === testInfo.expectedStatus && browserFailures.length === 0 ? 'passed' : 'failed',
    categories,
    failures: browserFailures,
  }, null, 2)}\n`);
});

test('synthetic athlete can use the mobile navigation and preserve an active workout', async ({page}) => {
  await monitorBrowser(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/login');
  await expect(page.getByTestId('local-isolation-banner')).toContainText('Production-isolated');
  await page.getByTestId('local-sign-in').click();

  const primaryNavigation = page.getByRole('navigation', {name: 'Primary navigation'});
  await expect(primaryNavigation.getByRole('button')).toHaveText(['More', 'Check In', 'Workout']);
  await expect(primaryNavigation.getByRole('button', {name: 'Workout'})).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', {name: 'Local Foundation Strength Session'})).toBeVisible();
  await expect(page.getByTestId('test-workout-indicator')).toHaveText('TEST');
  await expect(page.getByText('Barbell Back Squat', {exact: true})).toBeVisible();
  const exerciseSearch = page.getByRole('link', {name: 'Search Google Images for Barbell Back Squat exercise'});
  await expect(exerciseSearch).toHaveText('↗');
  await expect(exerciseSearch).toHaveAttribute(
    'href',
    'https://www.google.com/search?tbm=isch&q=Barbell%20Back%20Squat%20exercise',
  );
  await expect(exerciseSearch).toHaveAttribute('target', '_blank');
  await expect(exerciseSearch).toHaveAttribute('rel', 'noopener noreferrer');

  const warmup = page.locator('#section-warmup-plan');
  const expectedWarmupLinks = [
    ['Band Pull-Aparts exercise', 'Band%20Pull-Aparts%20exercise'],
    ['Band External Rotations exercise', 'Band%20External%20Rotations%20exercise'],
    ['Scapular Push-Ups exercise', 'Scapular%20Push-Ups%20exercise'],
    ['thoracic rotations stretch', 'thoracic%20rotations%20stretch'],
    ['Dumbbell Incline Bench Press exercise', 'Dumbbell%20Incline%20Bench%20Press%20exercise'],
    ['Chest-Supported Dumbbell Row exercise', 'Chest-Supported%20Dumbbell%20Row%20exercise'],
  ] as const;
  for (const [accessibleQuery, encodedQuery] of expectedWarmupLinks) {
    const link = warmup.getByRole('link', {name: `Search Google Images for ${accessibleQuery}`});
    await expect(link).toHaveAttribute('href', `https://www.google.com/search?tbm=isch&q=${encodedQuery}`);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
  const cooldown = page.locator('#section-cooldown-plan');
  const rotationSearch = cooldown.getByRole('link', {name: 'Search Google Images for thoracic rotation stretch'});
  const poseSearch = cooldown.getByRole('link', {name: 'Search Google Images for child’s pose stretch'});
  const couchSearch = cooldown.getByRole('link', {name: 'Search Google Images for couch stretch'});
  await expect(rotationSearch).toHaveAttribute('href', /q=thoracic%20rotation%20stretch$/);
  await expect(poseSearch).toHaveAttribute('href', /q=child%E2%80%99s%20pose%20stretch$/);
  await expect(couchSearch).toHaveAttribute('href', /q=couch%20stretch$/);
  await expect(page.getByRole('link', {name: /elliptical/i})).toHaveCount(0);
  await expect(page.getByRole('link', {name: /setup controlled/i})).toHaveCount(0);

  await exerciseSearch.focus();
  await expect(exerciseSearch).toBeFocused();
  await expect(page.getByText('Status: Planned')).toBeVisible();

  await page.getByRole('button', {name: 'Start Workout'}).click();
  await expect(page.getByText('Workout in progress')).toBeVisible();
  await expect(page.getByText('Status: In Progress')).toBeVisible();

  const more = primaryNavigation.getByRole('button', {name: 'More'});
  await more.click();
  const drawer = page.getByRole('dialog', {name: 'More'});
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('nav button')).toHaveText([
    'Exercises',
    'Locations',
    'History',
    'Settings',
  ]);
  await expect(page.getByTestId('application-background')).toHaveAttribute('inert', '');
  await expect(primaryNavigation.getByRole('button', {name: 'Check In'})).toBeDisabled();
  await expect(primaryNavigation.getByRole('button', {name: 'Workout'})).toBeDisabled();
  await expect(drawer.getByRole('button', {name: 'Close More menu'})).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(drawer.locator('nav button').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('button', {name: 'Close More menu'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(more).toBeFocused();

  await more.click();
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
  await expect(drawer).toBeHidden();
  await expect(more).toBeFocused();

  await more.click();
  await drawer.getByRole('button', {name: 'Locations'}).click();
  await expect(page).toHaveURL(/\/locations$/);
  await expect(page.getByRole('heading', {name: 'Locations', exact: true})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Training Locations'})).toBeVisible();
  await expect(more).toHaveAttribute('aria-current', 'page');

  await more.click();
  await expect(drawer.getByRole('button', {name: /Locations/})).toHaveAttribute('aria-current', 'page');
  await expect(drawer.getByRole('button', {name: /Locations/})).toContainText('Current');
  await more.click();
  await expect(drawer).toBeHidden();

  await primaryNavigation.getByRole('button', {name: 'Workout'}).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText('Workout in progress')).toBeVisible();

  await more.click();
  await drawer.getByRole('button', {name: 'History'}).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole('link', {name: /Search Google Images/})).toHaveCount(0);
  await primaryNavigation.getByRole('button', {name: 'Workout'}).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('link', {name: 'Search Google Images for Barbell Back Squat exercise'})).toBeVisible();

  await mkdir('artifacts/browser', {recursive: true});
  await page.screenshot({path: 'artifacts/browser/mobile-navigation-workout.png', fullPage: true});
  await more.click();
  await page.screenshot({path: 'artifacts/browser/mobile-navigation-more-drawer.png', fullPage: true});
  await drawer.getByRole('button', {name: 'Locations'}).click();
  await page.screenshot({path: 'artifacts/browser/mobile-navigation-locations.png', fullPage: true});
  expect(browserFailures, browserFailures.join('\n')).toEqual([]);
});

test('navigation remains consistent across tablet, wide desktop, zoom, and initial states', async ({page}) => {
  await monitorBrowser(page);
  await page.setViewportSize({width: 820, height: 1180});
  await page.goto('/login');
  await page.getByTestId('local-sign-in').click();

  const primaryNavigation = page.getByRole('navigation', {name: 'Primary navigation'});
  await expect(primaryNavigation).toBeVisible();
  await expect(page.getByRole('navigation', {name: 'Sidebar navigation'})).toBeHidden();
  await page.screenshot({path: 'artifacts/browser/portrait-tablet-navigation.png', fullPage: true});

  await page.setViewportSize({width: 1440, height: 1000});
  await expect(primaryNavigation).toBeVisible();
  await expect(page.getByRole('navigation', {name: 'Sidebar navigation'})).toBeVisible();
  await page.screenshot({path: 'artifacts/browser/wide-desktop-navigation.png', fullPage: true});

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '20px';
  });
  await expect(primaryNavigation.getByRole('button', {name: 'Check In'})).toBeVisible();
  await expect(primaryNavigation.getByRole('button', {name: 'Workout'})).toBeVisible();
  await page.screenshot({path: 'artifacts/browser/larger-text-navigation.png', fullPage: true});

  await setSyntheticWorkoutStatus('Completed');
  await page.goto('/');
  await expect(page).toHaveURL(/\/readiness$/);
  await setSyntheticWorkoutStatus('Cancelled');
  await page.goto('/');
  await expect(page).toHaveURL(/\/readiness$/);
  await setSyntheticWorkoutStatus('Planned');
  await page.goto('/');
  await expect(page).toHaveURL(/\/today$/);
  await setSyntheticWorkoutStatus('In Progress');
  await page.goto('/');
  await expect(page).toHaveURL(/\/today$/);
  expect(browserFailures, browserFailures.join('\n')).toEqual([]);
});

test('structured protocols render every family and preserve truthful manual, early-partial, aggregate, set, and history results', async ({page}) => {
  test.setTimeout(180_000);
  await monitorBrowser(page);
  await activateStructuredProtocolFixture();
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/login');
  await page.getByTestId('local-sign-in').click();
  await expect(page.getByTestId('structured-workout-runner')).toBeVisible();
  for (const title of ['Tabata Finisher', 'Cluster Strength', 'Static Strength Rest', 'AMRAP Aggregate', 'For Time Rounds', 'Fixed Rounds Manual', 'Ladder Pyramid', 'Chipper Items', 'Complex HIIT Flow', 'Single E2MOM', 'Rest-Pause Strength']) await expect(page.getByText(title, {exact: true})).toBeVisible();
  await expect(page.getByTestId('structured-warmup')).toContainText('Prepare shoulders, hips, and trunk.');
  await expect(page.getByTestId('structured-cooldown')).toContainText('Walk and breathe until settled.');
  await expect(page.getByText('Rest guidance: 1 min 30 sec', {exact: true})).toBeVisible();
  await expect(page.getByText('Fixed rest-pause', {exact: true})).toBeVisible();
  await expect(page.locator('audio')).toHaveCount(0);

  await page.getByRole('button', {name: 'Start Workout'}).click();
  const delayedOwnerCommands: string[] = [];
  await page.route('**/controlStructuredProtocol', async route => {
    const payload = route.request().postDataJSON() as {data?: {command?: string; owner?: {blockId?: string}}} | null;
    if (payload?.data?.owner?.blockId === 'block_10' && payload.data.command) {
      delayedOwnerCommands.push(payload.data.command);
    }
    if (payload?.data?.command === 'start' && payload.data.owner?.blockId === 'block_10' && delayedOwnerCommands.length === 1) {
      const response = await route.fetch();
      await new Promise(resolve => setTimeout(resolve, 3_800));
      await route.fulfill({response});
      return;
    }
    await route.continue();
  });
  const activeAutomatic = page.getByTestId('protocol-block-block_10');
  await activeAutomatic.getByRole('button', {name: 'Start Block'}).click();
  await expect(activeAutomatic.getByRole('status')).toHaveText('Confirming start…');
  await expect(activeAutomatic.getByRole('status').locator('svg')).toHaveCount(0);
  await expect(activeAutomatic.getByText('Work', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByTestId('protocol-phase-panel')).toHaveClass(/bg-emerald-100/);
  await expect(activeAutomatic.getByTestId('protocol-phase-panel').getByText('Round 1 of 2', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByText('Current work', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByText('Kettlebell Swing', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByText('Barbell Back Squat', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByRole('button', {name: 'Pause'})).toBeDisabled();
  await expect(activeAutomatic.getByRole('button', {name: 'Cancel block'})).toBeDisabled();
  await expect(page.getByTestId('protocol-block-block_1').getByRole('button', {name: 'Start Block'})).toBeDisabled();
  await expect(page.getByRole('status')).toHaveCount(1);
  await expect(page.getByText('Loading workout details…')).toHaveCount(0);
  await expect(page.getByText('Tabata Finisher', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByText('Recovery', {exact: true})).toBeVisible({timeout: 10_000});
  await expect(activeAutomatic.getByTestId('protocol-phase-panel')).toHaveClass(/bg-amber-100/);
  await expect(activeAutomatic.getByRole('status')).toHaveCount(0, {timeout: 10_000});
  await expect(activeAutomatic.getByText('Recovery', {exact: true})).toBeVisible();
  await expect(activeAutomatic.getByTestId('protocol-phase-panel').getByText('Round 1 of 2', {exact: true})).toBeVisible();
  expect(delayedOwnerCommands).toEqual(['start']);
  await expect(activeAutomatic.getByText('Work', {exact: true})).toBeVisible({timeout: 4_000});
  await expect(activeAutomatic.getByTestId('protocol-phase-panel').getByText('Round 2 of 2', {exact: true})).toBeVisible();
  await activeAutomatic.getByRole('button', {name: 'Pause'}).click();
  await activeAutomatic.getByRole('button', {name: 'Cancel block'}).click();
  const interval = page.getByTestId('protocol-block-block_1');
  await interval.getByRole('button', {name: 'Start Block'}).click();
  await expect(interval.getByText('Current work', {exact: true})).toBeVisible();
  await expect(interval.getByText('Next: Push-Up', {exact: true})).toBeVisible();
  await interval.getByRole('button', {name: 'Pause'}).click();
  await expect(interval.getByText(/save everything recorded so far/)).toBeVisible();
  await interval.getByRole('button', {name: 'Cancel block'}).click();
  await interval.getByRole('button', {name: 'Start Block'}).click();
  await expect(interval.getByText('Finished!', {exact: true})).toBeVisible({timeout: 10_000});
  await interval.getByRole('button', {name: 'I did it!'}).click();
  await expect(interval.getByText('Completed as planned', {exact: true})).toBeVisible();
  await expect(interval.getByTestId('block-status-block_1')).toHaveText('Completed');
  await expect(page.getByTestId('workout-status-pill')).toHaveText('In Progress');

  const e2mom = page.getByTestId('protocol-block-block_11');
  await e2mom.getByRole('button', {name: 'Start Block'}).click();
  await e2mom.getByRole('button', {name: 'Pause'}).click();
  await e2mom.getByRole('button', {name: "I'm finished"}).click();
  await expect(e2mom.getByText('Finished early', {exact: true})).toBeVisible();

  const fixed = page.getByTestId('protocol-block-block_7');
  await fixed.getByRole('button', {name: 'Start Block'}).click();
  await fixed.getByRole('button', {name: 'Record Round 1'}).click();
  await fixed.getByRole('button', {name: 'Record performance details'}).click();
  await fixed.getByLabel('Round 2 outcome').selectOption('Missed');
  await fixed.getByLabel('Round 2 Kettlebell Swing actual reps').fill('6');
  await fixed.getByRole('button', {name: 'Save Round 2'}).click();
  await fixed.getByRole('button', {name: 'Save block result'}).click();
  await expect(fixed.getByText('Didn’t go as planned', {exact: true})).toBeVisible();
  await fixed.getByRole('button', {name: 'Review performance details'}).click();
  await fixed.getByLabel('Round 2 outcome').selectOption('Recorded');
  await expect(fixed.getByLabel('Round 2 Kettlebell Swing actual reps')).toHaveValue('6');
  await fixed.getByRole('button', {name: 'Save changes'}).nth(1).click();
  await expect(fixed.getByLabel('Round 2 outcome')).toHaveValue('Recorded');
  await expect(fixed.getByText('Completed as planned', {exact: true})).toBeVisible();
  await fixed.getByRole('button', {name: 'Add block note'}).click();
  await fixed.getByLabel('Block note').fill('Fixed rounds block note shown in History.');
  await fixed.getByRole('button', {name: 'Save block note'}).click();
  await expect(fixed.getByText(/Fixed rounds block note shown in History/)).toBeVisible();

  const forTime = page.getByTestId('protocol-block-block_6');
  await forTime.getByRole('button', {name: 'Start Block'}).click();
  await forTime.getByRole('button', {name: 'Record Round 1'}).click();
  await forTime.getByRole('button', {name: 'Record Round 2'}).click();
  await forTime.getByRole('button', {name: 'Save block result'}).click();
  await expect(forTime.getByText('Completed as planned', {exact: true})).toBeVisible();

  const amrap = page.getByTestId('protocol-block-block_5');
  await amrap.getByRole('button', {name: 'Start Block'}).click();
  await expect(amrap.getByText('Finished!', {exact: true})).toBeVisible({timeout: 10_000});
  await amrap.getByRole('button', {name: 'I did it!'}).click();
  await amrap.getByLabel('AMRAP rounds recorded').fill('4');
  await amrap.getByRole('button', {name: 'Save result'}).click();
  await expect(amrap.getByText('Rounds recorded: 4', {exact: true})).toBeVisible();

  const cluster = page.getByTestId('set-protocol-set_1').first();
  await expect(cluster.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await cluster.getByRole('button', {name: 'Start cluster set'}).click();
  await expect(cluster.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await cluster.getByRole('button', {name: 'Cancel set'}).click();
  await expect(cluster.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await cluster.getByRole('button', {name: 'Start cluster set'}).click();
  await cluster.getByLabel('Segment 1 Barbell Back Squat actual reps').fill('2');
  await cluster.getByLabel('Segment 1 Barbell Back Squat actual load').fill('40');
  await cluster.getByRole('button', {name: 'Record Segment 1'}).click();
  await expect(cluster.getByText('Recovery', {exact: true})).toBeVisible();
  await expect(cluster.getByText('Work', {exact: true})).toBeVisible({timeout: 25_000});
  await cluster.getByLabel('Segment 2 outcome').selectOption('Missed');
  await cluster.getByLabel('Segment 2 Barbell Back Squat actual reps').fill('1');
  await cluster.getByRole('button', {name: 'Record Segment 2'}).click();
  await cluster.getByRole('button', {name: 'Pause'}).click();
  await expect(cluster.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await cluster.getByRole('button', {name: "I'm finished"}).click();
  await expect(cluster.getByText('Finished early', {exact: true})).toBeVisible();
  await expect(cluster.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);

  const restPause = page.getByTestId('set-protocol-set_1').last();
  await expect(restPause.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await restPause.getByRole('button', {name: 'Start rest-pause set'}).click();
  await expect(restPause.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await restPause.getByLabel('Segment 1 Barbell Back Squat actual reps').fill('8');
  await restPause.getByRole('button', {name: 'Record Segment 1'}).click();
  await expect(restPause.getByText('Work', {exact: true})).toBeVisible({timeout: 25_000});
  await restPause.getByLabel('Segment 2 outcome').selectOption('Missed');
  await restPause.getByLabel('Segment 2 Barbell Back Squat actual reps').fill('2');
  await restPause.getByRole('button', {name: 'Record Segment 2'}).click();
  await expect(restPause.getByText('Work', {exact: true})).toBeVisible({timeout: 5_000});
  await restPause.getByRole('button', {name: 'Record Segment 3'}).click();
  await expect(restPause.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);
  await restPause.getByRole('button', {name: 'Save set results'}).click();
  await restPause.getByLabel('Segment 2 Barbell Back Squat actual reps').fill('3');
  await restPause.getByRole('button', {name: 'Save changes'}).nth(1).click();
  await expect(restPause.getByLabel('Segment 2 Barbell Back Squat actual reps')).toHaveValue('3');
  await expect(restPause.getByRole('button', {name: /set note|protocol note/i})).toHaveCount(0);

  const ladder = page.getByTestId('protocol-block-block_8');
  await ladder.getByRole('button', {name: 'Start Block'}).click();
  await ladder.getByRole('button', {name: 'Record performance details'}).click();
  await ladder.getByLabel('Step 1 outcome').selectOption('Missed');
  await ladder.getByLabel('Step 1 Kettlebell Swing actual reps').fill('1');
  await ladder.getByRole('button', {name: 'Save Step 1'}).click();

  await activeAutomatic.getByRole('button', {name: 'Start Block'}).click();
  await expect(activeAutomatic.getByText('Work', {exact: true})).toBeVisible();

  await page.getByRole('button', {name: 'Finish Workout'}).click();
  await expect(page.getByText(/workout sections? (?:is|are) unfinished/)).toBeVisible();
  await expect(page.getByText(/Recorded work and performance details will be preserved/)).toBeVisible();
  await page.getByLabel('Session RPE').selectOption('7');
  await page.getByLabel('Workout notes').fill('Acceptance notes preserved.');
  await page.getByRole('button', {name: 'Finish and mark unfinished work skipped'}).click();
  await expect.poll(readStructuredWorkoutStatus).toBe('Completed');
  await expect(page.getByTestId('workout-status-pill')).toHaveText('Completed');
  await expect(page.getByTestId('workout-completion-confirmation')).toContainText('Session RPE: 7');
  await expect(page.getByTestId('workout-completion-confirmation')).toContainText('Acceptance notes preserved.');
  await expect(page.getByRole('button', {name: 'Finish Workout'})).toHaveCount(0);
  await page.getByRole('button', {name: 'View in History'}).click();
  await expect(page).toHaveURL(/\/history\?workoutId=local_protocol_workout_/);
  await expect(page.getByText('Workout Performance Detail', {exact: true})).toBeVisible();
  await expect(page.getByTestId('structured-history-results')).toBeVisible();
  await expect(page.locator('#history-section-warmup-plan')).toContainText('Prepare shoulders, hips, and trunk.');
  await expect(page.locator('#history-section-cooldown-plan')).toContainText('Walk and breathe until settled.');
  await expect(page.getByText(/Rounds recorded: 4/)).toBeVisible();
  await expect(page.getByText('Finished early', {exact: true}).first()).toBeVisible();
  const missedStep = page.getByText('Step 1: Didn’t go as planned', {exact: true}).locator('..');
  await expect(missedStep).toContainText('Kettlebell Swing: 1 rep');
  await expect(page.getByText('Step 2: Skipped', {exact: true})).toBeVisible();
  await expect(page.getByText(/adjusted result/).first()).toBeVisible();
  await expect(page.getByText('Block note: Fixed rounds block note shown in History.', {exact: true})).toBeVisible();
  await expect(page.getByText(/Pending/, {exact: true})).toHaveCount(0);
  await expect(page.getByText(/AsPrescribed|EarlyPartial|CancelledReset|Exception/, {exact: true})).toHaveCount(0);
  await expect(page.getByTestId('structured-history-results')).not.toContainText(/position \d+/i);
  await expect(page.getByTestId('structured-history-results')).not.toContainText(/exercise \d+:/i);
  await mkdir('artifacts/browser', {recursive: true});
  await page.screenshot({path: 'artifacts/browser/structured-protocol-history.png', fullPage: true});
  expect(browserFailures, browserFailures.join('\n')).toEqual([]);
});

test('owner loader atomically inserts the schema-4 production acceptance payload and preserves schema-3', async ({page}) => {
  test.setTimeout(240_000);
  await monitorBrowser(page);
  await page.setViewportSize({width: 1100, height: 900});
  await page.goto('/login');
  await page.getByTestId('local-sign-in').click();
  await expect(page.getByRole('navigation', {name: 'Primary navigation'})).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', {name: /Developer & Admin Tools/}).click();

  const input = page.getByTestId('test-workout-json');
  const status = page.getByTestId('test-workout-loader-status');
  await input.fill(productionAcceptancePayload);
  await page.getByTestId('validate-test-workout').click();
  await expect(status).toHaveText('Validation passed: 3 exercises, 3 sets, 11 atomic writes.');
  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText('Test workout created successfully. Workout ID:');
  const schema4WorkoutId = (await status.textContent())?.match(/Workout ID: ([a-zA-Z0-9_-]+)/)?.[1];
  expect(schema4WorkoutId).toBeTruthy();

  const cleanupCard = page.getByRole('article').filter({hasText: 'Issue 9 Production Acceptance'});
  await expect(cleanupCard).toContainText('3 exercises');
  await expect(cleanupCard).toContainText('3 sets');
  await expect(cleanupCard).toContainText('0 attempts');
  await expect(cleanupCard).toContainText('1 receipts');

  const stored = await readImportedWorkout(schema4WorkoutId!);
  expect(stored.root?.schemaVersion).toBe('4.0');
  expect(stored.root?.isTestWorkout).toBe(true);
  expect(stored.root?.workoutStatus).toBe('Planned');
  expect(stored.blocks).toHaveLength(3);
  expect(stored.blocks[0].protocol).toEqual(JSON.parse(productionAcceptancePayload).blocks[0].protocol);
  expect(stored.blocks[1].protocol).toEqual(JSON.parse(productionAcceptancePayload).blocks[1].protocol);
  expect(stored.nested).toHaveLength(3);
  expect(stored.nested[2].sets[0].protocol).toEqual(JSON.parse(productionAcceptancePayload).blocks[2].exercises[0].setProtocols[0].protocol);
  expect(stored.nested[2].sets[0].lifecycleState).toBe('NotStarted');
  expect(stored.nested[2].sets[0].currentAttemptId).toBeNull();
  expect(stored.nested[2].sets[0].result).toBeNull();
  expect(stored.legacyExerciseCount).toBe(0);
  expect(stored.receipts).toHaveLength(1);
  expect(stored.receipts[0].workoutSchemaVersion).toBe('4.0');

  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText(`Existing marked test workout found successfully. Workout ID: ${schema4WorkoutId}`);

  const conflicting = JSON.parse(productionAcceptancePayload);
  conflicting.workoutName = 'Issue 9 Production Acceptance - changed';
  await input.fill(JSON.stringify(conflicting));
  await page.getByTestId('validate-test-workout').click();
  await expect(status).toHaveText('Validation passed: 3 exercises, 3 sets, 11 atomic writes.');
  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText('Idempotency Conflict');

  const nonTestRequestId = 'issue9_non_test_receipt_reject';
  await seedNonTestImportReceipt(nonTestRequestId, 'unmarked_import_for_receipt_test', String(stored.receipts[0].payloadHash));
  const nonTestRetry = JSON.parse(productionAcceptancePayload);
  nonTestRetry.importRequestId = nonTestRequestId;
  await input.fill(JSON.stringify(nonTestRetry));
  await page.getByTestId('validate-test-workout').click();
  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText('belongs to a workout that is not explicitly marked as a test workout');

  await page.getByRole('button', {name: 'Load valid example'}).click();
  await page.getByTestId('validate-test-workout').click();
  await expect(status).toContainText('Validation passed:');
  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText('Test workout created successfully. Workout ID:');
  const schema3WorkoutId = (await status.textContent())?.match(/Workout ID: ([a-zA-Z0-9_-]+)/)?.[1];
  expect(schema3WorkoutId).toBeTruthy();
  const legacyStored = await readImportedWorkout(schema3WorkoutId!);
  expect(legacyStored.root?.schemaVersion).toBe('3.0');
  expect(legacyStored.root?.isTestWorkout).toBe(true);
  expect(legacyStored.legacyExerciseCount).toBeGreaterThan(0);
  await page.getByTestId('insert-test-workout').click();
  await expect(status).toContainText(`Existing marked test workout found successfully. Workout ID: ${schema3WorkoutId}`);

  await page.goto('/today');
  await page.locator('#workout-chooser-empty').selectOption(schema4WorkoutId!);
  await expect(page.getByText('Issue 9 Production Acceptance', {exact: true})).toBeVisible();
  await expect(page.getByText(/seconds reps/i)).toHaveCount(0);
  await page.getByRole('button', {name: 'Start Workout'}).click();
  const workRecovery = page.getByTestId('protocol-block-block_1');
  await workRecovery.getByRole('button', {name: 'Start Block'}).click();
  await expect(workRecovery.getByText('Work', {exact: true})).toBeVisible();
  await workRecovery.getByRole('button', {name: 'Cancel block'}).click();
  await expect(workRecovery).toContainText('Block cancelled');
  const cluster = page.getByTestId('set-protocol-set_1');
  await cluster.getByRole('button', {name: 'Start cluster set'}).click();
  await expect(cluster.getByText('Work', {exact: true})).toBeVisible();
  await expect.poll(async () => (await readImportedWorkout(schema4WorkoutId!)).attempts.length).toBe(2);
  const executed = await readImportedWorkout(schema4WorkoutId!);
  expect(executed.attempts.map(attempt => attempt.state).sort()).toEqual(['CancelledReset', 'Running']);

  await page.goto('/settings');
  await page.getByRole('button', {name: /Developer & Admin Tools/}).click();
  const executedCleanupCard = page.getByRole('article').filter({hasText: 'Issue 9 Production Acceptance'});
  await expect(executedCleanupCard).toContainText('2 attempts');
  await page.getByTestId(`preview-delete-test-workout-${schema4WorkoutId}`).click();
  const confirmation = page.getByTestId(`delete-test-workout-confirmation-${schema4WorkoutId}`);
  await expect(confirmation).toContainText('2 attempts');
  await page.getByTestId(`confirm-delete-test-workout-${schema4WorkoutId}`).click();
  await expect(page.getByText(`Deleted test workout ${schema4WorkoutId} and 12 owned records; verification passed.`, {exact: true})).toBeVisible();
  await expect(executedCleanupCard).toHaveCount(0);
  const cleanedSchema4 = await readImportedWorkout(schema4WorkoutId!);
  expect(cleanedSchema4.root).toBeUndefined();
  expect(cleanedSchema4.blocks).toHaveLength(0);
  expect(cleanedSchema4.nested).toHaveLength(0);
  expect(cleanedSchema4.legacyExerciseCount).toBe(0);
  expect(cleanedSchema4.attempts).toHaveLength(0);
  expect(cleanedSchema4.receipts).toHaveLength(0);
  await mkdir('artifacts/browser', {recursive: true});
  await page.screenshot({path: 'artifacts/browser/schema4-test-workout-attempt-cleanup.png', fullPage: true});

  const schema3CleanupCard = page.getByRole('article').filter({hasText: schema3WorkoutId!});
  await expect(schema3CleanupCard).toContainText('0 attempts');
  await page.getByTestId(`preview-delete-test-workout-${schema3WorkoutId}`).click();
  await page.getByTestId(`confirm-delete-test-workout-${schema3WorkoutId}`).click();
  await expect(schema3CleanupCard).toHaveCount(0);
  const cleanedSchema3 = await readImportedWorkout(schema3WorkoutId!);
  expect(cleanedSchema3.root).toBeUndefined();
  expect(cleanedSchema3.legacyExerciseCount).toBe(0);
  expect(cleanedSchema3.attempts).toHaveLength(0);
  expect(cleanedSchema3.receipts).toHaveLength(0);

  await mkdir('artifacts/browser', {recursive: true});
  await page.screenshot({path: 'artifacts/browser/schema4-test-workout-loader.png', fullPage: true});
  expect(browserFailures, browserFailures.join('\n')).toEqual([]);
});
