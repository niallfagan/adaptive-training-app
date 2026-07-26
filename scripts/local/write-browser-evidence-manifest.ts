import {readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {isUploadedEvidencePath} from './browser-evidence';

type Outcome = 'passed' | 'failed' | 'not_run' | 'unknown';

async function readJson<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

async function filesUnder(directory: string): Promise<string[]> {
  try {
    const entries = await readdir(directory, {withFileTypes: true});
    const files = await Promise.all(entries.map(async (entry) => {
      const target = path.join(directory, entry.name);
      return entry.isDirectory() ? filesUnder(target) : [target];
    }));
    return files.flat().sort();
  } catch {
    return [];
  }
}

const evidenceDirectory = 'artifacts/browser-evidence';
const runSummary = await readJson<{
  browserTestOutcome: Outcome;
  requiredEmulatorsInitialized: boolean;
  teardownCompleted: boolean;
}>(`${evidenceDirectory}/run-summary.json`);
const monitoring = await readJson<{
  outcome: Outcome;
  categories: Record<string, number>;
  failures: string[];
}>(`${evidenceDirectory}/browser-monitoring.json`);
const isolationOutcome = ({success: 'passed', failure: 'failed', skipped: 'not_run'}[process.env.ISOLATION_OUTCOME || ''] || process.env.ISOLATION_OUTCOME || 'unknown') as Outcome;
const repository = process.env.GITHUB_REPOSITORY || 'local';
const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
const runId = process.env.GITHUB_RUN_ID || 'local';
const runAttempt = process.env.GITHUB_RUN_ATTEMPT || 'local';
const artifactName = process.env.BROWSER_EVIDENCE_ARTIFACT || 'browser-evidence-local';

const manifest = {
  schemaVersion: 1,
  repository,
  pullRequestNumber: process.env.PR_NUMBER || null,
  testedCommitSha: process.env.TESTED_SHA || process.env.GITHUB_SHA || 'local',
  workflow: {
    name: process.env.GITHUB_WORKFLOW || 'local',
    runId,
    runAttempt,
    runUrl: runId === 'local' ? null : `${serverUrl}/${repository}/actions/runs/${runId}`,
  },
  artifact: {name: artifactName, retentionDays: 3},
  nodeRuntime: process.version,
  isolationTestOutcome: isolationOutcome,
  browserTestOutcome: runSummary?.browserTestOutcome || 'not_run',
  requiredEmulatorsInitialized: runSummary?.requiredEmulatorsInitialized ?? false,
  browserMonitoring: monitoring || {
    outcome: 'not_run',
    categories: {consoleErrors: null, pageErrors: null, failedRequests: null, nonLoopbackTraffic: null},
    failures: [],
  },
  teardownCompleted: runSummary?.teardownCompleted ?? false,
  evidenceFiles: [...(await Promise.all([
    filesUnder('artifacts/browser'),
    filesUnder('artifacts/browser-evidence'),
    filesUnder('playwright-report'),
    filesUnder('test-results'),
  ])).flat().filter((file) => !file.endsWith('evidence-manifest.json') && isUploadedEvidencePath(file)), `${evidenceDirectory}/evidence-manifest.json`].sort(),
  warning: 'This private temporary artifact may contain session-like synthetic browser material. Do not commit or republish it casually. It contains no approved production evidence.',
};

await writeFile(`${evidenceDirectory}/evidence-manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${evidenceDirectory}/evidence-manifest.json for ${manifest.testedCommitSha}.`);
