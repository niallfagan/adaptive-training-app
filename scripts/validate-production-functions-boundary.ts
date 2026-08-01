import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const intendedProductionFunctions = [
  'coachingApi',
  'startStructuredWorkout',
  'controlStructuredProtocol',
  'saveStructuredExerciseNotes',
  'finishStructuredWorkout',
] as const;

export const productionFunctionWorkflows = [
  '.github/workflows/deploy-functions-production.yml',
  '.github/workflows/deploy-full-release-production.yml',
] as const;

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function assertExact(label: string, actual: readonly string[], expected: readonly string[]): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(`${label} mismatch. Expected ${expectedJson}; received ${actualJson}.`);
  }
}

function assertSameMembers(label: string, actual: readonly string[], expected: readonly string[]): void {
  if (new Set(actual).size !== actual.length) {
    throw new Error(`${label} contains duplicate names: ${JSON.stringify(actual)}.`);
  }
  assertExact(label, [...actual].sort(), [...expected].sort());
}

export function deployableFunctionExports(root = repositoryRoot): string[] {
  const source = readFileSync(resolve(root, 'functions/src/index.ts'), 'utf8');
  return [...source.matchAll(/export\s+const\s+([A-Za-z][A-Za-z0-9_]*)\s*=\s*(?:onCall|onRequest)\s*\(/g)]
    .map(match => match[1]);
}

export function workflowFunctionBoundary(workflow: string, root = repositoryRoot): string[] {
  const source = readFileSync(resolve(root, workflow), 'utf8');
  const values = [...source.matchAll(/^\s*firebase_only:\s*([^#\r\n]+?)\s*$/gm)]
    .map(match => match[1].trim().replace(/^['"]|['"]$/g, ''))
    .filter(value => value.startsWith('functions:'));

  if (values.length !== 1) {
    throw new Error(`${workflow} must contain exactly one Functions firebase_only boundary; found ${values.length}.`);
  }

  const targets = values[0].split(',').map(target => target.trim());
  for (const target of targets) {
    if (!/^functions:[A-Za-z][A-Za-z0-9_]*$/.test(target)) {
      throw new Error(`${workflow} contains an invalid Functions target: ${target}.`);
    }
  }
  return targets.map(target => target.slice('functions:'.length));
}

export function validateProductionFunctionsBoundary(root = repositoryRoot): void {
  const expected = [...intendedProductionFunctions];
  assertSameMembers('Deployable production exports', deployableFunctionExports(root), expected);

  for (const workflow of productionFunctionWorkflows) {
    assertExact(`${workflow} Functions boundary`, workflowFunctionBoundary(workflow, root), expected);
  }

  const action = readFileSync(resolve(root, '.github/actions/deploy-production/action.yml'), 'utf8');
  const expectedCommand = 'run: firebase deploy --project "${{ inputs.project_id }}" --only "${{ inputs.firebase_only }}"';
  if (!action.includes(expectedCommand)) {
    throw new Error('The guarded deployment action must pass firebase_only verbatim to firebase deploy --only.');
  }
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  validateProductionFunctionsBoundary();
  const boundary = intendedProductionFunctions.map(name => `functions:${name}`).join(',');
  console.log(`Production Functions boundary validated: ${boundary}`);
}
