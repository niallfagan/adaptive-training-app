export interface WorkoutRevisionValidationDetail {
  path: string;
  message: string;
  value?: unknown;
}

export interface ValidWorkoutRevisionEnvelope {
  revisionRequestId: string;
  expectedPlanVersion: number;
  workout: unknown;
}

export interface WorkoutRevisionEnvelopeValidationResult {
  valid: boolean;
  value?: ValidWorkoutRevisionEnvelope;
  errors: WorkoutRevisionValidationDetail[];
}

const WORKOUT_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const MAX_ID_LENGTH = 128;

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validateIdentifier(
  value: unknown,
  path: string,
  label: string,
  errors: WorkoutRevisionValidationDetail[]
): value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_ID_LENGTH ||
    !REQUEST_ID_PATTERN.test(value)
  ) {
    errors.push({
      path,
      message:
        `${label} must be a non-empty alphanumeric/dash/underscore string under 128 characters.`,
      value
    });
    return false;
  }

  return true;
}

export function validateWorkoutId(
  workoutId: unknown
): WorkoutRevisionValidationDetail[] {
  const errors: WorkoutRevisionValidationDetail[] = [];

  if (
    typeof workoutId !== 'string' ||
    workoutId.length === 0 ||
    workoutId.length > MAX_ID_LENGTH ||
    !WORKOUT_ID_PATTERN.test(workoutId)
  ) {
    errors.push({
      path: 'workoutId',
      message:
        'workoutId must be a non-empty alphanumeric/dash/underscore string under 128 characters.',
      value: workoutId
    });
  }

  return errors;
}

export function validateWorkoutRevisionEnvelope(
  body: unknown
): WorkoutRevisionEnvelopeValidationResult {
  const errors: WorkoutRevisionValidationDetail[] = [];

  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: [
        {
          path: 'body',
          message: 'Revision request body must be a JSON object.',
          value: body
        }
      ]
    };
  }

  const allowedKeys = new Set([
    'revisionRequestId',
    'expectedPlanVersion',
    'workout'
  ]);

  for (const key of Object.keys(body)) {
    if (!allowedKeys.has(key)) {
      errors.push({
        path: key,
        message: `Unknown revision request field "${key}".`,
        value: body[key]
      });
    }
  }

  validateIdentifier(
    body.revisionRequestId,
    'revisionRequestId',
    'revisionRequestId',
    errors
  );

  const validExpectedPlanVersion =
    Number.isInteger(body.expectedPlanVersion) &&
    Number(body.expectedPlanVersion) >= 1;

  if (!validExpectedPlanVersion) {
    errors.push({
      path: 'expectedPlanVersion',
      message:
        'expectedPlanVersion must be a positive integer.',
      value: body.expectedPlanVersion
    });
  }

  const hasWorkout = Object.prototype.hasOwnProperty.call(
    body,
    'workout'
  );

  if (!hasWorkout) {
    errors.push({
      path: 'workout',
      message: 'Missing required field "workout".'
    });
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors
    };
  }

  return {
    valid: true,
    value: {
      revisionRequestId: body.revisionRequestId as string,
      expectedPlanVersion:
        body.expectedPlanVersion as number,
      workout: body.workout
    },
    errors: []
  };
}
