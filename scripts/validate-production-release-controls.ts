import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const permittedExternalActions = ['actions/', 'google-github-actions/auth@'] as const;

function requireCondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Production release control validation failed: ${message}`);
}

function workflowFiles(root: string): string[] {
  const githubRoot = resolve(root, '.github');
  const results: string[] = [];
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (['.yml', '.yaml'].includes(extname(entry.name))) results.push(path);
    }
  };
  visit(githubRoot);
  return results;
}

export function validateProductionReleaseControls(root = repositoryRoot): void {
  const vite = readFileSync(resolve(root, 'vite.config.ts'), 'utf8');
  requireCondition(vite.includes('buildInfoPlugin()'), 'Vite must emit the checked build identity.');
  requireCondition(/globIgnores:\s*\[\s*['"]build-info\.json['"]\s*\]/.test(vite), 'build-info.json must be excluded from the service-worker precache.');

  const firebase = JSON.parse(readFileSync(resolve(root, 'firebase.json'), 'utf8'));
  const markerHeaders = firebase.hosting?.headers?.find((entry: {source?: string}) => entry.source === '/build-info.json')?.headers ?? [];
  requireCondition(markerHeaders.some((header: {key?: string; value?: string}) =>
    header.key?.toLowerCase() === 'cache-control' && header.value?.includes('no-store')),
  'Firebase Hosting must serve build-info.json with Cache-Control: no-store.');

  for (const relativePath of ['scripts/build-info.ts', 'scripts/verify-live-hosting.mjs', 'scripts/verify-revert-pr.mjs']) {
    requireCondition(existsSync(resolve(root, relativePath)), `${relativePath} is missing.`);
  }

  const action = readFileSync(resolve(root, '.github/actions/deploy-production/action.yml'), 'utf8');
  for (const required of [
    'STRENGTH_AI_BUILD_SHA:',
    'STRENGTH_AI_BUILD_RUN_ID:',
    'STRENGTH_AI_BUILD_RUN_ATTEMPT:',
    'node scripts/verify-live-hosting.mjs',
    'SMOKE_OUTCOME: ${{ steps.smoke.outcome }}',
    'hosting-smoke-record.json',
    "'verification-failed'",
    'governed revert PR',
  ]) requireCondition(action.includes(required), `deployment action is missing ${required}.`);
  const auditScript = action.match(/node <<'NODE'\r?\n([\s\S]*?)\r?\n\s*NODE/)?.[1];
  requireCondition(auditScript, 'deployment audit JavaScript block is missing.');
  assertJavaScriptSyntax(auditScript, 'deployment audit JavaScript');

  const operations = readFileSync(resolve(root, 'docs/app/current/DEPLOYMENT_AND_OPERATIONS.md'), 'utf8');
  requireCondition(operations.includes('scripts/verify-revert-pr.mjs'), 'operations runbook must invoke the checked revert-PR verifier.');

  for (const file of workflowFiles(root)) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/^\s*-?\s*uses:\s*([^#\r\n]+?)\s*$/gm)) {
      const target = match[1].trim().replace(/^['"]|['"]$/g, '');
      if (target.startsWith('./')) continue;
      requireCondition(/@[0-9a-f]{40}$/.test(target), `${file} has a non-full-SHA action reference: ${target}.`);
      requireCondition(
        permittedExternalActions.some(prefix => target.startsWith(prefix)) || target.startsWith('niallfagan/'),
        `${file} references ${target}, which is outside the repository Actions allowlist.`,
      );
    }
  }
}

function assertJavaScriptSyntax(source: string, label: string): void {
  try {
    new Function(source);
  } catch (error) {
    throw new Error(`Production release control validation failed: ${label} is invalid: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  validateProductionReleaseControls();
  console.log('Production release controls validated.');
}
