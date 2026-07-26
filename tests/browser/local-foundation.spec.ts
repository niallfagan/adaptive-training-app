import {mkdir, writeFile} from 'node:fs/promises';
import {expect, test} from '@playwright/test';

const allowedHosts = new Set(['127.0.0.1', 'localhost']);
let browserFailures: string[] = [];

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

test('synthetic athlete can inspect and operate the seeded workout', async ({page}) => {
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
  page.on('requestfailed', (request) => browserFailures.push(`requestfailed: ${request.method()} ${request.url()} (${request.failure()?.errorText})`));

  await page.goto('/login');
  await expect(page.getByTestId('local-isolation-banner')).toContainText('Production-isolated');
  await page.getByTestId('local-sign-in').click();

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', {name: 'Local Foundation Strength Session'})).toBeVisible();
  await expect(page.getByTestId('test-workout-indicator')).toHaveText('TEST');
  await expect(page.getByText('Barbell Back Squat', {exact: true})).toBeVisible();
  await expect(page.getByText('Status: Planned')).toBeVisible();

  await page.getByRole('button', {name: 'Start Workout'}).click();
  await expect(page.getByText('Workout in progress')).toBeVisible();
  await expect(page.getByText('Status: In Progress')).toBeVisible();

  await page.getByRole('link', {name: 'History'}).first().click();
  await expect(page).toHaveURL(/\/history$/);
  await page.getByRole('link', {name: 'Today'}).first().click();
  await expect(page.getByText('Workout in progress')).toBeVisible();

  await mkdir('artifacts/browser', {recursive: true});
  await page.screenshot({path: 'artifacts/browser/phase-1-local-workout.png', fullPage: true});
  expect(browserFailures, browserFailures.join('\n')).toEqual([]);
});
