import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

import {buildInfoFromEnvironment} from '../../scripts/build-info';
import {validateProductionReleaseControls} from '../../scripts/validate-production-release-controls';

const sha = '0123456789abcdef0123456789abcdef01234567';

test('production build identity is absent locally and exact when fully configured', () => {
  assert.equal(buildInfoFromEnvironment({}), null);
  assert.deepEqual(buildInfoFromEnvironment({
    STRENGTH_AI_BUILD_SHA: sha,
    STRENGTH_AI_BUILD_RUN_ID: '12345',
    STRENGTH_AI_BUILD_RUN_ATTEMPT: '2',
  }), {
    schemaVersion: 1,
    gitSha: sha,
    workflowRunId: '12345',
    workflowRunAttempt: '2',
  });
  assert.throws(() => buildInfoFromEnvironment({STRENGTH_AI_BUILD_SHA: sha}), /partially configured/);
  assert.throws(() => buildInfoFromEnvironment({
    STRENGTH_AI_BUILD_SHA: 'short',
    STRENGTH_AI_BUILD_RUN_ID: '1',
    STRENGTH_AI_BUILD_RUN_ATTEMPT: '1',
  }), /full 40-character/);
});

test('live Hosting smoke verifies identity and app shell with bounded retry', async () => {
  const {verifyLiveHosting} = await import('../../scripts/verify-live-hosting.mjs');
  let markerAttempts = 0;
  const fetchImpl = async (url: URL) => {
    if (url.pathname.endsWith('/build-info.json')) {
      markerAttempts += 1;
      return new Response(JSON.stringify({
        schemaVersion: 1,
        gitSha: markerAttempts === 1 ? 'f'.repeat(40) : sha,
        workflowRunId: '77',
        workflowRunAttempt: '1',
      }), {headers: {'content-type': 'application/json'}});
    }
    return new Response('<!doctype html><div id="root"></div>', {headers: {'content-type': 'text/html'}});
  };
  const report = await verifyLiveHosting({
    url: 'https://example.test',
    gitSha: sha,
    workflowRunId: '77',
    workflowRunAttempt: '1',
    attempts: 2,
    delayMs: 0,
    timeoutMs: 1000,
  }, {fetchImpl, sleep: async () => undefined});
  assert.equal(report.status, 'success');
  assert.equal(report.attempts, 2);
  assert.equal(report.gitSha, sha);
});

test('live Hosting smoke rejects a stale marker after the bounded attempts', async () => {
  const {verifyLiveHosting} = await import('../../scripts/verify-live-hosting.mjs');
  await assert.rejects(() => verifyLiveHosting({
    url: 'https://example.test',
    gitSha: sha,
    workflowRunId: '77',
    workflowRunAttempt: '1',
    attempts: 2,
    delayMs: 0,
    timeoutMs: 1000,
  }, {
    fetchImpl: async () => new Response(JSON.stringify({
      schemaVersion: 1,
      gitSha: 'f'.repeat(40),
      workflowRunId: '77',
      workflowRunAttempt: '1',
    }), {headers: {'content-type': 'application/json'}}),
    sleep: async () => undefined,
  }), /failed after 2 attempts/);
});

test('live Hosting smoke rejects a matching marker when the app shell is unavailable', async () => {
  const {verifyLiveHosting} = await import('../../scripts/verify-live-hosting.mjs');
  await assert.rejects(() => verifyLiveHosting({
    url: 'https://example.test',
    gitSha: sha,
    workflowRunId: '77',
    workflowRunAttempt: '1',
    attempts: 1,
    delayMs: 0,
    timeoutMs: 1000,
  }, {
    fetchImpl: async (url: URL) => url.pathname.endsWith('/build-info.json')
      ? new Response(JSON.stringify({schemaVersion: 1, gitSha: sha, workflowRunId: '77', workflowRunAttempt: '1'}), {headers: {'content-type': 'application/json'}})
      : new Response('<!doctype html><p>maintenance</p>', {headers: {'content-type': 'text/html'}}),
    sleep: async () => undefined,
  }), /root mount point/);
});

test('revert-PR verifier accepts a single-boundary Git revert and rejects boundary crossing', async () => {
  const {verifyRevertPullRequest} = await import('../../scripts/verify-revert-pr.mjs');
  const baseSha = 'a'.repeat(40);
  const headSha = 'b'.repeat(40);
  const revertedSha = 'c'.repeat(40);
  const gitValues = new Map([
    [`merge-base ${baseSha} ${headSha}`, baseSha],
    [`show -s --format=%P ${headSha}`, baseSha],
    [`merge-base --is-ancestor ${revertedSha} ${baseSha}`, ''],
    [`show -s --format=%P ${revertedSha}`, 'd'.repeat(40)],
    [`show -s --format=%B ${headSha}`, `Revert release\n\nThis reverts commit ${revertedSha}.`],
    [`diff --name-only ${baseSha} ${headSha}`, 'components/AppShell.tsx\ndocs/app/current/DEPLOYMENT_AND_OPERATIONS.md'],
    [`diff-tree --no-commit-id --name-only -r ${revertedSha}`, 'components/AppShell.tsx\ndocs/app/current/DEPLOYMENT_AND_OPERATIONS.md'],
  ]);
  const runGit = (_root: string, ...args: string[]) => {
    const key = args.join(' ');
    if (!gitValues.has(key)) throw new Error(`Unexpected git call: ${key}`);
    return gitValues.get(key)!;
  };
  const report = verifyRevertPullRequest({root: '.', baseSha, headSha, revertedSha, boundary: 'hosting'}, runGit);
  assert.deepEqual(report.paths, ['components/AppShell.tsx', 'docs/app/current/DEPLOYMENT_AND_OPERATIONS.md']);

  gitValues.set(`diff --name-only ${baseSha} ${headSha}`, 'components/AppShell.tsx\nfunctions/src/index.ts');
  gitValues.set(`diff-tree --no-commit-id --name-only -r ${revertedSha}`, 'components/AppShell.tsx\nfunctions/src/index.ts');
  assert.throws(
    () => verifyRevertPullRequest({root: '.', baseSha, headSha, revertedSha, boundary: 'hosting'}, runGit),
    /crosses the selected hosting boundary/,
  );
});

test('revert-PR verifier passes a rehearsed real Git revert branch', async () => {
  const {verifyRevertPullRequest} = await import('../../scripts/verify-revert-pr.mjs');
  const root = mkdtempSync(join(tmpdir(), 'strength-ai-revert-rehearsal-'));
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
  try {
    git('init', '--initial-branch=main');
    git('config', 'user.name', 'Strength AI Test');
    git('config', 'user.email', 'strength-ai-test@example.invalid');
    mkdirSync(join(root, 'components'));
    writeFileSync(join(root, 'components', 'AppShell.tsx'), 'export const version = 1;\n');
    git('add', 'components/AppShell.tsx');
    git('commit', '-m', 'Initial Hosting state');

    writeFileSync(join(root, 'components', 'AppShell.tsx'), 'export const version = 2;\n');
    git('add', 'components/AppShell.tsx');
    git('commit', '-m', 'Release Hosting change');
    const revertedSha = git('rev-parse', 'HEAD');
    const baseSha = revertedSha;
    git('revert', '--no-edit', revertedSha);
    const headSha = git('rev-parse', 'HEAD');

    const report = verifyRevertPullRequest({root, baseSha, headSha, revertedSha, boundary: 'hosting'});
    assert.equal(report.status, 'success');
    assert.deepEqual(report.paths, ['components/AppShell.tsx']);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('checked repository production release controls remain mutually compatible', () => {
  assert.doesNotThrow(() => validateProductionReleaseControls());
});
