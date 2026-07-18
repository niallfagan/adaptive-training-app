import type {
  ImportBlockType,
  ImportExercisePayload,
  ImportSetPayload,
  ImportWorkoutPayload,
  ImportWorkoutType
} from './workoutImportCore';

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


function isPositiveInteger(value: unknown): boolean {
  return Number.isInteger(value) && Number(value) > 0;
}

function validateNoForbiddenRuntimeOrUserFields(obj: any, path: string, errors: ValidationError[]): void {
  for (const key of ['startedAt', 'pausedAt', 'elapsedSec', 'currentInterval', 'currentRound', 'currentSegment', 'completedAt', 'updatedAt', 'exerciseNotes', 'displayedTechniqueCue', 'sessionCoaching', 'legacyCoachNotes', 'notes', 'substitutionNotes']) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) {
      errors.push({ path: `${path}.${key}`, value: obj[key], message: `Field "${key}" is not allowed in schema-4.0 GPT-authored payloads.` });
    }
  }
}

function validateProtocol(protocol: any, path: string, errors: ValidationError[]): boolean {
  if (protocol === undefined || protocol === null) return false;
  if (!protocol || typeof protocol !== 'object' || typeof protocol.type !== 'string') {
    errors.push({ path, value: protocol, message: 'protocol must be null or a discriminated protocol object with type.' });
    return false;
  }
  validateNoForbiddenRuntimeOrUserFields(protocol, path, errors);
  const common = ['type','units','segments','intervalCount','intervalDurationSec','rounds','workDurationSec','recoveryDurationSec','durationSec','target','timeCapSec','progression'];
  Object.keys(protocol).forEach(key => { if (!common.includes(key)) errors.push({ path: `${path}.${key}`, value: protocol[key], message: `Unknown protocol field "${key}".` }); });
  const units = Array.isArray(protocol.units) ? protocol.units : [];
  if (!Array.isArray(protocol.units) || units.length === 0) errors.push({ path: `${path}.units`, value: protocol.units, message: 'protocol.units must be a non-empty ordered array.' });
  const seen = new Set<string>();
  units.forEach((unit:any, i:number) => {
    const up = `${path}.units[${i}]`;
    if (!unit || typeof unit !== 'object') { errors.push({ path: up, value: unit, message: 'Protocol unit must be an object.' }); return; }
    validateNoForbiddenRuntimeOrUserFields(unit, up, errors);
    for (const k of Object.keys(unit)) if (!['unitId','order','exerciseRef','prescription','reps','durationSec'].includes(k)) errors.push({ path: `${up}.${k}`, value: unit[k], message: `Unknown protocol unit field "${k}".` });
    if (typeof unit.unitId !== 'string' || unit.unitId.trim()==='') errors.push({ path: `${up}.unitId`, value: unit.unitId, message: 'unitId is required.' }); else if (seen.has(unit.unitId)) errors.push({ path: `${up}.unitId`, value: unit.unitId, message: 'unitId must be unique.' }); else seen.add(unit.unitId);
    if (unit.order !== i + 1) errors.push({ path: `${up}.order`, value: unit.order, message: 'unit order must be sequential starting at 1.' });
    if (typeof unit.exerciseRef !== 'string' || unit.exerciseRef.trim()==='') errors.push({ path: `${up}.exerciseRef`, value: unit.exerciseRef, message: 'exerciseRef is required.' });
    if (typeof unit.prescription !== 'string' || unit.prescription.trim()==='') errors.push({ path: `${up}.prescription`, value: unit.prescription, message: 'prescription is required.' });
    if (unit.durationSec != null && !isPositiveInteger(unit.durationSec)) errors.push({ path: `${up}.durationSec`, value: unit.durationSec, message: 'durationSec must be a positive integer when supplied.' });
  });
  const t = protocol.type;
  if (!['RepeatingInterval','WorkRecovery','AMRAP','ForTime','FixedRounds','Ladder','Chipper'].includes(t)) errors.push({ path: `${path}.type`, value: t, message: 'Unsupported protocol type.' });
  if (t === 'RepeatingInterval') { if (!isPositiveInteger(protocol.intervalCount)) errors.push({ path: `${path}.intervalCount`, value: protocol.intervalCount, message: 'intervalCount must be positive.' }); if (!isPositiveInteger(protocol.intervalDurationSec)) errors.push({ path: `${path}.intervalDurationSec`, value: protocol.intervalDurationSec, message: 'intervalDurationSec must be positive.' }); }
  if (t === 'WorkRecovery') { for (const k of ['rounds','workDurationSec','recoveryDurationSec']) if (!isPositiveInteger(protocol[k])) errors.push({ path: `${path}.${k}`, value: protocol[k], message: `${k} must be positive.` }); if (!Array.isArray(protocol.segments) || protocol.segments.length === 0) errors.push({ path: `${path}.segments`, value: protocol.segments, message: 'WorkRecovery requires ordered segments.' }); }
  if (t === 'AMRAP' && !isPositiveInteger(protocol.durationSec)) errors.push({ path: `${path}.durationSec`, value: protocol.durationSec, message: 'AMRAP durationSec must be positive.' });
  if (t === 'ForTime' && (typeof protocol.target !== 'string' || protocol.target.trim()==='')) errors.push({ path: `${path}.target`, value: protocol.target, message: 'ForTime target is required.' });
  if (t === 'ForTime' && protocol.timeCapSec != null && !isPositiveInteger(protocol.timeCapSec)) errors.push({ path: `${path}.timeCapSec`, value: protocol.timeCapSec, message: 'timeCapSec must be positive when supplied.' });
  if (t === 'FixedRounds' && !isPositiveInteger(protocol.rounds)) errors.push({ path: `${path}.rounds`, value: protocol.rounds, message: 'FixedRounds rounds must be positive.' });
  if (t === 'Ladder') { if (!isPositiveInteger(protocol.rounds)) errors.push({ path: `${path}.rounds`, value: protocol.rounds, message: 'Ladder rounds must be positive.' }); if (typeof protocol.progression !== 'string' || protocol.progression.trim()==='') errors.push({ path: `${path}.progression`, value: protocol.progression, message: 'Ladder progression is required.' }); }
  return ['RepeatingInterval','WorkRecovery','AMRAP','ForTime'].includes(t);
}

function validateSetMethod(setMethod: any, path: string, errors: ValidationError[]): void {
  if (setMethod === undefined || setMethod === null) return;
  if (!setMethod || typeof setMethod !== 'object' || typeof setMethod.type !== 'string') { errors.push({ path, value: setMethod, message: 'setMethod must be null or a discriminated object.' }); return; }
  validateNoForbiddenRuntimeOrUserFields(setMethod, path, errors);
  const allowed = setMethod.type === 'Cluster' ? ['type','clusters','repsPerCluster','intraClusterRestSec'] : setMethod.type === 'RestPause' ? ['type','activationReps','miniSets','restPauseRestSec'] : ['type'];
  Object.keys(setMethod).forEach(k => { if (!allowed.includes(k)) errors.push({ path: `${path}.${k}`, value: setMethod[k], message: `Unknown setMethod field "${k}".` }); });
  if (setMethod.type === 'Cluster') for (const k of ['clusters','repsPerCluster','intraClusterRestSec']) { if (!isPositiveInteger(setMethod[k])) errors.push({ path: `${path}.${k}`, value: setMethod[k], message: `${k} must be positive.` }); }
  else if (setMethod.type === 'RestPause') { if (typeof setMethod.activationReps !== 'string' || setMethod.activationReps.trim()==='') errors.push({ path: `${path}.activationReps`, value: setMethod.activationReps, message: 'activationReps is required.' }); for (const k of ['miniSets','restPauseRestSec']) if (!isPositiveInteger(setMethod[k])) errors.push({ path: `${path}.${k}`, value: setMethod[k], message: `${k} must be positive.` }); }
  else errors.push({ path: `${path}.type`, value: setMethod.type, message: 'setMethod type must be Cluster or RestPause.' });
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
    'blockType', 'blockOrder', 'blockLabel', 'restBetweenExercisesSec', 'restBetweenRoundsSec', 'protocol', 'exercises'
  ];

  const allowedExerciseKeys = [
    'exerciseId', 'exerciseName', 'exerciseOrderInBlock', 'targetSets', 'targetReps',
    'targetDurationSec', 'targetLoadValue', 'targetLoadUnit', 'targetLoadType',
    'targetRPE', 'recommendedRestSec', 'restAfterExerciseSec', 'coachingCues', 'setMethod'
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

    if (!block.blockType || !['Straight', 'Superset', 'Circuit', 'Complex'].includes(block.blockType)) {
      errors.push({
        path: `${blockPath}.blockType`,
        value: block.blockType,
        message: 'blockType must be one of: "Straight", "Superset", "Circuit", "Complex".'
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
    } else if (block.blockType === 'Superset' && block.exercises.length !== 2) {
      errors.push({
        path: `${blockPath}.exercises`,
        value: block.exercises.length,
        message: `Schema 4.0 Superset blocks must contain exactly 2 exercises. Found ${block.exercises.length}.`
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

    const blockOwnsClock = validateProtocol(block.protocol, `${blockPath}.protocol`, errors);
    if (block.protocol === undefined) { block.protocol = null; }
    if (block.blockType === 'Complex' && (!block.protocol || block.protocol.type !== 'FixedRounds')) {
      errors.push({ path: `${blockPath}.protocol`, value: block.protocol, message: 'Complex blocks require a FixedRounds protocol.' });
    }

    const exOrdersInBlock: number[] = [];

    block.exercises.forEach((ex: any, exIdx: number) => {
      const exPath = `${blockPath}.exercises[${exIdx}]`;
      if (!ex || typeof ex !== 'object') {
        errors.push({ path: exPath, value: ex, message: 'Exercise must be a JSON object.' });
        return;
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

      if (typeof ex.coachingCues !== 'string' || ex.coachingCues.trim() === '') {
        errors.push({ path: `${exPath}.coachingCues`, value: ex.coachingCues, message: 'coachingCues is required and must be non-empty.' });
      } else if (ex.coachingCues.length > 4096) {
        errors.push({ path: `${exPath}.coachingCues`, value: ex.coachingCues, message: 'coachingCues cannot exceed 4096 characters.' });
      }
      const exerciseOwnsClock = validateProtocol(ex.protocol, `${exPath}.protocol`, errors);
      if (blockOwnsClock && exerciseOwnsClock) { errors.push({ path: `${exPath}.protocol`, value: ex.protocol, message: 'Nested clock-owning protocols are not supported.' }); }
      validateSetMethod(ex.setMethod, `${exPath}.setMethod`, errors);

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

      let resolvedEx: any = null;

      if (ex.exerciseId) {
        resolvedEx = canonicalExercises.find(c => c.exerciseId === ex.exerciseId);
        if (!resolvedEx) {
          errors.push({
            path: `${exPath}.exerciseId`,
            value: ex.exerciseId,
            message: `Exercise ID "${ex.exerciseId}" not found in canonical exercise library.`
          });
          continue;
        }

        if (
          typeof ex.exerciseName !== 'string' ||
          resolvedEx.exerciseName.trim() !== ex.exerciseName.trim()
        ) {
          errors.push({
            path: `${exPath}.exerciseName`,
            value: ex.exerciseName,
            message: `Exercise ID "${ex.exerciseId}" must be paired with the exact canonical name "${resolvedEx.exerciseName}".`
          });
          continue;
        }
      } else {
        const suppliedNormalized = ex.exerciseName.trim();
        const exactMatches = canonicalExercises.filter(
          c => c.exerciseName && c.exerciseName.trim() === suppliedNormalized
        );

        if (exactMatches.length === 1) {
          resolvedEx = exactMatches[0];
        } else if (exactMatches.length > 1) {
          errors.push({
            path: `${exPath}.exerciseName`,
            value: ex.exerciseName,
            message: `Ambiguous match: Multiple exact exercises found for "${ex.exerciseName}".`,
            candidates: exactMatches.map(c => c.exerciseName)
          });
          continue;
        } else {
          const suppliedLower = suppliedNormalized.toLowerCase();
          const caseInsensitiveMatches = canonicalExercises.filter(
            c => c.exerciseName && c.exerciseName.trim().toLowerCase() === suppliedLower
          );

          if (caseInsensitiveMatches.length === 1) {
            resolvedEx = caseInsensitiveMatches[0];
          } else if (caseInsensitiveMatches.length > 1) {
            errors.push({
              path: `${exPath}.exerciseName`,
              value: ex.exerciseName,
              message: `Ambiguous match: Multiple case-insensitive exercises found for "${ex.exerciseName}".`,
              candidates: caseInsensitiveMatches.map(c => c.exerciseName)
            });
            continue;
          } else {
            errors.push({
              path: `${exPath}.exerciseName`,
              value: ex.exerciseName,
              message: `No matching exercise found in canonical library for "${ex.exerciseName}".`
            });
            continue;
          }
        }
      }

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
          coachingCues: ex.coachingCues,
          exerciseNotes: '',
          protocol: ex.protocol ?? block.protocol ?? null,
          setMethod: ex.setMethod ?? null,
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
