import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const shaPattern = /^[0-9a-f]{40}$/;
const positiveIntegerPattern = /^[1-9][0-9]*$/;

function requireValue(value, label, pattern) {
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new Error(`${label} is invalid.`);
  }
  return value;
}

export function validateBuildInfo(value, expected) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Live build identity is not a JSON object.');
  }
  const allowed = ['schemaVersion', 'gitSha', 'workflowRunId', 'workflowRunAttempt'];
  const keys = Object.keys(value).sort();
  if (JSON.stringify(keys) !== JSON.stringify([...allowed].sort())) {
    throw new Error(`Live build identity fields are invalid: ${keys.join(', ')}.`);
  }
  if (value.schemaVersion !== 1) throw new Error('Live build identity schema version is not 1.');
  requireValue(value.gitSha, 'Live build SHA', shaPattern);
  requireValue(value.workflowRunId, 'Live workflow run ID', positiveIntegerPattern);
  requireValue(value.workflowRunAttempt, 'Live workflow run attempt', positiveIntegerPattern);
  for (const key of ['gitSha', 'workflowRunId', 'workflowRunAttempt']) {
    if (value[key] !== expected[key]) {
      throw new Error(`Live ${key} ${value[key]} does not match expected ${expected[key]}.`);
    }
  }
  return value;
}

function normalizedBaseUrl(rawUrl) {
  const value = new URL(rawUrl);
  if (value.protocol !== 'https:' || value.username || value.password || value.search || value.hash) {
    throw new Error('Hosting URL must be a credential-free HTTPS origin or path.');
  }
  value.pathname = value.pathname.replace(/\/+$/, '');
  return value;
}

async function checkedFetch(url, expectedContentType, timeoutMs, fetchImpl) {
  const response = await fetchImpl(url, {
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`${url.pathname} returned HTTP ${response.status}.`);
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes(expectedContentType)) {
    throw new Error(`${url.pathname} returned unexpected content type ${contentType || 'missing'}.`);
  }
  return response;
}

export async function verifyLiveHosting(options, dependencies = {}) {
  const fetchImpl = dependencies.fetchImpl ?? fetch;
  const sleep = dependencies.sleep ?? (milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)));
  const baseUrl = normalizedBaseUrl(options.url);
  const expected = {
    gitSha: requireValue(options.gitSha, 'Expected build SHA', shaPattern),
    workflowRunId: requireValue(options.workflowRunId, 'Expected workflow run ID', positiveIntegerPattern),
    workflowRunAttempt: requireValue(options.workflowRunAttempt, 'Expected workflow run attempt', positiveIntegerPattern),
  };
  const attempts = Number(options.attempts ?? 6);
  const delayMs = Number(options.delayMs ?? 5000);
  const timeoutMs = Number(options.timeoutMs ?? 10000);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 12) throw new Error('Attempts must be between 1 and 12.');
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 30000) throw new Error('Retry delay is invalid.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new Error('Request timeout is invalid.');

  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const markerUrl = new URL('build-info.json', `${baseUrl.toString()}/`);
      markerUrl.searchParams.set('run', expected.workflowRunId);
      markerUrl.searchParams.set('attempt', expected.workflowRunAttempt);
      markerUrl.searchParams.set('check', String(attempt));
      const markerResponse = await checkedFetch(markerUrl, 'application/json', timeoutMs, fetchImpl);
      const buildInfo = validateBuildInfo(await markerResponse.json(), expected);

      const shellUrl = new URL(baseUrl);
      shellUrl.searchParams.set('deployment-check', `${expected.workflowRunId}-${attempt}`);
      const shellResponse = await checkedFetch(shellUrl, 'text/html', timeoutMs, fetchImpl);
      const shell = await shellResponse.text();
      if (!/<div\s+id=["']root["']/.test(shell)) {
        throw new Error('Live Hosting app shell does not contain the root mount point.');
      }
      return {status: 'success', attempts: attempt, target: baseUrl.toString(), ...buildInfo};
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < attempts) await sleep(delayMs);
    }
  }
  throw new Error(`Hosting smoke verification failed after ${attempts} attempts: ${lastError?.message ?? 'unknown error'}`);
}

function parseArguments(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || value === undefined) throw new Error(`Invalid argument near ${key ?? 'end of command'}.`);
    options[key.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  return options;
}

async function runCli() {
  const options = parseArguments(process.argv.slice(2));
  const output = options.output;
  if (!output) throw new Error('--output is required.');
  try {
    const report = await verifyLiveHosting(options);
    await writeFile(output, `${JSON.stringify(report)}\n`, 'utf8');
    console.log(`Hosting smoke verified ${report.gitSha} at ${report.target} on attempt ${report.attempts}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await writeFile(output, `${JSON.stringify({status: 'failure', error: message})}\n`, 'utf8');
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runCli().catch(error => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
