import {
  validateWorkoutId,
  validateWorkoutRevisionEnvelope
} from '../functions/src/workoutRevisionValidation';

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function errorPaths(
  errors: Array<{ path: string }>
): string[] {
  return errors.map(error => error.path);
}

console.log(
  '=== WORKOUT REVISION REQUEST VALIDATION TESTS ==='
);

const validWorkoutId = validateWorkoutId(
  'imported_workout_123-abc'
);

assert(
  validWorkoutId.length === 0,
  'Valid workout ID should be accepted.'
);

console.log('[PASS] Valid workout ID is accepted.');

for (const invalidWorkoutId of [
  '',
  'contains space',
  'contains/slash',
  'x'.repeat(129),
  null
]) {
  const errors = validateWorkoutId(
    invalidWorkoutId
  );

  assert(
    errors.length === 1 &&
      errors[0].path === 'workoutId',
    'Invalid workout ID should return workoutId error.'
  );
}

console.log('[PASS] Invalid workout IDs are rejected.');

const validEnvelope =
  validateWorkoutRevisionEnvelope({
    revisionRequestId: 'revision_001',
    expectedPlanVersion: 1,
    workout: {
      importRequestId: 'replacement_payload_001'
    }
  });

assert(
  validEnvelope.valid,
  'Valid revision envelope should pass.'
);

assert(
  validEnvelope.value?.revisionRequestId ===
    'revision_001',
  'Validated revision request ID should be preserved.'
);

assert(
  validEnvelope.value?.expectedPlanVersion === 1,
  'Validated expectedPlanVersion should be preserved.'
);

assert(
  validEnvelope.value?.workout !== undefined,
  'Validated nested workout should be preserved.'
);

console.log('[PASS] Valid revision envelope is accepted.');

const malformedBody =
  validateWorkoutRevisionEnvelope(null);

assert(
  !malformedBody.valid &&
    malformedBody.errors[0]?.path === 'body',
  'Non-object body should be rejected.'
);

console.log('[PASS] Non-object request body is rejected.');

const missingFields =
  validateWorkoutRevisionEnvelope({});

assert(
  !missingFields.valid,
  'Missing fields should fail.'
);

const missingPaths = errorPaths(
  missingFields.errors
);

assert(
  missingPaths.includes('revisionRequestId'),
  'Missing revisionRequestId should be reported.'
);
assert(
  missingPaths.includes('expectedPlanVersion'),
  'Missing expectedPlanVersion should be reported.'
);
assert(
  missingPaths.includes('workout'),
  'Missing workout should be reported.'
);

console.log('[PASS] Missing required fields are reported.');

for (const revisionRequestId of [
  '',
  'contains space',
  'contains/slash',
  'x'.repeat(129),
  123
]) {
  const result =
    validateWorkoutRevisionEnvelope({
      revisionRequestId,
      expectedPlanVersion: 1,
      workout: {}
    });

  assert(
    !result.valid &&
      errorPaths(result.errors).includes(
        'revisionRequestId'
      ),
    'Invalid revisionRequestId should be rejected.'
  );
}

console.log(
  '[PASS] Invalid revision request IDs are rejected.'
);

for (const expectedPlanVersion of [
  0,
  -1,
  1.5,
  '1',
  null
]) {
  const result =
    validateWorkoutRevisionEnvelope({
      revisionRequestId: 'revision_001',
      expectedPlanVersion,
      workout: {}
    });

  assert(
    !result.valid &&
      errorPaths(result.errors).includes(
        'expectedPlanVersion'
      ),
    'Invalid expectedPlanVersion should be rejected.'
  );
}

console.log(
  '[PASS] Invalid expected plan versions are rejected.'
);

const unknownField =
  validateWorkoutRevisionEnvelope({
    revisionRequestId: 'revision_001',
    expectedPlanVersion: 1,
    workout: {},
    unauthorizedUid: 'attacker'
  });

assert(
  !unknownField.valid,
  'Unknown field should fail validation.'
);

assert(
  unknownField.errors.some(
    error =>
      error.path === 'unauthorizedUid' &&
      error.message.includes('Unknown revision request field')
  ),
  'Unknown field should remain machine-readable.'
);

console.log('[PASS] Unknown revision fields are rejected.');

const explicitNullWorkout =
  validateWorkoutRevisionEnvelope({
    revisionRequestId: 'revision_001',
    expectedPlanVersion: 1,
    workout: null
  });

assert(
  explicitNullWorkout.valid,
  'Envelope validator should preserve explicit workout value for nested canonical validation.'
);

assert(
  explicitNullWorkout.value?.workout === null,
  'Explicit null workout should be preserved.'
);

console.log(
  '[PASS] Nested workout content remains delegated to canonical validation.'
);

console.log(
  'ALL WORKOUT REVISION REQUEST VALIDATION TESTS PASSED.'
);
