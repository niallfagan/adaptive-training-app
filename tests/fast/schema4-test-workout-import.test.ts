import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

import {
  buildSchema4BlockDocument,
  buildSchema4ExerciseDocument,
  buildSchema4ImportReceiptDocument,
  buildSchema4SetDocument,
  buildSchema4WorkoutDocument,
  countSchema4PersistenceOperations,
  schema4BlockId,
  schema4ExerciseId,
  schema4SetId,
  type Schema4MappedPlan,
} from '../../shared/schema4Workout';
import {validateWorkoutImportPayloadCore} from '../../shared/workoutImportValidation';
import {createTestWorkoutExamplePayload} from '../../src/utils/testWorkoutExample';

const exactPayload = JSON.parse(readFileSync(
  new URL('../fixtures/issue9-production-acceptance.schema4.json', import.meta.url),
  'utf8',
));
const catalog = [
  {exerciseId: 'EX0001', exerciseName: 'Barbell Back Squat', active: true},
  {exerciseId: 'EX0323', exerciseName: 'Jumping Jack', active: true},
];
const location = {
  trainingLocationId: 'local_test_location',
  trainingLocationNameSnapshot: 'Local Test Location',
  equipmentIdsSnapshot: [],
  loadCapabilitiesSnapshot: {
    dumbbells: {minLb: null, maxLb: null, incrementLb: null},
    kettlebells: {weightsKg: []},
    weightPlates: {smallestPlateLb: null, largestPlateLb: null},
  },
};

function mappedExactPlan(): Schema4MappedPlan {
  const result = validateWorkoutImportPayloadCore(exactPayload, catalog);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.mappedPayload?.kind, 'schema4');
  return result.mappedPayload as Schema4MappedPlan;
}

test('literal production payload maps to the exact 3/3/11 schema-4 write plan', () => {
  const plan = mappedExactPlan();
  assert.deepEqual(countSchema4PersistenceOperations(plan), {blocks: 3, exercises: 3, sets: 3, total: 11});
  assert.equal(plan.blocks[0].protocol?.kind, 'WorkRecovery');
  assert.equal(plan.blocks[0].exercises[0].exerciseId, 'EX0323');
  assert.equal(plan.blocks[0].exercises[0].exerciseNameSnapshot, 'Jumping Jack');
  assert.deepEqual(plan.blocks[0].protocol, exactPayload.blocks[0].protocol);
  assert.deepEqual(plan.blocks[1].protocol, exactPayload.blocks[1].protocol);
  assert.deepEqual(plan.blocks[2].exercises[0].setPrescriptions[0].protocol, exactPayload.blocks[2].exercises[0].setProtocols[0].protocol);
});

test('shared schema-4 builders preserve backend initialization and protected marker ownership', () => {
  const plan = mappedExactPlan();
  const timestamp = () => '<server-timestamp>';
  const root = buildSchema4WorkoutDocument({plan, workoutId: 'workout_1', readinessId: null, location, timestamp, isTestWorkout: true});
  assert.equal(root.schemaVersion, '4.0');
  assert.equal(root.workoutStatus, 'Planned');
  assert.equal(root.planVersion, 1);
  assert.equal(root.activeProtocolClaim, null);
  assert.equal(root.isTestWorkout, true);

  const unmarkedRoot = buildSchema4WorkoutDocument({plan, workoutId: 'workout_2', readinessId: null, location, timestamp});
  assert.equal('isTestWorkout' in unmarkedRoot, false);

  const block = buildSchema4BlockDocument(plan.blocks[0], timestamp);
  assert.deepEqual(block.protocol, exactPayload.blocks[0].protocol);
  assert.equal(block.lifecycleState, 'NotStarted');
  assert.equal(block.currentAttemptId, null);
  assert.equal(block.result, null);

  const exercise = plan.blocks[2].exercises[0];
  const exerciseDocument = buildSchema4ExerciseDocument(exercise, timestamp);
  assert.equal(exerciseDocument.exerciseId, 'EX0001');
  assert.equal(exerciseDocument.exerciseNameSnapshot, 'Barbell Back Squat');
  const set = buildSchema4SetDocument(exercise, 1, timestamp);
  assert.deepEqual(set.protocol, exactPayload.blocks[2].exercises[0].setProtocols[0].protocol);
  assert.equal(set.lifecycleState, 'NotStarted');
  assert.equal(set.currentAttemptId, null);
  assert.equal(set.result, null);
  assert.equal(set.unitStatus, 'Unrecorded');
  assert.equal(set.actualReps, null);

  assert.equal(schema4BlockId(plan.blocks[2]), 'block_3');
  assert.equal(schema4ExerciseId(exercise), 'ex_EX0001_1');
  assert.equal(schema4SetId(1), 'set_1');
  const receipt = buildSchema4ImportReceiptDocument({importRequestId: plan.importRequestId, workoutId: 'workout_1', payloadHash: 'a'.repeat(64), timestamp});
  assert.equal(receipt.workoutSchemaVersion, '4.0');
});

test('public payloads cannot provide the protected test marker', () => {
  const payloadWithMarker = structuredClone(exactPayload);
  payloadWithMarker.isTestWorkout = true;
  const result = validateWorkoutImportPayloadCore(payloadWithMarker, catalog);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.path === 'isTestWorkout'));
});

test('schema-3 mapped plans receive an explicit authoritative discriminant', () => {
  const raw = JSON.parse(createTestWorkoutExamplePayload(new Date(2026, 7, 1, 12, 0, 0)));
  const result = validateWorkoutImportPayloadCore(raw, catalog);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.mappedPayload?.kind, 'schema3');
  assert.equal(result.mappedPayload?.schemaVersion, '3.0');
  assert.ok(result.mappedPayload?.kind === 'schema3' && result.mappedPayload.exercises.length > 0);
});

test('both schema validators reject plans above the 500-operation limit', () => {
  const schema4 = structuredClone(exactPayload);
  schema4.blocks = Array.from({length: 5}, (_, index) => ({
    ...structuredClone(exactPayload.blocks[2]),
    blockOrder: index + 1,
    blockLabel: String.fromCharCode(65 + index),
    exercises: [{
      ...structuredClone(exactPayload.blocks[2].exercises[0]),
      targetSets: 100,
      setProtocols: [],
    }],
  }));
  const schema4Result = validateWorkoutImportPayloadCore(schema4, catalog);
  assert.equal(schema4Result.valid, false);
  assert.ok(schema4Result.errors.some(error => /exceeds the transaction limit of 500/.test(error.message)));

  const schema3 = JSON.parse(createTestWorkoutExamplePayload(new Date(2026, 7, 1, 12, 0, 0)));
  schema3.blocks = Array.from({length: 5}, (_, index) => ({
    ...structuredClone(schema3.blocks[0]),
    blockOrder: index + 1,
    blockLabel: String.fromCharCode(65 + index),
    exercises: [{
      ...structuredClone(schema3.blocks[0].exercises[0]),
      exerciseOrderInBlock: 1,
      targetSets: 100,
    }],
  }));
  const schema3Result = validateWorkoutImportPayloadCore(schema3, catalog);
  assert.equal(schema3Result.valid, false);
  assert.ok(schema3Result.errors.some(error => /exceeds the 500 limit/.test(error.message)));
});
