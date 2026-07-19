import {
  validateWorkoutImportPayloadCore,
  validateSchema4WorkoutImportPayloadCore,
  detectMappedPlanKind,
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
  cooldownPlan: 'Brief breathing and light stretching.',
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
          targetDurationSec: 0,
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
          targetDurationSec: 0,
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

const externalSchemaVersionResult = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_external_schema_version_001',
    schemaVersion: '4.0'
  },
  catalogue
);

assert(
  !externalSchemaVersionResult.valid,
  'An externally supplied schemaVersion should be rejected.'
);
assert(
  externalSchemaVersionResult.errors.some(
    error =>
      error.path === 'schemaVersion' &&
      error.message === 'Unknown top-level field "schemaVersion".'
  ),
  'External schemaVersion rejection should retain the unknown-field contract.'
);

console.log('[PASS] External schemaVersion is rejected.');



const blockLabel31Result = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_block_label_31_001',
    blocks: [
      {
        ...validPayload.blocks[0],
        blockLabel: 'A'.repeat(31)
      }
    ]
  },
  catalogue
);
assert(blockLabel31Result.valid, '31-character blockLabel should pass.');

const blockLabel32Result = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_block_label_32_001',
    blocks: [
      {
        ...validPayload.blocks[0],
        blockLabel: 'B'.repeat(32)
      }
    ]
  },
  catalogue
);
assert(blockLabel32Result.valid, '32-character blockLabel should pass.');

const blockLabel33Result = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_block_label_33_001',
    blocks: [
      {
        ...validPayload.blocks[0],
        blockLabel: 'C'.repeat(33)
      }
    ]
  },
  catalogue
);
assert(!blockLabel33Result.valid, '33-character blockLabel should fail.');
assert(
  blockLabel33Result.errors.some(
    error =>
      error.path === 'blocks[0].blockLabel' &&
      error.message.includes('32 characters or fewer')
  ),
  '33-character blockLabel error should describe the inclusive 32-character limit.'
);

console.log('[PASS] blockLabel 31/32/33-character boundary is enforced.');

const missingWarmupResult = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_missing_warmup_001',
    warmupPlan: undefined
  },
  catalogue
);

assert(!missingWarmupResult.valid, 'Missing warmupPlan should fail.');
assert(
  missingWarmupResult.errors.some(error => error.path === 'warmupPlan'),
  'Missing warmupPlan error should identify warmupPlan.'
);

const blankCooldownResult = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_blank_cooldown_001',
    cooldownPlan: '   '
  },
  catalogue
);

assert(!blankCooldownResult.valid, 'Blank cooldownPlan should fail.');
assert(
  blankCooldownResult.errors.some(error => error.path === 'cooldownPlan'),
  'Blank cooldownPlan error should identify cooldownPlan.'
);

const blankCoachSummaryResult = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_blank_summary_001',
    coachSummary: ''
  },
  catalogue
);

assert(!blankCoachSummaryResult.valid, 'Blank coachSummary should fail.');
assert(
  blankCoachSummaryResult.errors.some(error => error.path === 'coachSummary'),
  'Blank coachSummary error should identify coachSummary.'
);

console.log('[PASS] Required workout-level plan fields are enforced.');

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
      error.path === 'blocks[0].exercises[0].exerciseId' &&
      error.value === 'EX9999' &&
      error.message === 'Exercise ID "EX9999" not found in canonical exercise library.'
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
assert(
  mismatchedPairResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].exerciseName' &&
      error.value === 'Cable Row' &&
      error.message === 'Exercise ID "EX0001" must be paired with the exact canonical name "Barbell Bench Press".'
  ),
  'Canonical ID/name mismatch should identify exerciseName.'
);

console.log('[PASS] Canonical ID/name mismatches are rejected.');

const nameOnlyUnmatchedResult = validateWorkoutImportPayloadCore(
  {
    ...validPayload,
    importRequestId: 'validator_name_only_unmatched_001',
    blocks: [
      {
        ...validPayload.blocks[0],
        exercises: [
          {
            ...validPayload.blocks[0].exercises[0],
            exerciseId: undefined,
            exerciseName: 'Imaginary Exercise'
          }
        ]
      }
    ]
  },
  catalogue
);

assert(!nameOnlyUnmatchedResult.valid, 'Unmatched name-only exercise should fail.');
assert(
  nameOnlyUnmatchedResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].exerciseName' &&
      error.value === 'Imaginary Exercise' &&
      error.message === 'No matching exercise found in canonical library for "Imaginary Exercise".'
  ),
  'Unmatched name-only exercise should identify exerciseName.'
);

console.log('[PASS] Unmatched name-only exercises identify exerciseName.');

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

const requiredPrescriptionBase = {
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
};

const validateSingleExercise = (
  importRequestId: string,
  exercise: Record<string, unknown>
) =>
  validateWorkoutImportPayloadCore(
    {
      ...validPayload,
      importRequestId,
      workoutType: 'Mobility',
      blocks: [
        {
          blockType: 'Straight',
          blockOrder: 1,
          blockLabel: 'A',
          exercises: [exercise]
        }
      ]
    },
    catalogue
  );

for (const field of [
  'targetDurationSec',
  'targetLoadValue',
  'targetLoadUnit',
  'targetLoadType',
  'targetRPE'
]) {
  const exercise = { ...requiredPrescriptionBase };
  delete exercise[field];

  const result = validateSingleExercise(
    `validator_missing_${field}_001`,
    exercise
  );

  assert(
    !result.valid,
    `Exercise missing ${field} should fail.`
  );
  assert(
    result.errors.some(
      error =>
        error.path === `blocks[0].exercises[0].${field}` &&
        error.message.includes('Missing required field')
    ),
    `Missing ${field} error should identify the exact field.`
  );
}

console.log(
  '[PASS] Duration, load fields, and targetRPE are required.'
);

const numericLoadMissingUnitResult = validateSingleExercise(
  'validator_numeric_load_missing_unit_001',
  {
    ...requiredPrescriptionBase,
    targetLoadValue: 20,
    targetLoadUnit: null,
    targetLoadType: 'Per Hand'
  }
);

assert(
  !numericLoadMissingUnitResult.valid,
  'Numeric load without targetLoadUnit should fail.'
);
assert(
  numericLoadMissingUnitResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].targetLoadUnit' &&
      error.message.includes('required when targetLoadValue is numeric')
  ),
  'Numeric-load unit error should identify targetLoadUnit.'
);

const numericLoadMissingTypeResult = validateSingleExercise(
  'validator_numeric_load_missing_type_001',
  {
    ...requiredPrescriptionBase,
    targetLoadValue: 20,
    targetLoadUnit: 'lb',
    targetLoadType: null
  }
);

assert(
  !numericLoadMissingTypeResult.valid,
  'Numeric load without targetLoadType should fail.'
);
assert(
  numericLoadMissingTypeResult.errors.some(
    error =>
      error.path === 'blocks[0].exercises[0].targetLoadType' &&
      error.message.includes('required when targetLoadValue is numeric')
  ),
  'Numeric-load type error should identify targetLoadType.'
);

console.log(
  '[PASS] Numeric load requires load unit and load type.'
);

const zeroDurationRepExerciseResult = validateSingleExercise(
  'validator_zero_duration_rep_exercise_001',
  {
    ...requiredPrescriptionBase,
    exerciseId: 'EX0001',
    exerciseName: 'Barbell Bench Press',
    targetReps: '5',
    targetDurationSec: 0,
    targetLoadValue: 135,
    targetLoadUnit: 'lb',
    targetLoadType: 'Total Load',
    targetRPE: 7
  }
);

assert(
  zeroDurationRepExerciseResult.valid,
  'Rep-based loaded exercise with targetDurationSec 0 should pass.'
);

console.log(
  '[PASS] Rep-based work accepts explicit targetDurationSec 0.'
);
assert(detectMappedPlanKind({blocks:[{exercises:[{}]}]}) === 'schema3', 'mapped plan detection');
assert(detectMappedPlanKind({blocks:[{protocol:{kind:'AMRAP'},exercises:[]}]}) === 'schema4', 'mapped plan detection');
assert(detectMappedPlanKind({blocks:[{exercises:[{coachingCues:'cue'}]}]}) === 'schema4', 'mapped plan detection');
assert(detectMappedPlanKind({blocks:[{exercises:[{setProtocols:[]}]}]}) === 'schema4', 'mapped plan detection');
assert(detectMappedPlanKind({blocks:[{protocol:null,exercises:[]}]}) === 'schema4', 'mapped plan detection');

const schema4Payload = {
  importRequestId: 'validator_schema4_nested_001',
  workoutName: 'Nested Protocol Workout',
  workoutDate: '2026-07-04',
  workoutType: 'Strength',
  coachSummary: 'Follow the interval and preserve technique.',
  warmupPlan: 'Warm up progressively.',
  cooldownPlan: 'Walk and breathe.',
  source: 'Custom GPT',
  blocks: [
    {
      blockType: 'Straight',
      blockOrder: 1,
      blockLabel: 'A',
      restBetweenExercisesSec: 0,
      restBetweenRoundsSec: 90,
      protocol: { kind: 'FixedRounds', rounds: 3, timeCapSec: null },
      exercises: [
        {
          exerciseId: 'EX0001',
          exerciseName: 'Barbell Bench Press',
          exerciseOrderInBlock: 1,
          targetSets: 3,
          targetReps: '5',
          targetDurationSec: 0,
          targetLoadValue: 135,
          targetLoadUnit: 'lb',
          targetLoadType: 'Total Load',
          targetRPE: 7,
          recommendedRestSec: 120,
          restAfterExerciseSec: 120,
          coachingCues: 'Keep your upper back tight.',
          setProtocols: [
            {
              setNumber: 2,
              protocol: { kind: 'Cluster', segmentReps: [3, 2], recoverySec: 15 }
            },
            {
              setNumber: 3,
              protocol: { kind: 'RestPause', initialReps: 3, miniSetReps: [1, 1], recoverySec: 20 }
            }
          ]
        }
      ]
    }
  ]
};
const schema4Result = validateSchema4WorkoutImportPayloadCore(schema4Payload, catalogue);
assert(schema4Result.valid && schema4Result.mappedPlan, 'Valid nested schema-4 payload should map.');
const schema4Plan = schema4Result.mappedPlan!;
assert(schema4Plan.schemaVersion === '4.0', 'Schema-4 version must be backend-owned.');
assert(schema4Plan.blocks.length === 1 && !('exercises' in schema4Plan), 'Schema-4 plan must remain nested, not flattened.');
assert(schema4Plan.blocks[0].protocol?.kind === 'FixedRounds', 'Block protocol should be retained.');
assert(schema4Plan.blocks[0].exercises[0].exerciseId === 'EX0001' && schema4Plan.blocks[0].exercises[0].exerciseNameSnapshot === 'Barbell Bench Press', 'Canonical exercise identity should be retained.');
assert(schema4Plan.blocks[0].exercises[0].coachingCues === 'Keep your upper back tight.', 'coachingCues should be retained.');
assert(schema4Plan.blocks[0].exercises[0].setPrescriptions.length === 2 && schema4Plan.blocks[0].exercises[0].setPrescriptions[0].protocol.kind === 'Cluster' && schema4Plan.blocks[0].exercises[0].setPrescriptions[1].protocol.kind === 'RestPause', 'Fixed set prescriptions should be retained.');
assert(!JSON.stringify(schema4Plan).match(/exerciseNotes|actuals|displayedTechniqueCue|sessionCoaching|notes|createdAt|payloadHash|receipt|runtime/i), 'Mapped schema-4 prescription must exclude forbidden runtime and user-owned fields.');
const schema4WithoutProtocol = structuredClone(schema4Payload);
delete schema4WithoutProtocol.blocks[0].protocol;
const schema4WithoutProtocolResult = validateSchema4WorkoutImportPayloadCore(schema4WithoutProtocol, catalogue);
assert(schema4WithoutProtocolResult.valid && schema4WithoutProtocolResult.mappedPlan?.blocks[0].protocol === null, 'An omitted schema-4 block protocol should normalize to null.');

const invalidSchema4ExerciseName = structuredClone(schema4Payload);
invalidSchema4ExerciseName.blocks[0].exercises[0].exerciseName = 42 as unknown as string;
const invalidSchema4ExerciseNameResult = validateSchema4WorkoutImportPayloadCore(invalidSchema4ExerciseName, catalogue);
assert(!invalidSchema4ExerciseNameResult.valid && invalidSchema4ExerciseNameResult.errors.some(error => error.path === 'blocks[0].exercises[0].exerciseName' && error.message === 'exerciseName must be a non-empty string.'), 'Non-string schema-4 exerciseName should return a field error without throwing.');

const objectSetProtocols = structuredClone(schema4Payload);
objectSetProtocols.blocks[0].exercises[0].setProtocols = {} as unknown as [];
const objectSetProtocolsResult = validateSchema4WorkoutImportPayloadCore(objectSetProtocols, catalogue);
assert(!objectSetProtocolsResult.valid && objectSetProtocolsResult.errors.some(error => error.path === 'blocks[0].exercises[0].setProtocols' && error.message === 'setProtocols must be an array when supplied.'), 'Object setProtocols should be rejected rather than discarded.');

const nullSetProtocol = structuredClone(schema4Payload);
nullSetProtocol.blocks[0].exercises[0].setProtocols = [null] as unknown as [];
const nullSetProtocolResult = validateSchema4WorkoutImportPayloadCore(nullSetProtocol, catalogue);
assert(!nullSetProtocolResult.valid && nullSetProtocolResult.errors.some(error => error.path === 'blocks[0].exercises[0].setProtocols[0]' && error.message === 'setProtocols entries must be JSON objects.'), 'Null set protocol entries should be rejected without throwing.');

const invalidSchema4WorkoutType = structuredClone(schema4Payload);
invalidSchema4WorkoutType.workoutType = 'Conditioning';
const invalidSchema4WorkoutTypeResult = validateSchema4WorkoutImportPayloadCore(invalidSchema4WorkoutType, catalogue);
assert(!invalidSchema4WorkoutTypeResult.valid && invalidSchema4WorkoutTypeResult.errors.some(error => error.path === 'workoutType' && error.message.includes('must be one of')), 'Invalid schema-4 workoutType should be rejected.');

const nullableSchema4Fields = structuredClone(schema4Payload);
delete nullableSchema4Fields.blocks[0].blockLabel;
delete nullableSchema4Fields.blocks[0].restBetweenExercisesSec;
delete nullableSchema4Fields.blocks[0].restBetweenRoundsSec;
delete nullableSchema4Fields.blocks[0].exercises[0].recommendedRestSec;
delete nullableSchema4Fields.blocks[0].exercises[0].restAfterExerciseSec;
nullableSchema4Fields.blocks[0].exercises[0].targetLoadValue = null;
nullableSchema4Fields.blocks[0].exercises[0].targetLoadUnit = null;
nullableSchema4Fields.blocks[0].exercises[0].targetLoadType = null;
const nullableSchema4FieldsResult = validateSchema4WorkoutImportPayloadCore(nullableSchema4Fields, catalogue);
assert(nullableSchema4FieldsResult.valid && nullableSchema4FieldsResult.mappedPlan, 'Approved nullable schema-4 fields should map.');
const nullableSchema4Exercise = nullableSchema4FieldsResult.mappedPlan.blocks[0].exercises[0];
assert(nullableSchema4FieldsResult.mappedPlan.readinessId === null && nullableSchema4FieldsResult.mappedPlan.blocks[0].blockLabel === null && nullableSchema4FieldsResult.mappedPlan.blocks[0].restBetweenExercisesSec === null && nullableSchema4FieldsResult.mappedPlan.blocks[0].restBetweenRoundsSec === null && nullableSchema4Exercise.recommendedRestSec === null && nullableSchema4Exercise.restAfterExerciseSec === null && nullableSchema4Exercise.targetLoadValue === null && nullableSchema4Exercise.targetLoadUnit === null && nullableSchema4Exercise.targetLoadType === null, 'Omitted optional fields should map to explicit null.');

const nullRequiredTarget = structuredClone(schema4Payload);
nullRequiredTarget.blocks[0].exercises[0].targetDurationSec = null as unknown as number;
const nullRequiredTargetResult = validateSchema4WorkoutImportPayloadCore(nullRequiredTarget, catalogue);
assert(!nullRequiredTargetResult.valid && nullRequiredTargetResult.errors.some(error => error.path === 'blocks[0].exercises[0].targetDurationSec'), 'targetDurationSec remains required; non-timed work uses zero.');
const nullRequiredRpe = structuredClone(schema4Payload);
nullRequiredRpe.blocks[0].exercises[0].targetRPE = null as unknown as number;
const nullRequiredRpeResult = validateSchema4WorkoutImportPayloadCore(nullRequiredRpe, catalogue);
assert(!nullRequiredRpeResult.valid && nullRequiredRpeResult.errors.some(error => error.path === 'blocks[0].exercises[0].targetRPE'), 'targetRPE remains required by the schema-4 prescription contract.');
console.log('[PASS] Nested schema-4 plan mapping preserves prescriptions without flattening.');

console.log('ALL SHARED VALIDATOR TESTS PASSED.');
