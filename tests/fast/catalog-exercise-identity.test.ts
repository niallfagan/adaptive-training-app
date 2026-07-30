import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertCatalogExerciseIdentity,
  resolveCatalogExerciseIdentity,
} from '../../scripts/local/catalog-exercise-identity';

test('a valid current canonical exercise pair passes', () => {
  assert.deepEqual(
    assertCatalogExerciseIdentity({
      exerciseId: 'EX0001',
      exerciseNameSnapshot: 'Barbell Back Squat',
    }),
    {
      exerciseId: 'EX0001',
      exerciseNameSnapshot: 'Barbell Back Squat',
    },
  );
});

test('an unknown exercise ID fails', () => {
  assert.throws(
    () => resolveCatalogExerciseIdentity('LOCAL_UNKNOWN'),
    /Unknown active canonical exercise ID "LOCAL_UNKNOWN"/,
  );
});

test('a mismatched exercise name fails', () => {
  assert.throws(
    () => assertCatalogExerciseIdentity({
      exerciseId: 'EX0014',
      exerciseNameSnapshot: 'Chest-Supported Dumbbell Row',
    }),
    /Exercise name mismatch for "EX0014"/,
  );
});

test('the corrected baseline fixture identities resolve from the current catalog', () => {
  assert.deepEqual(
    resolveCatalogExerciseIdentity('EX0014'),
    {
      exerciseId: 'EX0014',
      exerciseNameSnapshot: 'Dumbbell Incline Bench Press',
    },
  );
  assert.deepEqual(
    resolveCatalogExerciseIdentity('EX0017'),
    {
      exerciseId: 'EX0017',
      exerciseNameSnapshot: 'Chest-Supported Dumbbell Row',
    },
  );
});
