import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

import {
  deployableFunctionExports,
  intendedProductionFunctions,
  productionFunctionWorkflows,
  validateProductionFunctionsBoundary,
  workflowFunctionBoundary,
} from '../../scripts/validate-production-functions-boundary';

const repositoryRoot = resolve(import.meta.dirname, '../..');

test('guarded workflows deploy every intended production Function and no others', () => {
  const expected = [...intendedProductionFunctions];
  assert.deepEqual(deployableFunctionExports().sort(), [...expected].sort());
  for (const workflow of productionFunctionWorkflows) {
    assert.deepEqual(workflowFunctionBoundary(workflow), expected);
  }
  assert.doesNotThrow(() => validateProductionFunctionsBoundary());
});

test('boundary validation fails when either guarded workflow omits a required Function', () => {
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'production-functions-boundary-'));
  try {
    const sourcePath = 'functions/src/index.ts';
    mkdirSync(dirname(resolve(fixtureRoot, sourcePath)), { recursive: true });
    cpSync(resolve(repositoryRoot, sourcePath), resolve(fixtureRoot, sourcePath));

    for (const workflow of productionFunctionWorkflows) {
      mkdirSync(dirname(resolve(fixtureRoot, workflow)), { recursive: true });
      cpSync(resolve(repositoryRoot, workflow), resolve(fixtureRoot, workflow));
    }

    for (const omittedWorkflow of productionFunctionWorkflows) {
      const omittedPath = resolve(fixtureRoot, omittedWorkflow);
      const originalSource = readFileSync(omittedPath, 'utf8');
      writeFileSync(
        omittedPath,
        originalSource.replace(',functions:finishStructuredWorkout', ''),
      );

      assert.throws(
        () => validateProductionFunctionsBoundary(fixtureRoot),
        error => error instanceof Error
          && error.message.includes(`${omittedWorkflow} Functions boundary mismatch`),
      );
      writeFileSync(omittedPath, originalSource);
    }
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
