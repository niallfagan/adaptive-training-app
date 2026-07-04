import {
  validateWorkoutImportPayloadCore,
  type CanonicalExercise
} from '../shared/workoutImportValidation';

const catalogue: CanonicalExercise[] = [
  {
    exerciseId: 'EX0001',
    exerciseName: 'Barbell Bench Press',
    active: true
  },
  {
    exerciseId: 'EX0002',
    exerciseName: 'Cable Row',
    active: true
  },
  {
    exerciseId: 'EX0147',
    exerciseName: '90/90 Hold',
    active: true
  }
];

const validPayload = {
  importRequestId: 'validator_regression_001',
  workoutName: 'Validator Regression Workout',
  workoutDate: '2026-07-04',
  workoutType: 'Strength',
  coachSummary: 'Exercise the shared validator.',
  warmupPlan: 'Brief progressive warm-up.',
  cooldownPlan: null,
  readinessId: '2026-07-04',
  source: 'Custom GPT',
  blocks: [
    {
      blockType: 'Straight',
      blockOrder: 1,
      blockLabel: 'A',
      exercises: [
        {
          exerciseId: 'EX0001',
          exerciseName: 'Barbell Bench Press',
          exerciseOrderInBlock: 1,
          targetSets: 3,
          targetReps: '5',
          targetLoadValue: 135,
          targetLoadUnit: 'lb',
          targetLoadType: 'Total Load',
          targetRPE: 7,
          recommendedRestSec: 150,
          displayedTechniqueCue: 'Stay tight.',
          sessionCoaching: 'Leave three reps in reserve.'
        }
      ]
    },
    {
      blockType: 'Straight',
      blockOrder: 2,
      blockLabel: 'B',
      exercises: [
        {
          exerciseId: 'EX0002',
          exerciseName: 'Cable Row',
          exerciseOrderInBlock: 1,
          targetSets: 2,
          targetReps: 10,
          targetLoadValue: 80,
          targetLoadUnit: 'lb',
          targetLoadType: 'Cable Stack',
          targetRPE: 7,
          recommendedRestSec: 75
        }
      ]
    }
  ]
};

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

console.log('=== SHARED WORKOUT IMPORT VALIDATOR TESTS ===');

const validResult = validateWorkoutImportPayloadCore(
  validPayload,
  catalogue
);

assert(validResult.valid, 'Valid payload should pass.');
assert(
  validResult.mappedPayload,
  'Valid payload should produce a mapped payload.'
);
assert(validResult.stats, 'Valid payload should produce stats.');
assert(
  validResult.stats.totalBlocks === 2,
  'Expected 2 blocks.'
);
assert(
  validResult.stats.totalExercises === 2,
  'Expected 2 exercises.'
);
assert(
  validResult.stats.totalSets === 5,
  'Expected 5 sets.'
);
assert(
  validResult.stats.totalOperations === 9,
  'Expected 9 total operations.'
);
assert(
  validResult.mappedPayload.exercises[0].exerciseId === 'EX0001',
  'Expected exact canonical exercise ID.'
);
assert(
  validResult.mappedPayload.exercises[0]
    .exerciseNameSnapshot === 'Barbell Bench Press',
  'Expected canonical exercise-name snapshot.'
);
assert(
  validResult.mappedPayload.exercises[0].sets[0]
    .actualReps === 5,
  'Exact integer reps should preload set actual reps.'
);
assert(
  validResult.mappedPayload.exercises[1].sets[0]
    .actualReps === 10,
  'Numeric reps should preload set actual reps.'
);

console.log('[PASS] Valid payload maps correctly.');

const unknownFieldResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      unexpectedField: true
    },
    catalogue
  );

assert(
  !unknownFieldResult.valid,
  'Unknown top-level field should fail.'
);
assert(
  unknownFieldResult.errors.some(
    error =>
      error.path === 'unexpectedField' &&
      error.message.includes('Unknown top-level field')
  ),
  'Unknown-field error should identify its path.'
);

console.log('[PASS] Unknown fields are rejected.');

const unknownExerciseResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_regression_002',
      blocks: [
        {
          ...validPayload.blocks[0],
          exercises: [
            {
              ...validPayload.blocks[0].exercises[0],
              exerciseId: 'EX9999',
              exerciseName: 'Imaginary Exercise'
            }
          ]
        }
      ]
    },
    catalogue
  );

assert(
  !unknownExerciseResult.valid,
  'Unknown exercise should fail.'
);
assert(
  unknownExerciseResult.errors.some(
    error =>
      error.path.endsWith('.exerciseId') &&
      error.message.includes('not found')
  ),
  'Unknown exercise error should identify exerciseId.'
);

console.log('[PASS] Unknown exercise IDs are rejected.');

const mismatchedPairResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_regression_003',
      blocks: [
        {
          ...validPayload.blocks[0],
          exercises: [
            {
              ...validPayload.blocks[0].exercises[0],
              exerciseId: 'EX0001',
              exerciseName: 'Cable Row'
            }
          ]
        }
      ]
    },
    catalogue
  );

assert(
  !mismatchedPairResult.valid,
  'Mismatched canonical pair should fail.'
);

console.log('[PASS] Canonical ID/name mismatches are rejected.');

const sequencingResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_regression_004',
      blocks: [
        {
          ...validPayload.blocks[0],
          blockOrder: 2
        }
      ]
    },
    catalogue
  );

assert(
  !sequencingResult.valid,
  'Non-sequential block order should fail.'
);

console.log('[PASS] Block sequencing is enforced.');

const malformedResult =
  validateWorkoutImportPayloadCore(
    null,
    catalogue
  );

assert(
  !malformedResult.valid,
  'Non-object payload should fail.'
);

console.log('[PASS] Malformed payloads are rejected.');

const timedExerciseResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_timed_exercise_001',
      workoutType: 'Mobility',
      blocks: [
        {
          blockType: 'Straight',
          blockOrder: 1,
          blockLabel: 'A',
          exercises: [
            {
              exerciseId: 'EX0147',
              exerciseName: '90/90 Hold',
              exerciseOrderInBlock: 1,
              targetSets: 2,
              targetReps: '45 sec',
              targetDurationSec: 45,
              targetLoadValue: null,
              targetLoadUnit: null,
              targetLoadType: null,
              targetRPE: 5,
              recommendedRestSec: 30
            }
          ]
        }
      ]
    },
    catalogue
  );

assert(
  timedExerciseResult.valid,
  'Timed exercise with targetReps and targetDurationSec should pass.'
);
assert(
  timedExerciseResult.mappedPayload,
  'Timed exercise should produce a mapped payload.'
);
assert(
  timedExerciseResult.mappedPayload.exercises[0].targetReps === '45 sec',
  'Timed exercise should preserve targetReps.'
);
assert(
  timedExerciseResult.mappedPayload.exercises[0].targetDurationSec === 45,
  'Timed exercise should preserve targetDurationSec.'
);

console.log('[PASS] Timed exercise with targetReps is accepted.');

const missingTargetRepsExercise = {
  exerciseId: 'EX0147',
  exerciseName: '90/90 Hold',
  exerciseOrderInBlock: 1,
  targetSets: 2,
  targetDurationSec: 45,
  targetLoadValue: null,
  targetLoadUnit: null,
  targetLoadType: null,
  targetRPE: 5,
  recommendedRestSec: 30
};

const missingTargetRepsResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_missing_target_reps_001',
      workoutType: 'Mobility',
      blocks: [
        {
          blockType: 'Straight',
          blockOrder: 1,
          blockLabel: 'A',
          exercises: [missingTargetRepsExercise]
        }
      ]
    },
    catalogue
  );

assert(
  !missingTargetRepsResult.valid,
  'Exercise missing targetReps should fail.'
);
assert(
  missingTargetRepsResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].targetReps' &&
      error.message.includes('Missing required field')
  ),
  'Missing targetReps error should identify the exact field.'
);

console.log('[PASS] Missing targetReps is rejected.');

const nullTargetRepsResult =
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId: 'validator_null_target_reps_001',
      workoutType: 'Mobility',
      blocks: [
        {
          blockType: 'Straight',
          blockOrder: 1,
          blockLabel: 'A',
          exercises: [
            {
              ...missingTargetRepsExercise,
              targetReps: null
            }
          ]
        }
      ]
    },
    catalogue
  );

assert(
  !nullTargetRepsResult.valid,
  'Exercise with null targetReps should fail.'
);
assert(
  nullTargetRepsResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].targetReps' &&
      error.message.includes('Missing required field')
  ),
  'Null targetReps error should identify the exact field.'
);

console.log('[PASS] Null targetReps is rejected.');
console.log('ALL SHARED VALIDATOR TESTS PASSED.');
