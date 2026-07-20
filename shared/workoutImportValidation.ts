import type {
  ImportBlockType,
  ImportExercisePayload,
  ImportSetPayload,
  ImportWorkoutPayload,
  ImportWorkoutType,
  ImportSource,
  Schema4MappedBlock,
  Schema4MappedExercise,
  Schema4MappedPlan
} from './workoutImportCore';
import {
  validateProtocolBlock,
  validateSchema4PrescriptionInput,
  type BlockProtocol,
  type BlockType4,
  type IntraSetProtocol
} from './protocols';

export interface CanonicalExercise {
  exerciseId: string;
  exerciseName: string;
  active?: boolean;
}

export interface ValidationError {
  path: string;
  value: unknown;
  message: string;
  candidates?: string[];
}

export interface ValidationStats {
  totalBlocks: number;
  totalExercises: number;
  totalSets: number;
  totalOperations: number;
  exerciseNames: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  mappedPayload?: ImportWorkoutPayload;
  stats?: ValidationStats;
}

export interface Schema4ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  mappedPlan?: Schema4MappedPlan;
  stats?: ValidationStats;
}

export type CanonicalExerciseResolution =
  | { resolvedExercise: CanonicalExercise; error?: never }
  | {
      resolvedExercise?: never;
      error: Omit<ValidationError, 'path'> & {
        field: 'exerciseId' | 'exerciseName';
      };
    };

/**
 * Resolves an exercise against the canonical catalogue using the established
 * schema-3 matching and error contract. Keeping this pure lets schema-4 map
 * canonical identities without changing the legacy mapper's behavior.
 */
export function resolveCanonicalExercise(
  exercise: {
    exerciseId?: unknown;
    exerciseName: unknown;
  },
  canonicalExercises: CanonicalExercise[]
): CanonicalExerciseResolution {
  if (exercise.exerciseId) {
    const resolvedExercise = canonicalExercises.find(
      candidate => candidate.exerciseId === exercise.exerciseId
    );

    if (!resolvedExercise) {
      return {
        error: {
          field: 'exerciseId',
          value: exercise.exerciseId,
          message: `Exercise ID "${exercise.exerciseId}" not found in canonical exercise library.`
        }
      };
    }

    if (
      typeof exercise.exerciseName !== 'string' ||
      resolvedExercise.exerciseName.trim() !== exercise.exerciseName.trim()
    ) {
      return {
        error: {
          field: 'exerciseName',
          value: exercise.exerciseName,
          message: `Exercise ID "${exercise.exerciseId}" must be paired with the exact canonical name "${resolvedExercise.exerciseName}".`
        }
      };
    }

    return { resolvedExercise };
  }

  // The schema-3 structural validator establishes this precondition before
  // canonical resolution. Retain the existing trim behavior and contract.
  const suppliedNormalized = (exercise.exerciseName as string).trim();
  const exactMatches = canonicalExercises.filter(
    candidate =>
      candidate.exerciseName &&
      candidate.exerciseName.trim() === suppliedNormalized
  );

  if (exactMatches.length === 1) {
    return { resolvedExercise: exactMatches[0] };
  }

  if (exactMatches.length > 1) {
    return {
      error: {
        field: 'exerciseName',
        value: exercise.exerciseName,
        message: `Ambiguous match: Multiple exact exercises found for "${exercise.exerciseName}".`,
        candidates: exactMatches.map(candidate => candidate.exerciseName)
      }
    };
  }

  const suppliedLower = suppliedNormalized.toLowerCase();
  const caseInsensitiveMatches = canonicalExercises.filter(
    candidate =>
      candidate.exerciseName &&
      candidate.exerciseName.trim().toLowerCase() === suppliedLower
  );

  if (caseInsensitiveMatches.length === 1) {
    return { resolvedExercise: caseInsensitiveMatches[0] };
  }

  if (caseInsensitiveMatches.length > 1) {
    return {
      error: {
        field: 'exerciseName',
        value: exercise.exerciseName,
        message: `Ambiguous match: Multiple case-insensitive exercises found for "${exercise.exerciseName}".`,
        candidates: caseInsensitiveMatches.map(candidate => candidate.exerciseName)
      }
    };
  }

  return {
    error: {
      field: 'exerciseName',
      value: exercise.exerciseName,
      message: `No matching exercise found in canonical library for "${exercise.exerciseName}".`
    }
  };
}

function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  if (month < 1 || month > 12) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function parseIntegerReps(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isInteger(val) ? val : null;
  }
  const trimmed = val.trim();
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }
  return null;
}

export function validateWorkoutImportPayloadCore(
  payload: any,
  canonicalExercises: CanonicalExercise[]
): ValidationResult {
  const errors: ValidationError[] = [];

  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errors: [{ path: 'payload', value: payload, message: 'Payload must be a JSON object.' }]
    };
  }

  // 1. Top-level unknown fields check
  const allowedTopKeys = [
    'importRequestId', 'workoutName', 'workoutDate', 'workoutType',
    'coachSummary', 'warmupPlan', 'cooldownPlan', 'readinessId', 'source', 'blocks'
  ];
  Object.keys(payload).forEach(key => {
    if (!allowedTopKeys.includes(key)) {
      errors.push({
        path: key,
        value: payload[key],
        message: `Unknown top-level field "${key}".`
      });
    }
  });

  // 2. Required fields validation
  if (!payload.importRequestId) {
    errors.push({ path: 'importRequestId', value: undefined, message: 'Missing required field "importRequestId".' });
  } else if (typeof payload.importRequestId !== 'string') {
    errors.push({ path: 'importRequestId', value: payload.importRequestId, message: 'importRequestId must be a string.' });
  } else if (payload.importRequestId.length > 128 || !/^[a-zA-Z0-9_\-]+$/.test(payload.importRequestId)) {
    errors.push({
      path: 'importRequestId',
      value: payload.importRequestId,
      message: 'importRequestId must be alphanumeric/dash/underscore and under 128 characters.'
    });
  }

  if (!payload.workoutName) {
    errors.push({ path: 'workoutName', value: undefined, message: 'Missing required field "workoutName".' });
  } else if (typeof payload.workoutName !== 'string' || payload.workoutName.trim() === '') {
    errors.push({ path: 'workoutName', value: payload.workoutName, message: 'workoutName must be a non-empty string.' });
  } else if (payload.workoutName.length > 256) {
    errors.push({ path: 'workoutName', value: payload.workoutName, message: 'workoutName cannot exceed 256 characters.' });
  }

  if (!payload.workoutDate) {
    errors.push({ path: 'workoutDate', value: undefined, message: 'Missing required field "workoutDate".' });
  } else if (typeof payload.workoutDate !== 'string') {
    errors.push({ path: 'workoutDate', value: payload.workoutDate, message: 'workoutDate must be a string.' });
  } else if (!isValidDateString(payload.workoutDate)) {
    errors.push({
      path: 'workoutDate',
      value: payload.workoutDate,
      message: 'workoutDate must be a valid, real date in YYYY-MM-DD format.'
    });
  }

  if (!payload.workoutType) {
    errors.push({ path: 'workoutType', value: undefined, message: 'Missing required field "workoutType".' });
  } else if (typeof payload.workoutType !== 'string' || payload.workoutType.trim() === '') {
    errors.push({ path: 'workoutType', value: payload.workoutType, message: 'workoutType must be a non-empty string.' });
  } else if (payload.workoutType.length > 64) {
    errors.push({ path: 'workoutType', value: payload.workoutType, message: 'workoutType cannot exceed 64 characters.' });
  }

  const validateRequiredWorkoutText = (
    fieldName: 'coachSummary' | 'warmupPlan' | 'cooldownPlan',
    label: string
  ) => {
    const value = payload[fieldName];

    if (value === undefined) {
      errors.push({ path: fieldName, value, message: `Missing required field "${fieldName}".` });
      return;
    }

    if (typeof value !== 'string' || value.trim() === '') {
      errors.push({ path: fieldName, value, message: `${label} must be a non-empty string.` });
      return;
    }

    if (value.length > 4096) {
      errors.push({ path: fieldName, value, message: `${fieldName} cannot exceed 4096 characters.` });
    }
  };

  validateRequiredWorkoutText('coachSummary', 'coachSummary');
  validateRequiredWorkoutText('warmupPlan', 'warmupPlan');
  validateRequiredWorkoutText('cooldownPlan', 'cooldownPlan');

  if (payload.readinessId !== undefined && payload.readinessId !== null) {
    if (typeof payload.readinessId !== 'string' || payload.readinessId.length > 128) {
      errors.push({
        path: 'readinessId',
        value: payload.readinessId,
        message: 'readinessId must be a string under 128 characters.'
      });
    }
  }

  if (payload.source !== undefined && payload.source !== null) {
    if (!['Custom GPT', 'Manual', 'Imported'].includes(payload.source)) {
      errors.push({
        path: 'source',
        value: payload.source,
        message: 'source must be one of: "Custom GPT", "Manual", "Imported".'
      });
    }
  }

  if (!payload.blocks) {
    errors.push({ path: 'blocks', value: undefined, message: 'Missing required array "blocks".' });
    return { valid: false, errors };
  } else if (!Array.isArray(payload.blocks)) {
    errors.push({ path: 'blocks', value: payload.blocks, message: 'blocks must be an array.' });
    return { valid: false, errors };
  } else if (payload.blocks.length === 0) {
    errors.push({ path: 'blocks', value: payload.blocks, message: 'blocks array cannot be empty.' });
    return { valid: false, errors };
  }
const allowedBlockKeys = [
    'blockType', 'blockOrder', 'blockLabel', 'restBetweenExercisesSec', 'restBetweenRoundsSec', 'exercises'
  ];

  const allowedExerciseKeys = [
    'exerciseId', 'exerciseName', 'exerciseOrderInBlock', 'targetSets', 'targetReps',
    'targetDurationSec', 'targetLoadValue', 'targetLoadUnit', 'targetLoadType',
    'targetRPE', 'recommendedRestSec', 'restAfterExerciseSec', 'displayedTechniqueCue', 'sessionCoaching', 'coachingCues', 'setProtocols'
  ];

  const blockOrders: number[] = [];

  payload.blocks.forEach((block: any, bIdx: number) => {
    const blockPath = `blocks[${bIdx}]`;
    if (!block || typeof block !== 'object') {
      errors.push({ path: blockPath, value: block, message: 'Block must be a JSON object.' });
      return;
    }

    Object.keys(block).forEach(key => {
      if (!allowedBlockKeys.includes(key)) {
        errors.push({
          path: `${blockPath}.${key}`,
          value: block[key],
          message: `Unknown block field "${key}".`
        });
      }
    });

    if (!block.blockType || !['Straight', 'Superset', 'Circuit'].includes(block.blockType)) {
      errors.push({
        path: `${blockPath}.blockType`,
        value: block.blockType,
        message: 'blockType must be one of: "Straight", "Superset", "Circuit".'
      });
    }

    if (block.blockOrder === undefined || block.blockOrder === null) {
      errors.push({ path: `${blockPath}.blockOrder`, value: undefined, message: 'Missing required field "blockOrder".' });
    } else if (!Number.isInteger(block.blockOrder) || block.blockOrder <= 0) {
      errors.push({
        path: `${blockPath}.blockOrder`,
        value: block.blockOrder,
        message: 'blockOrder must be a positive integer.'
      });
    } else {
      blockOrders.push(block.blockOrder);
    }

    if (block.blockLabel !== undefined && block.blockLabel !== null) {
      if (typeof block.blockLabel !== 'string' || block.blockLabel.length > 32) {
        errors.push({
          path: `${blockPath}.blockLabel`,
          value: block.blockLabel,
          message: 'blockLabel must be a string of 32 characters or fewer.'
        });
      }
    }

    if (block.restBetweenExercisesSec !== undefined && block.restBetweenExercisesSec !== null) {
      if (!Number.isInteger(block.restBetweenExercisesSec) || block.restBetweenExercisesSec < 0) {
        errors.push({
          path: `${blockPath}.restBetweenExercisesSec`,
          value: block.restBetweenExercisesSec,
          message: 'restBetweenExercisesSec must be a non-negative integer.'
        });
      }
    }

    if (block.restBetweenRoundsSec !== undefined && block.restBetweenRoundsSec !== null) {
      if (!Number.isInteger(block.restBetweenRoundsSec) || block.restBetweenRoundsSec < 0) {
        errors.push({
          path: `${blockPath}.restBetweenRoundsSec`,
          value: block.restBetweenRoundsSec,
          message: 'restBetweenRoundsSec must be a non-negative integer.'
        });
      }
    }

    if (!block.exercises) {
      errors.push({ path: `${blockPath}.exercises`, value: undefined, message: 'Missing required field "exercises".' });
      return;
    } else if (!Array.isArray(block.exercises)) {
      errors.push({ path: `${blockPath}.exercises`, value: block.exercises, message: 'exercises must be an array.' });
      return;
    } else if (block.exercises.length === 0) {
      errors.push({ path: `${blockPath}.exercises`, value: block.exercises, message: 'exercises array cannot be empty.' });
      return;
    }

    if (block.blockType === 'Straight' && block.exercises.length !== 1) {
      errors.push({
        path: `${blockPath}.exercises`,
        value: block.exercises.length,
        message: `Straight blocks must contain exactly 1 exercise. Found ${block.exercises.length}.`
      });
    } else if (block.blockType === 'Superset' && block.exercises.length < 2) {
      errors.push({
        path: `${blockPath}.exercises`,
        value: block.exercises.length,
        message: `Superset blocks must contain 2 or more exercises. Found ${block.exercises.length}.`
      });
    } else if (block.blockType === 'Circuit' && block.exercises.length < 3) {
      errors.push({
        path: `${blockPath}.exercises`,
        value: block.exercises.length,
        message: `Circuit blocks must contain 3 or more exercises. Found ${block.exercises.length}.`
      });
    }

    if (block.blockType === 'Straight') {
      if (block.restBetweenExercisesSec && block.restBetweenExercisesSec > 0) {
        errors.push({
          path: `${blockPath}.restBetweenExercisesSec`,
          value: block.restBetweenExercisesSec,
          message: 'restBetweenExercisesSec cannot be set on a Straight block.'
        });
      }
      if (block.restBetweenRoundsSec && block.restBetweenRoundsSec > 0) {
        errors.push({
          path: `${blockPath}.restBetweenRoundsSec`,
          value: block.restBetweenRoundsSec,
          message: 'restBetweenRoundsSec cannot be set on a Straight block.'
        });
      }
    }

    const exOrdersInBlock: number[] = [];

    block.exercises.forEach((ex: any, exIdx: number) => {
      const exPath = `${blockPath}.exercises[${exIdx}]`;
      if (!ex || typeof ex !== 'object') {
        errors.push({ path: exPath, value: ex, message: 'Exercise must be a JSON object.' });
        return;
      }

      if (block.protocol !== undefined || ex.coachingCues !== undefined || ex.setProtocols !== undefined) {
        errors.push({ path: blockPath, value: block, message: 'Schema-4 protocol input is not accepted by the schema-3 create/revise mapper; it is rejected to prevent flattening or field loss.' });
      }
      Object.keys(ex).forEach(key => {
        if (!allowedExerciseKeys.includes(key)) {
          errors.push({
            path: `${exPath}.${key}`,
            value: ex[key],
            message: `Unknown exercise field "${key}".`
          });
        }
      });

      if (!ex.exerciseName || typeof ex.exerciseName !== 'string' || ex.exerciseName.trim() === '') {
        errors.push({
          path: `${exPath}.exerciseName`,
          value: ex.exerciseName,
          message: 'exerciseName must be a non-empty string.'
        });
      }

      if (ex.exerciseOrderInBlock === undefined || ex.exerciseOrderInBlock === null) {
        errors.push({
          path: `${exPath}.exerciseOrderInBlock`,
          value: undefined,
          message: 'Missing required field "exerciseOrderInBlock".'
        });
      } else if (!Number.isInteger(ex.exerciseOrderInBlock) || ex.exerciseOrderInBlock <= 0) {
        errors.push({
          path: `${exPath}.exerciseOrderInBlock`,
          value: ex.exerciseOrderInBlock,
          message: 'exerciseOrderInBlock must be a positive integer.'
        });
      } else {
        exOrdersInBlock.push(ex.exerciseOrderInBlock);
      }

      if (ex.targetSets !== undefined && ex.targetSets !== null) {
        if (!Number.isInteger(ex.targetSets) || ex.targetSets <= 0) {
          errors.push({
            path: `${exPath}.targetSets`,
            value: ex.targetSets,
            message: 'targetSets must be a positive integer.'
          });
        }
      } else {
        errors.push({
          path: `${exPath}.targetSets`,
          value: undefined,
          message: 'Missing required field "targetSets".'
        });
      }

      if (ex.targetReps === undefined || ex.targetReps === null) {
        errors.push({
          path: `${exPath}.targetReps`,
          value: ex.targetReps,
          message: 'Missing required field "targetReps".'
        });
      } else if (
        typeof ex.targetReps !== 'string' &&
        typeof ex.targetReps !== 'number'
      ) {
        errors.push({
          path: `${exPath}.targetReps`,
          value: ex.targetReps,
          message: 'targetReps must be a non-empty string or a finite number.'
        });
      } else if (
        typeof ex.targetReps === 'string' &&
        ex.targetReps.trim() === ''
      ) {
        errors.push({
          path: `${exPath}.targetReps`,
          value: ex.targetReps,
          message: 'targetReps must be a non-empty string or a finite number.'
        });
      } else if (
        typeof ex.targetReps === 'number' &&
        !Number.isFinite(ex.targetReps)
      ) {
        errors.push({
          path: `${exPath}.targetReps`,
          value: ex.targetReps,
          message: 'targetReps must be a non-empty string or a finite number.'
        });
      }

      if (ex.targetDurationSec === undefined || ex.targetDurationSec === null) {
        errors.push({
          path: `${exPath}.targetDurationSec`,
          value: ex.targetDurationSec,
          message: 'Missing required field "targetDurationSec".'
        });
      } else if (
        !Number.isInteger(ex.targetDurationSec) ||
        ex.targetDurationSec < 0
      ) {
        errors.push({
          path: `${exPath}.targetDurationSec`,
          value: ex.targetDurationSec,
          message: 'targetDurationSec must be a non-negative integer.'
        });
      }

      if (ex.targetLoadValue === undefined) {
        errors.push({
          path: `${exPath}.targetLoadValue`,
          value: ex.targetLoadValue,
          message: 'Missing required field "targetLoadValue".'
        });
      } else if (
        ex.targetLoadValue !== null &&
        (
          typeof ex.targetLoadValue !== 'number' ||
          !Number.isFinite(ex.targetLoadValue) ||
          ex.targetLoadValue < 0
        )
      ) {
        errors.push({
          path: `${exPath}.targetLoadValue`,
          value: ex.targetLoadValue,
          message: 'targetLoadValue must be null or a non-negative finite number.'
        });
      }

      if (ex.targetLoadUnit === undefined) {
        errors.push({
          path: `${exPath}.targetLoadUnit`,
          value: ex.targetLoadUnit,
          message: 'Missing required field "targetLoadUnit".'
        });
      } else if (
        ex.targetLoadUnit !== null &&
        (
          typeof ex.targetLoadUnit !== 'string' ||
          ex.targetLoadUnit.trim() === ''
        )
      ) {
        errors.push({
          path: `${exPath}.targetLoadUnit`,
          value: ex.targetLoadUnit,
          message: 'targetLoadUnit must be null or a non-empty string.'
        });
      }

      if (ex.targetLoadType === undefined) {
        errors.push({
          path: `${exPath}.targetLoadType`,
          value: ex.targetLoadType,
          message: 'Missing required field "targetLoadType".'
        });
      } else if (
        ex.targetLoadType !== null &&
        (
          typeof ex.targetLoadType !== 'string' ||
          ex.targetLoadType.trim() === ''
        )
      ) {
        errors.push({
          path: `${exPath}.targetLoadType`,
          value: ex.targetLoadType,
          message: 'targetLoadType must be null or a non-empty string.'
        });
      }

      if (
        typeof ex.targetLoadValue === 'number' &&
        (
          typeof ex.targetLoadUnit !== 'string' ||
          ex.targetLoadUnit.trim() === ''
        )
      ) {
        errors.push({
          path: `${exPath}.targetLoadUnit`,
          value: ex.targetLoadUnit,
          message: 'targetLoadUnit is required when targetLoadValue is numeric.'
        });
      }

      if (
        typeof ex.targetLoadValue === 'number' &&
        (
          typeof ex.targetLoadType !== 'string' ||
          ex.targetLoadType.trim() === ''
        )
      ) {
        errors.push({
          path: `${exPath}.targetLoadType`,
          value: ex.targetLoadType,
          message: 'targetLoadType is required when targetLoadValue is numeric.'
        });
      }

      if (ex.targetRPE === undefined || ex.targetRPE === null) {
        errors.push({
          path: `${exPath}.targetRPE`,
          value: ex.targetRPE,
          message: 'Missing required field "targetRPE".'
        });
      } else if (
        typeof ex.targetRPE !== 'number' ||
        !Number.isFinite(ex.targetRPE) ||
        ex.targetRPE < 1.0 ||
        ex.targetRPE > 10.0
      ) {
        errors.push({
          path: `${exPath}.targetRPE`,
          value: ex.targetRPE,
          message: 'targetRPE must be a finite number between 1.0 and 10.0.'
        });
      }

      if (ex.recommendedRestSec !== undefined && ex.recommendedRestSec !== null) {
        if (!Number.isInteger(ex.recommendedRestSec) || ex.recommendedRestSec < 0) {
          errors.push({
            path: `${exPath}.recommendedRestSec`,
            value: ex.recommendedRestSec,
            message: 'recommendedRestSec must be a non-negative integer.'
          });
        }
      }

      if (ex.restAfterExerciseSec !== undefined && ex.restAfterExerciseSec !== null) {
        if (!Number.isInteger(ex.restAfterExerciseSec) || ex.restAfterExerciseSec < 0) {
          errors.push({
            path: `${exPath}.restAfterExerciseSec`,
            value: ex.restAfterExerciseSec,
            message: 'restAfterExerciseSec must be a non-negative integer.'
          });
        }
      }

      if (block.blockType === 'Superset' || block.blockType === 'Circuit') {
        const isLastExercise = (exIdx === block.exercises.length - 1);
        if (!isLastExercise && ex.restAfterExerciseSec && ex.restAfterExerciseSec > 0) {
          errors.push({
            path: `${exPath}.restAfterExerciseSec`,
            value: ex.restAfterExerciseSec,
            message: 'restAfterExerciseSec cannot be set on exercises inside a Superset/Circuit block except for the final exercise.'
          });
        }
      }
    });

    exOrdersInBlock.sort((a, b) => a - b);
    for (let i = 0; i < exOrdersInBlock.length; i++) {
      if (exOrdersInBlock[i] !== i + 1) {
        errors.push({
          path: `${blockPath}.exercises`,
          value: exOrdersInBlock,
          message: `exerciseOrderInBlock values must be a sequential sequence starting at 1 (1, 2, 3...). Found gaps or duplicates.`
        });
        break;
      }
    }
  });

  blockOrders.sort((a, b) => a - b);
  for (let i = 0; i < blockOrders.length; i++) {
    if (blockOrders[i] !== i + 1) {
      errors.push({
        path: 'blocks',
        value: blockOrders,
        message: 'blockOrder values must be a sequential sequence starting at 1 (1, 2, 3...). Found gaps or duplicates.'
      });
      break;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const mappedExercises: ImportExercisePayload[] = [];
  const exerciseNames: string[] = [];
  let totalSets = 0;
  let overallExOrder = 1;

  const sortedBlocks = [...payload.blocks].sort((a, b) => a.blockOrder - b.blockOrder);

  for (let bIdx = 0; bIdx < sortedBlocks.length; bIdx++) {
    const block = sortedBlocks[bIdx];
    const sortedExs = [...block.exercises].sort((a, b) => a.exerciseOrderInBlock - b.exerciseOrderInBlock);

    for (let exIdx = 0; exIdx < sortedExs.length; exIdx++) {
      const ex = sortedExs[exIdx];
      const origBlockIdx = payload.blocks.indexOf(block);
      const origExIdx = block.exercises.indexOf(ex);
      const exPath = `blocks[${origBlockIdx}].exercises[${origExIdx}]`;

      const resolution = resolveCanonicalExercise(ex, canonicalExercises);
      if (resolution.error) {
        const { field, ...error } = resolution.error;
        errors.push({
          path: `${exPath}.${field}`,
          ...error
        });
        continue;
      }

      const resolvedEx = resolution.resolvedExercise;

      if (resolvedEx) {
        exerciseNames.push(resolvedEx.exerciseName);
        const tSets = ex.targetSets || 1;
        totalSets += tSets;

        const sets: ImportSetPayload[] = [];
        for (let sNum = 1; sNum <= tSets; sNum++) {
          const actualReps = parseIntegerReps(ex.targetReps);
          sets.push({
            setNumber: sNum,
            completionStatus: 'Pending',
            actualLoadValue: ex.targetLoadValue ?? null,
            actualLoadUnit: ex.targetLoadUnit ?? null,
            actualLoadType: ex.targetLoadType ?? null,
            actualReps,
            actualDurationSec: ex.targetDurationSec ?? null,
            actualRPE: ex.targetRPE ?? null,
            substitutionNotes: '',
            notes: ''
          });
        }

        mappedExercises.push({
          exerciseId: resolvedEx.exerciseId,
          exerciseNameSnapshot: resolvedEx.exerciseName,
          exerciseOrder: overallExOrder++,
          targetSets: tSets,
          targetReps: ex.targetReps ? String(ex.targetReps) : null,
          targetDurationSec: ex.targetDurationSec ?? null,
          recommendedRestSec: ex.recommendedRestSec ?? null,
          restBetweenExercisesSec: block.restBetweenExercisesSec ?? null,
          restBetweenRoundsSec: block.restBetweenRoundsSec ?? null,
          restAfterExerciseSec: ex.restAfterExerciseSec ?? null,
          targetLoadValue: ex.targetLoadValue ?? null,
          targetLoadUnit: ex.targetLoadUnit ?? null,
          targetLoadType: ex.targetLoadType ?? null,
          targetRPE: ex.targetRPE ?? null,
          displayedTechniqueCue: ex.displayedTechniqueCue ?? null,
          sessionCoaching: ex.sessionCoaching ?? null,
          blockLabel: block.blockLabel ?? null,
          blockType: block.blockType as ImportBlockType,
          blockOrder: block.blockOrder,
          exerciseOrderInBlock: ex.exerciseOrderInBlock,
          sets
        });
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const totalExercises = mappedExercises.length;
  const totalOperations = 2 + totalExercises + totalSets;

  if (totalOperations > 500) {
    errors.push({
      path: 'blocks',
      value: totalOperations,
      message: `Total Firestore write operations (${totalOperations}) exceeds the 500 limit. (Workout + ${totalExercises} exercises + ${totalSets} sets + Receipt).`
    });
    return { valid: false, errors };
  }

  const mappedPayload: ImportWorkoutPayload = {
    importRequestId: payload.importRequestId,
    workoutName: payload.workoutName,
    workoutDate: payload.workoutDate,
    workoutType: payload.workoutType as ImportWorkoutType,
    coachSummary: payload.coachSummary || '',
    warmupPlan: payload.warmupPlan || null,
    cooldownPlan: payload.cooldownPlan || null,
    readinessId: payload.readinessId || null,
    source: payload.source || 'Imported',
    exercises: mappedExercises
  };

  return {
    valid: true,
    errors: [],
    mappedPayload,
    stats: {
      totalBlocks: sortedBlocks.length,
      totalExercises,
      totalSets,
      totalOperations,
      exerciseNames
    }
  };
}

/**
 * Validates and maps the schema-4 nested prescription shape without converting
 * it into the legacy flattened ImportWorkoutPayload representation.
 */
export function validateSchema4WorkoutImportPayloadCore(
  payload: unknown,
  canonicalExercises: CanonicalExercise[]
): Schema4ValidationResult {
  const errors: ValidationError[] = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: [{ path: 'payload', value: payload, message: 'Payload must be a JSON object.' }] };
  }

  const source = payload as Record<string, unknown>;
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);
  const isFixedSetProtocol = (value: unknown): value is IntraSetProtocol => {
    if (!isRecord(value) || !Number.isInteger(value.recoverySec) || (value.recoverySec as number) <= 0) return false;
    if (value.kind === 'Cluster') return Array.isArray(value.segmentReps) && value.segmentReps.length > 0 && value.segmentReps.every(reps => Number.isInteger(reps) && reps > 0) && Object.keys(value).every(key => ['kind', 'segmentReps', 'recoverySec'].includes(key));
    if (value.kind === 'RestPause') return Number.isInteger(value.initialReps) && (value.initialReps as number) > 0 && Array.isArray(value.miniSetReps) && value.miniSetReps.length > 0 && value.miniSetReps.every(reps => Number.isInteger(reps) && reps > 0) && Object.keys(value).every(key => ['kind', 'initialReps', 'miniSetReps', 'recoverySec'].includes(key));
    return false;
  };
  const allowedTopKeys = new Set(['importRequestId', 'workoutName', 'workoutDate', 'workoutType', 'coachSummary', 'warmupPlan', 'cooldownPlan', 'readinessId', 'source', 'blocks']);
  for (const key of Object.keys(source)) {
    if (!allowedTopKeys.has(key)) errors.push({ path: key, value: source[key], message: `Unknown top-level field "${key}".` });
  }
  for (const forbiddenError of validateSchema4PrescriptionInput(payload)) {
    errors.push({ path: 'payload', value: payload, message: forbiddenError });
  }

  const requiredText = ['importRequestId', 'workoutName', 'workoutDate', 'workoutType', 'coachSummary', 'warmupPlan', 'cooldownPlan'] as const;
  for (const field of requiredText) {
    const value = source[field];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push({ path: field, value, message: `${field} must be a non-empty string.` });
    }
  }
  if (typeof source.workoutDate === 'string' && !isValidDateString(source.workoutDate)) {
    errors.push({ path: 'workoutDate', value: source.workoutDate, message: 'workoutDate must be a valid, real date in YYYY-MM-DD format.' });
  }
  if (typeof source.workoutType === 'string' && !['Strength', 'Bike', 'Mobility', 'Recovery', 'Other'].includes(source.workoutType)) {
    errors.push({ path: 'workoutType', value: source.workoutType, message: 'workoutType must be one of: "Strength", "Bike", "Mobility", "Recovery", "Other".' });
  }
  if (typeof source.importRequestId === 'string' && (source.importRequestId.length > 128 || !/^[a-zA-Z0-9_\-]+$/.test(source.importRequestId))) {
    errors.push({ path: 'importRequestId', value: source.importRequestId, message: 'importRequestId must be alphanumeric/dash/underscore and under 128 characters.' });
  }
  if (source.readinessId !== undefined && source.readinessId !== null && (typeof source.readinessId !== 'string' || source.readinessId.length > 128)) {
    errors.push({ path: 'readinessId', value: source.readinessId, message: 'readinessId must be a string under 128 characters.' });
  }
  if (source.source !== undefined && source.source !== null && !['Custom GPT', 'Manual', 'Imported', 'Other'].includes(source.source as string)) {
    errors.push({ path: 'source', value: source.source, message: 'source must be one of: "Custom GPT", "Manual", "Imported", "Other".' });
  }
  if (!Array.isArray(source.blocks) || source.blocks.length === 0) {
    errors.push({ path: 'blocks', value: source.blocks, message: 'blocks must be a non-empty array.' });
    return { valid: false, errors };
  }

  const allowedBlockKeys = new Set(['blockType', 'blockOrder', 'blockLabel', 'restBetweenExercisesSec', 'restBetweenRoundsSec', 'protocol', 'exercises']);
  const allowedExerciseKeys = new Set(['exerciseId', 'exerciseName', 'exerciseOrderInBlock', 'targetSets', 'targetReps', 'targetDurationSec', 'targetLoadValue', 'targetLoadUnit', 'targetLoadType', 'targetRPE', 'recommendedRestSec', 'restAfterExerciseSec', 'coachingCues', 'setProtocols']);
  const mappedBlocks: Schema4MappedBlock[] = [];
  const blockOrders: number[] = [];
  const exerciseNames: string[] = [];
  let totalExercises = 0;
  let totalSets = 0;

  source.blocks.forEach((rawBlock, blockIndex) => {
    const blockPath = `blocks[${blockIndex}]`;
    if (!rawBlock || typeof rawBlock !== 'object' || Array.isArray(rawBlock)) {
      errors.push({ path: blockPath, value: rawBlock, message: 'Block must be a JSON object.' });
      return;
    }
    const block = rawBlock as Record<string, unknown>;
    for (const key of Object.keys(block)) if (!allowedBlockKeys.has(key)) errors.push({ path: `${blockPath}.${key}`, value: block[key], message: `Unknown block field "${key}".` });
    if (!['Straight', 'Superset', 'Circuit', 'Complex'].includes(block.blockType as string)) errors.push({ path: `${blockPath}.blockType`, value: block.blockType, message: 'blockType must be one of: "Straight", "Superset", "Circuit", "Complex".' });
    if (!Number.isInteger(block.blockOrder) || (block.blockOrder as number) < 1) errors.push({ path: `${blockPath}.blockOrder`, value: block.blockOrder, message: 'blockOrder must be a positive integer.' });
    else blockOrders.push(block.blockOrder as number);
    if (block.blockLabel !== undefined && block.blockLabel !== null && (typeof block.blockLabel !== 'string' || block.blockLabel.length > 32)) errors.push({ path: `${blockPath}.blockLabel`, value: block.blockLabel, message: 'blockLabel must be a string of 32 characters or fewer.' });
    for (const field of ['restBetweenExercisesSec', 'restBetweenRoundsSec'] as const) if (block[field] !== undefined && block[field] !== null && (!Number.isInteger(block[field]) || (block[field] as number) < 0)) errors.push({ path: `${blockPath}.${field}`, value: block[field], message: `${field} must be a non-negative integer.` });
    if (!Array.isArray(block.exercises) || block.exercises.length === 0) {
      errors.push({ path: `${blockPath}.exercises`, value: block.exercises, message: 'exercises must be a non-empty array.' });
      return;
    }

    const mappedExercises: Schema4MappedExercise[] = [];
    const exerciseOrders: number[] = [];
    block.exercises.forEach((rawExercise, exerciseIndex) => {
      const exercisePath = `${blockPath}.exercises[${exerciseIndex}]`;
      if (!rawExercise || typeof rawExercise !== 'object' || Array.isArray(rawExercise)) {
        errors.push({ path: exercisePath, value: rawExercise, message: 'Exercise must be a JSON object.' });
        return;
      }
      const exercise = rawExercise as Record<string, unknown>;
      const errorCountBeforeExercise = errors.length;
      for (const key of Object.keys(exercise)) if (!allowedExerciseKeys.has(key)) errors.push({ path: `${exercisePath}.${key}`, value: exercise[key], message: `Unknown exercise field "${key}".` });
      if (typeof exercise.exerciseName !== 'string' || exercise.exerciseName.trim() === '') errors.push({ path: `${exercisePath}.exerciseName`, value: exercise.exerciseName, message: 'exerciseName must be a non-empty string.' });
      if (!Number.isInteger(exercise.exerciseOrderInBlock) || (exercise.exerciseOrderInBlock as number) < 1) errors.push({ path: `${exercisePath}.exerciseOrderInBlock`, value: exercise.exerciseOrderInBlock, message: 'exerciseOrderInBlock must be a positive integer.' });
      else exerciseOrders.push(exercise.exerciseOrderInBlock as number);
      if (!Number.isInteger(exercise.targetSets) || (exercise.targetSets as number) < 1) errors.push({ path: `${exercisePath}.targetSets`, value: exercise.targetSets, message: 'targetSets must be a positive integer.' });
      if (block.protocol !== undefined && block.protocol !== null && exercise.targetSets !== 1) errors.push({ path: `${exercisePath}.targetSets`, value: exercise.targetSets, message: 'targetSets must be 1 when block.protocol owns repetition volume.' });
      if ((typeof exercise.targetReps !== 'string' && typeof exercise.targetReps !== 'number') || (typeof exercise.targetReps === 'string' && exercise.targetReps.trim() === '') || (typeof exercise.targetReps === 'number' && !Number.isFinite(exercise.targetReps))) errors.push({ path: `${exercisePath}.targetReps`, value: exercise.targetReps, message: 'targetReps must be a non-empty string or a finite number.' });
      if (!Number.isInteger(exercise.targetDurationSec) || (exercise.targetDurationSec as number) < 0) errors.push({ path: `${exercisePath}.targetDurationSec`, value: exercise.targetDurationSec, message: 'targetDurationSec must be a non-negative integer.' });
      if (exercise.targetLoadValue !== null && (typeof exercise.targetLoadValue !== 'number' || !Number.isFinite(exercise.targetLoadValue) || exercise.targetLoadValue < 0)) errors.push({ path: `${exercisePath}.targetLoadValue`, value: exercise.targetLoadValue, message: 'targetLoadValue must be null or a non-negative finite number.' });
      for (const field of ['targetLoadUnit', 'targetLoadType'] as const) if (exercise[field] !== null && (typeof exercise[field] !== 'string' || !(exercise[field] as string).trim())) errors.push({ path: `${exercisePath}.${field}`, value: exercise[field], message: `${field} must be null or a non-empty string.` });
      if (typeof exercise.targetLoadValue === 'number' && (typeof exercise.targetLoadUnit !== 'string' || !exercise.targetLoadUnit.trim())) errors.push({ path: `${exercisePath}.targetLoadUnit`, value: exercise.targetLoadUnit, message: 'targetLoadUnit is required when targetLoadValue is numeric.' });
      if (typeof exercise.targetLoadValue === 'number' && (typeof exercise.targetLoadType !== 'string' || !exercise.targetLoadType.trim())) errors.push({ path: `${exercisePath}.targetLoadType`, value: exercise.targetLoadType, message: 'targetLoadType is required when targetLoadValue is numeric.' });
      if (typeof exercise.targetRPE !== 'number' || !Number.isFinite(exercise.targetRPE) || exercise.targetRPE < 1 || exercise.targetRPE > 10) errors.push({ path: `${exercisePath}.targetRPE`, value: exercise.targetRPE, message: 'targetRPE must be a finite number between 1.0 and 10.0.' });
      for (const field of ['recommendedRestSec', 'restAfterExerciseSec'] as const) if (exercise[field] !== null && exercise[field] !== undefined && (!Number.isInteger(exercise[field]) || (exercise[field] as number) < 0)) errors.push({ path: `${exercisePath}.${field}`, value: exercise[field], message: `${field} must be a non-negative integer.` });
      if (typeof exercise.coachingCues !== 'string' || exercise.coachingCues.trim() === '') errors.push({ path: `${exercisePath}.coachingCues`, value: exercise.coachingCues, message: 'coachingCues must be a non-empty string.' });

      if (exercise.setProtocols !== undefined && !Array.isArray(exercise.setProtocols)) {
        errors.push({ path: `${exercisePath}.setProtocols`, value: exercise.setProtocols, message: 'setProtocols must be an array when supplied.' });
      }
      if (Array.isArray(exercise.setProtocols)) {
        exercise.setProtocols.forEach((setProtocol, setProtocolIndex) => {
          const setProtocolPath = `${exercisePath}.setProtocols[${setProtocolIndex}]`;
          if (!isRecord(setProtocol)) {
            errors.push({ path: setProtocolPath, value: setProtocol, message: 'setProtocols entries must be JSON objects.' });
            return;
          }
          if (Object.keys(setProtocol).some(key => !['setNumber', 'protocol'].includes(key))) errors.push({ path: setProtocolPath, value: setProtocol, message: 'set protocol wrapper contains unknown fields.' });
          if (!Number.isInteger(setProtocol.setNumber) || (setProtocol.setNumber as number) < 1 || (typeof exercise.targetSets === 'number' && (setProtocol.setNumber as number) > exercise.targetSets)) errors.push({ path: `${setProtocolPath}.setNumber`, value: setProtocol.setNumber, message: 'set protocol setNumber is invalid or duplicated.' });
          if (!isFixedSetProtocol(setProtocol.protocol)) errors.push({ path: `${setProtocolPath}.protocol`, value: setProtocol.protocol, message: 'Only fixed Cluster and RestPause set protocols are supported.' });
        });
      }

      // Never invoke the resolver or construct an internal prescription from
      // a structurally invalid external exercise.
      if (errors.length !== errorCountBeforeExercise) return;

      const resolution = resolveCanonicalExercise(exercise as { exerciseId?: unknown; exerciseName: unknown }, canonicalExercises);
      if (resolution.error) {
        const { field, ...error } = resolution.error;
        errors.push({ path: `${exercisePath}.${field}`, ...error });
        return;
      }
      const setProtocols = Array.isArray(exercise.setProtocols) ? exercise.setProtocols : [];
      mappedExercises.push({
        exerciseId: resolution.resolvedExercise.exerciseId,
        exerciseNameSnapshot: resolution.resolvedExercise.exerciseName,
        exerciseOrderInBlock: exercise.exerciseOrderInBlock as number,
        targetSets: exercise.targetSets as number,
        targetReps: String(exercise.targetReps),
        targetDurationSec: exercise.targetDurationSec as number,
        targetLoadValue: (exercise.targetLoadValue as number | null | undefined) ?? null,
        targetLoadUnit: (exercise.targetLoadUnit as string | null | undefined) ?? null,
        targetLoadType: (exercise.targetLoadType as string | null | undefined) ?? null,
        targetRPE: exercise.targetRPE as number,
        recommendedRestSec: (exercise.recommendedRestSec as number | null | undefined) ?? null,
        restAfterExerciseSec: (exercise.restAfterExerciseSec as number | null | undefined) ?? null,
        coachingCues: exercise.coachingCues as string,
        setPrescriptions: setProtocols.map(set => ({ setNumber: (set as { setNumber: number }).setNumber, protocol: (set as { protocol: IntraSetProtocol }).protocol }))
      });
      exerciseNames.push(resolution.resolvedExercise.exerciseName);
      totalExercises += 1;
      totalSets += exercise.targetSets as number;
    });
    exerciseOrders.sort((left, right) => left - right);
    if (exerciseOrders.some((order, index) => order !== index + 1)) errors.push({ path: `${blockPath}.exercises`, value: exerciseOrders, message: 'exerciseOrderInBlock values must be a sequential sequence starting at 1 (1, 2, 3...). Found gaps or duplicates.' });
    const protocol = block.protocol === undefined ? null : block.protocol as BlockProtocol | null;
    const protocolErrors = validateProtocolBlock({ blockOrder: block.blockOrder as number, blockType: block.blockType as BlockType4, protocol, exercises: mappedExercises.map(exercise => ({ exerciseOrderInBlock: exercise.exerciseOrderInBlock, targetSets: exercise.targetSets, coachingCues: exercise.coachingCues, intraSetProtocols: exercise.setPrescriptions })) });
    for (const message of protocolErrors) errors.push({ path: blockPath, value: rawBlock, message });
    mappedBlocks.push({ blockOrder: block.blockOrder as number, blockLabel: (block.blockLabel as string | null | undefined) ?? null, blockType: block.blockType as BlockType4, restBetweenExercisesSec: (block.restBetweenExercisesSec as number | null | undefined) ?? null, restBetweenRoundsSec: (block.restBetweenRoundsSec as number | null | undefined) ?? null, protocol, exercises: mappedExercises });
  });
  blockOrders.sort((left, right) => left - right);
  if (blockOrders.some((order, index) => order !== index + 1)) errors.push({ path: 'blocks', value: blockOrders, message: 'blockOrder values must be a sequential sequence starting at 1 (1, 2, 3...). Found gaps or duplicates.' });
  if (errors.length) return { valid: false, errors };
  mappedBlocks.sort((left, right) => left.blockOrder - right.blockOrder);
  for (const block of mappedBlocks) block.exercises.sort((left, right) => left.exerciseOrderInBlock - right.exerciseOrderInBlock);
  return { valid: true, errors: [], mappedPlan: { kind: 'schema4', schemaVersion: '4.0', importRequestId: source.importRequestId as string, workoutName: source.workoutName as string, workoutDate: source.workoutDate as string, workoutType: source.workoutType as ImportWorkoutType, coachSummary: source.coachSummary as string, warmupPlan: source.warmupPlan as string, cooldownPlan: source.cooldownPlan as string, readinessId: (source.readinessId as string | null | undefined) ?? null, source: (source.source ?? 'Imported') as ImportSource, blocks: mappedBlocks }, stats: { totalBlocks: mappedBlocks.length, totalExercises, totalSets, totalOperations: 0, exerciseNames } };
}

/** Chooses an internal mapped-plan branch without trusting client schemaVersion. */
export function detectMappedPlanKind(payload: unknown): 'schema3' | 'schema4' {
  if (!payload || typeof payload !== 'object') return 'schema3';
  const blocks = (payload as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) return 'schema3';
  return blocks.some(block => {
    if (!block || typeof block !== 'object') return false;
    const record = block as { protocol?: unknown; exercises?: unknown };
    if (record.protocol !== undefined) return true;
    return Array.isArray(record.exercises) && record.exercises.some(exercise => {
      if (!exercise || typeof exercise !== 'object') return false;
      const exerciseRecord = exercise as { coachingCues?: unknown; setProtocols?: unknown };
      return exerciseRecord.coachingCues !== undefined || exerciseRecord.setProtocols !== undefined;
    });
  }) ? 'schema4' : 'schema3';
}
