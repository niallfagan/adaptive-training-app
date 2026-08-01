import { stableSerialize, type ImportSource, type ImportWorkoutType } from './workoutImportCore';
import {
  validateProtocolBlock,
  validateSchema4PrescriptionOwnership,
  type BlockProtocol,
  type IntraSetProtocol,
  type ProtocolBlockType,
} from './protocols';

export interface Schema4CanonicalExercise {
  exerciseId: string;
  exerciseName: string;
  active?: boolean;
}

export interface Schema4ValidationError {
  path: string;
  value: unknown;
  message: string;
  candidates?: string[];
}

export interface Schema4SetPrescription {
  setNumber: number;
  protocol: IntraSetProtocol;
}

export interface Schema4MappedExercise {
  exerciseId: string;
  exerciseNameSnapshot: string;
  exerciseOrderInBlock: number;
  targetSets: number;
  targetReps: string;
  targetDurationSec: number | null;
  targetLoadValue: number | null;
  targetLoadUnit: string | null;
  targetLoadType: string | null;
  targetRPE: number | null;
  recommendedRestSec: number | null;
  restAfterExerciseSec: number | null;
  coachingCues: string;
  setPrescriptions: Schema4SetPrescription[];
}

export interface Schema4MappedBlock {
  blockOrder: number;
  blockLabel: string | null;
  blockTitle: string | null;
  blockDescription: string | null;
  blockType: ProtocolBlockType;
  restBetweenExercisesSec: number | null;
  restBetweenRoundsSec: number | null;
  protocol: BlockProtocol | null;
  exercises: Schema4MappedExercise[];
}

export interface Schema4MappedPlan {
  kind: 'schema4';
  schemaVersion: '4.0';
  importRequestId: string;
  workoutName: string;
  workoutDate: string;
  workoutType: ImportWorkoutType;
  coachSummary: string;
  warmupPlan: string | null;
  cooldownPlan: string | null;
  readinessId: string | null;
  source: ImportSource;
  blocks: Schema4MappedBlock[];
}

export interface Schema4LocationSnapshot {
  trainingLocationId: string;
  trainingLocationNameSnapshot: string;
  equipmentIdsSnapshot: string[];
  loadCapabilitiesSnapshot: unknown;
}

export interface Schema4OperationCounts {
  blocks: number;
  exercises: number;
  sets: number;
  total: number;
}

export type Schema4TimestampFactory = () => unknown;

export interface Schema4ValidationResult {
  valid: boolean;
  errors: Schema4ValidationError[];
  mappedPayload?: Schema4MappedPlan;
  stats?: {
    totalBlocks: number;
    totalExercises: number;
    totalSets: number;
    totalOperations: number;
    exerciseNames: string[];
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

const isNonNegativeIntegerOrNull = (value: unknown): boolean =>
  value === undefined || value === null || (Number.isInteger(value) && (value as number) >= 0);

function resolveExercise(
  exercise: Record<string, unknown>,
  path: string,
  canonicalExercises: Schema4CanonicalExercise[],
  errors: Schema4ValidationError[],
): Schema4CanonicalExercise | null {
  const exerciseId = typeof exercise.exerciseId === 'string' ? exercise.exerciseId.trim() : '';
  const exerciseName = typeof exercise.exerciseName === 'string' ? exercise.exerciseName.trim() : '';
  if (!exerciseName) {
    errors.push({ path: `${path}.exerciseName`, value: exercise.exerciseName, message: 'exerciseName must be a non-empty canonical name.' });
    return null;
  }
  if (exerciseId) {
    const match = canonicalExercises.find(candidate => candidate.exerciseId === exerciseId);
    if (!match) {
      errors.push({ path: `${path}.exerciseId`, value: exerciseId, message: `Exercise ID "${exerciseId}" was not found in the canonical library.` });
      return null;
    }
    if (match.exerciseName.trim() !== exerciseName) {
      errors.push({ path: `${path}.exerciseName`, value: exerciseName, message: `Exercise ID "${exerciseId}" must be paired with the exact canonical name "${match.exerciseName}".` });
      return null;
    }
    return match;
  }
  const exact = canonicalExercises.filter(candidate => candidate.exerciseName.trim() === exerciseName);
  if (exact.length === 1) return exact[0];
  const insensitive = canonicalExercises.filter(candidate => candidate.exerciseName.trim().toLowerCase() === exerciseName.toLowerCase());
  if (insensitive.length === 1) return insensitive[0];
  const candidates = (exact.length ? exact : insensitive).map(candidate => candidate.exerciseName);
  errors.push({ path: `${path}.exerciseName`, value: exerciseName, message: candidates.length ? `Exercise name "${exerciseName}" is ambiguous.` : `No canonical exercise matches "${exerciseName}".`, candidates });
  return null;
}

export function looksLikeSchema4Workout(payload: unknown): boolean {
  if (!isRecord(payload)) return false;
  if (payload.schemaVersion === '4.0') return true;
  if (!Array.isArray(payload.blocks)) return false;
  return payload.blocks.some(block => isRecord(block) && (
    'protocol' in block ||
    block.blockType === 'Complex' ||
    (Array.isArray(block.exercises) && block.exercises.some(exercise => isRecord(exercise) && ('coachingCues' in exercise || 'setProtocols' in exercise)))
  ));
}

export function validateSchema4WorkoutPayload(
  payload: unknown,
  canonicalExercises: Schema4CanonicalExercise[],
): Schema4ValidationResult {
  const errors: Schema4ValidationError[] = [];
  if (!isRecord(payload)) return { valid: false, errors: [{ path: 'payload', value: payload, message: 'Payload must be a JSON object.' }] };
  const allowedTop = new Set(['schemaVersion', 'importRequestId', 'workoutName', 'workoutDate', 'workoutType', 'coachSummary', 'warmupPlan', 'cooldownPlan', 'readinessId', 'source', 'blocks']);
  for (const key of Object.keys(payload)) if (!allowedTop.has(key)) errors.push({ path: key, value: payload[key], message: `Unknown top-level field "${key}".` });
  if (payload.schemaVersion !== undefined && payload.schemaVersion !== '4.0') errors.push({ path: 'schemaVersion', value: payload.schemaVersion, message: 'schemaVersion must be "4.0" when supplied.' });
  for (const message of validateSchema4PrescriptionOwnership(payload)) errors.push({ path: 'payload', value: null, message });
  for (const field of ['importRequestId', 'workoutName', 'workoutDate', 'workoutType', 'coachSummary'] as const) {
    if (typeof payload[field] !== 'string' || !payload[field].trim()) errors.push({ path: field, value: payload[field], message: `${field} must be a non-empty string.` });
  }
  if (typeof payload.importRequestId === 'string' && (payload.importRequestId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(payload.importRequestId))) errors.push({ path: 'importRequestId', value: payload.importRequestId, message: 'importRequestId must be alphanumeric/dash/underscore and at most 128 characters.' });
  if (typeof payload.workoutDate === 'string' && !isDate(payload.workoutDate)) errors.push({ path: 'workoutDate', value: payload.workoutDate, message: 'workoutDate must be a real YYYY-MM-DD date.' });
  if (typeof payload.workoutType === 'string' && !['Strength', 'Bike', 'Mobility', 'Recovery', 'Other'].includes(payload.workoutType)) errors.push({ path: 'workoutType', value: payload.workoutType, message: 'workoutType is not supported.' });
  if (payload.source !== undefined && !['Custom GPT', 'Manual', 'Imported', 'Other'].includes(String(payload.source))) errors.push({ path: 'source', value: payload.source, message: 'source is not supported.' });
  for (const field of ['warmupPlan', 'cooldownPlan'] as const) if (payload[field] !== undefined && payload[field] !== null && typeof payload[field] !== 'string') errors.push({ path: field, value: payload[field], message: `${field} must be a string or null.` });
  if (!Array.isArray(payload.blocks) || payload.blocks.length === 0) return { valid: false, errors: [...errors, { path: 'blocks', value: payload.blocks, message: 'blocks must be a non-empty array.' }] };
  if (payload.blocks.length > 50) errors.push({ path: 'blocks', value: payload.blocks.length, message: 'blocks may contain at most 50 entries.' });

  const mappedBlocks: Schema4MappedBlock[] = [];
  const exerciseNames: string[] = [];
  const blockOrders: number[] = [];
  let totalSets = 0;
  const allowedBlock = new Set(['blockOrder', 'blockLabel', 'blockTitle', 'blockDescription', 'blockType', 'restBetweenExercisesSec', 'restBetweenRoundsSec', 'protocol', 'exercises']);
  const allowedExercise = new Set(['exerciseId', 'exerciseName', 'exerciseOrderInBlock', 'targetSets', 'targetReps', 'targetDurationSec', 'targetLoadValue', 'targetLoadUnit', 'targetLoadType', 'targetRPE', 'recommendedRestSec', 'restAfterExerciseSec', 'coachingCues', 'setProtocols']);

  payload.blocks.forEach((rawBlock, blockIndex) => {
    const blockPath = `blocks[${blockIndex}]`;
    if (!isRecord(rawBlock)) {
      errors.push({ path: blockPath, value: rawBlock, message: 'Block must be a JSON object.' });
      return;
    }
    for (const key of Object.keys(rawBlock)) if (!allowedBlock.has(key)) errors.push({ path: `${blockPath}.${key}`, value: rawBlock[key], message: `Unknown block field "${key}".` });
    if (!Number.isInteger(rawBlock.blockOrder) || (rawBlock.blockOrder as number) < 1) errors.push({ path: `${blockPath}.blockOrder`, value: rawBlock.blockOrder, message: 'blockOrder must be a positive integer.' });
    else blockOrders.push(rawBlock.blockOrder as number);
    if (!['Straight', 'Superset', 'Circuit', 'Complex'].includes(String(rawBlock.blockType))) errors.push({ path: `${blockPath}.blockType`, value: rawBlock.blockType, message: 'blockType must be Straight, Superset, Circuit, or Complex.' });
    for (const field of ['blockLabel', 'blockTitle', 'blockDescription'] as const) if (rawBlock[field] !== undefined && rawBlock[field] !== null && typeof rawBlock[field] !== 'string') errors.push({ path: `${blockPath}.${field}`, value: rawBlock[field], message: `${field} must be a string or null.` });
    for (const field of ['restBetweenExercisesSec', 'restBetweenRoundsSec'] as const) if (!isNonNegativeIntegerOrNull(rawBlock[field])) errors.push({ path: `${blockPath}.${field}`, value: rawBlock[field], message: `${field} must be a non-negative integer or null.` });
    if (!Array.isArray(rawBlock.exercises) || rawBlock.exercises.length === 0) {
      errors.push({ path: `${blockPath}.exercises`, value: rawBlock.exercises, message: 'exercises must be a non-empty array.' });
      return;
    }
    if (rawBlock.exercises.length > 50) errors.push({ path: `${blockPath}.exercises`, value: rawBlock.exercises.length, message: 'A block may contain at most 50 exercises.' });
    const mappedExercises: Schema4MappedExercise[] = [];
    const exerciseOrders: number[] = [];
    rawBlock.exercises.forEach((rawExercise, exerciseIndex) => {
      const exercisePath = `${blockPath}.exercises[${exerciseIndex}]`;
      if (!isRecord(rawExercise)) {
        errors.push({ path: exercisePath, value: rawExercise, message: 'Exercise must be a JSON object.' });
        return;
      }
      for (const key of Object.keys(rawExercise)) if (!allowedExercise.has(key)) errors.push({ path: `${exercisePath}.${key}`, value: rawExercise[key], message: `Unknown exercise field "${key}".` });
      const canonical = resolveExercise(rawExercise, exercisePath, canonicalExercises, errors);
      if (!Number.isInteger(rawExercise.exerciseOrderInBlock) || (rawExercise.exerciseOrderInBlock as number) < 1) errors.push({ path: `${exercisePath}.exerciseOrderInBlock`, value: rawExercise.exerciseOrderInBlock, message: 'exerciseOrderInBlock must be a positive integer.' });
      else exerciseOrders.push(rawExercise.exerciseOrderInBlock as number);
      if (!Number.isInteger(rawExercise.targetSets) || (rawExercise.targetSets as number) < 1 || (rawExercise.targetSets as number) > 100) errors.push({ path: `${exercisePath}.targetSets`, value: rawExercise.targetSets, message: 'targetSets must be an integer from 1 through 100.' });
      if (typeof rawExercise.targetReps !== 'string' || !rawExercise.targetReps.trim()) errors.push({ path: `${exercisePath}.targetReps`, value: rawExercise.targetReps, message: 'targetReps must be a non-empty string.' });
      if (typeof rawExercise.coachingCues !== 'string' || !rawExercise.coachingCues.trim()) errors.push({ path: `${exercisePath}.coachingCues`, value: rawExercise.coachingCues, message: 'coachingCues must be a non-empty string.' });
      for (const field of ['targetDurationSec', 'recommendedRestSec', 'restAfterExerciseSec'] as const) if (!isNonNegativeIntegerOrNull(rawExercise[field])) errors.push({ path: `${exercisePath}.${field}`, value: rawExercise[field], message: `${field} must be a non-negative integer or null.` });
      if (rawExercise.targetLoadValue !== undefined && rawExercise.targetLoadValue !== null && (typeof rawExercise.targetLoadValue !== 'number' || !Number.isFinite(rawExercise.targetLoadValue))) errors.push({ path: `${exercisePath}.targetLoadValue`, value: rawExercise.targetLoadValue, message: 'targetLoadValue must be a finite number or null.' });
      for (const field of ['targetLoadUnit', 'targetLoadType'] as const) if (rawExercise[field] !== undefined && rawExercise[field] !== null && (typeof rawExercise[field] !== 'string' || !rawExercise[field].trim())) errors.push({ path: `${exercisePath}.${field}`, value: rawExercise[field], message: `${field} must be a non-empty string or null.` });
      if (typeof rawExercise.targetLoadValue === 'number' && (typeof rawExercise.targetLoadUnit !== 'string' || !rawExercise.targetLoadUnit.trim() || typeof rawExercise.targetLoadType !== 'string' || !rawExercise.targetLoadType.trim())) errors.push({ path: `${exercisePath}.targetLoadValue`, value: rawExercise.targetLoadValue, message: 'Numeric targetLoadValue requires non-empty targetLoadUnit and targetLoadType.' });
      if ((rawExercise.targetLoadValue === null || rawExercise.targetLoadValue === undefined) && (rawExercise.targetLoadUnit !== null && rawExercise.targetLoadUnit !== undefined || rawExercise.targetLoadType !== null && rawExercise.targetLoadType !== undefined)) errors.push({ path: `${exercisePath}.targetLoadUnit`, value: rawExercise.targetLoadUnit, message: 'targetLoadUnit and targetLoadType must be null when targetLoadValue is null.' });
      if (rawExercise.targetRPE !== undefined && rawExercise.targetRPE !== null && (typeof rawExercise.targetRPE !== 'number' || rawExercise.targetRPE < 1 || rawExercise.targetRPE > 10)) errors.push({ path: `${exercisePath}.targetRPE`, value: rawExercise.targetRPE, message: 'targetRPE must be between 1 and 10 or null.' });
      if (rawExercise.setProtocols !== undefined && !Array.isArray(rawExercise.setProtocols)) errors.push({ path: `${exercisePath}.setProtocols`, value: rawExercise.setProtocols, message: 'setProtocols must be an array.' });
      const setPrescriptions: Schema4SetPrescription[] = [];
      for (const [setIndex, rawSetProtocol] of (Array.isArray(rawExercise.setProtocols) ? rawExercise.setProtocols : []).entries()) {
        const setPath = `${exercisePath}.setProtocols[${setIndex}]`;
        if (!isRecord(rawSetProtocol) || Object.keys(rawSetProtocol).some(key => !['setNumber', 'protocol'].includes(key)) || !isRecord(rawSetProtocol.protocol)) {
          errors.push({ path: setPath, value: rawSetProtocol, message: 'Each set protocol must contain only setNumber and protocol.' });
          continue;
        }
        setPrescriptions.push({ setNumber: rawSetProtocol.setNumber as number, protocol: rawSetProtocol.protocol as unknown as IntraSetProtocol });
      }
      if (canonical && Number.isInteger(rawExercise.exerciseOrderInBlock) && Number.isInteger(rawExercise.targetSets)) {
        mappedExercises.push({
          exerciseId: canonical.exerciseId,
          exerciseNameSnapshot: canonical.exerciseName,
          exerciseOrderInBlock: rawExercise.exerciseOrderInBlock as number,
          targetSets: rawExercise.targetSets as number,
          targetReps: rawExercise.targetReps as string,
          targetDurationSec: (rawExercise.targetDurationSec as number | null | undefined) ?? null,
          targetLoadValue: (rawExercise.targetLoadValue as number | null | undefined) ?? null,
          targetLoadUnit: (rawExercise.targetLoadUnit as string | null | undefined) ?? null,
          targetLoadType: (rawExercise.targetLoadType as string | null | undefined) ?? null,
          targetRPE: (rawExercise.targetRPE as number | null | undefined) ?? null,
          recommendedRestSec: (rawExercise.recommendedRestSec as number | null | undefined) ?? null,
          restAfterExerciseSec: (rawExercise.restAfterExerciseSec as number | null | undefined) ?? null,
          coachingCues: rawExercise.coachingCues as string,
          setPrescriptions,
        });
        exerciseNames.push(canonical.exerciseName);
        totalSets += rawExercise.targetSets as number;
      }
    });
    exerciseOrders.sort((left, right) => left - right);
    if (exerciseOrders.some((order, index) => order !== index + 1)) errors.push({ path: `${blockPath}.exercises`, value: exerciseOrders, message: 'exerciseOrderInBlock values must be sequential from 1.' });
    mappedExercises.sort((left, right) => left.exerciseOrderInBlock - right.exerciseOrderInBlock);
    const protocol = rawBlock.protocol === undefined ? null : rawBlock.protocol as BlockProtocol | null;
    const protocolErrors = validateProtocolBlock({ blockOrder: rawBlock.blockOrder as number, blockType: rawBlock.blockType as ProtocolBlockType, protocol, exercises: mappedExercises.map(exercise => ({ exerciseOrderInBlock: exercise.exerciseOrderInBlock, targetSets: exercise.targetSets, coachingCues: exercise.coachingCues, setProtocols: exercise.setPrescriptions })) });
    for (const message of protocolErrors) errors.push({ path: blockPath, value: rawBlock, message });
    mappedBlocks.push({ blockOrder: rawBlock.blockOrder as number, blockLabel: (rawBlock.blockLabel as string | null | undefined) ?? null, blockTitle: (rawBlock.blockTitle as string | null | undefined) ?? null, blockDescription: (rawBlock.blockDescription as string | null | undefined) ?? null, blockType: rawBlock.blockType as ProtocolBlockType, restBetweenExercisesSec: (rawBlock.restBetweenExercisesSec as number | null | undefined) ?? null, restBetweenRoundsSec: (rawBlock.restBetweenRoundsSec as number | null | undefined) ?? null, protocol, exercises: mappedExercises });
  });
  blockOrders.sort((left, right) => left - right);
  if (blockOrders.some((order, index) => order !== index + 1)) errors.push({ path: 'blocks', value: blockOrders, message: 'blockOrder values must be sequential from 1.' });
  const totalExercises = mappedBlocks.reduce((sum, block) => sum + block.exercises.length, 0);
  const totalOperations = 2 + mappedBlocks.length + totalExercises + totalSets;
  if (totalOperations > 500) errors.push({ path: 'blocks', value: totalOperations, message: `Total Firestore operations (${totalOperations}) exceeds the transaction limit of 500.` });
  if (errors.length) return { valid: false, errors };
  mappedBlocks.sort((left, right) => left.blockOrder - right.blockOrder);
  return {
    valid: true,
    errors: [],
    mappedPayload: {
      kind: 'schema4', schemaVersion: '4.0', importRequestId: payload.importRequestId as string,
      workoutName: payload.workoutName as string, workoutDate: payload.workoutDate as string,
      workoutType: payload.workoutType as ImportWorkoutType, coachSummary: payload.coachSummary as string,
      warmupPlan: (payload.warmupPlan as string | null | undefined) ?? null,
      cooldownPlan: (payload.cooldownPlan as string | null | undefined) ?? null,
      readinessId: (payload.readinessId as string | null | undefined) ?? null,
      source: (payload.source ?? 'Imported') as ImportSource, blocks: mappedBlocks,
    },
    stats: { totalBlocks: mappedBlocks.length, totalExercises, totalSets, totalOperations, exerciseNames },
  };
}

export function serializeSchema4Plan(plan: Schema4MappedPlan): string {
  return stableSerialize({
    schemaVersion: '4.0', workoutName: plan.workoutName, workoutDate: plan.workoutDate,
    workoutType: plan.workoutType, coachSummary: plan.coachSummary, warmupPlan: plan.warmupPlan,
    cooldownPlan: plan.cooldownPlan, readinessId: plan.readinessId, source: plan.source,
    blocks: [...plan.blocks].sort((a, b) => a.blockOrder - b.blockOrder).map(block => ({
      blockOrder: block.blockOrder, blockLabel: block.blockLabel, blockTitle: block.blockTitle,
      blockDescription: block.blockDescription, blockType: block.blockType,
      restBetweenExercisesSec: block.restBetweenExercisesSec, restBetweenRoundsSec: block.restBetweenRoundsSec,
      protocol: block.protocol,
      exercises: [...block.exercises].sort((a, b) => a.exerciseOrderInBlock - b.exerciseOrderInBlock).map(exercise => ({
        ...exercise, setPrescriptions: [...exercise.setPrescriptions].sort((a, b) => a.setNumber - b.setNumber),
      })),
    })),
  });
}

export function countSchema4PersistenceOperations(plan: Schema4MappedPlan): Schema4OperationCounts {
  const blocks = plan.blocks.length;
  const exercises = plan.blocks.reduce((sum, block) => sum + block.exercises.length, 0);
  const sets = plan.blocks.reduce(
    (sum, block) => sum + block.exercises.reduce(
      (exerciseSum, exercise) => exerciseSum + exercise.targetSets,
      0,
    ),
    0,
  );
  return {blocks, exercises, sets, total: 2 + blocks + exercises + sets};
}

export function schema4BlockId(block: Schema4MappedBlock): string {
  return `block_${block.blockOrder}`;
}

export function schema4ExerciseId(exercise: Schema4MappedExercise): string {
  return `ex_${exercise.exerciseId}_${exercise.exerciseOrderInBlock}`;
}

export function schema4SetId(setNumber: number): string {
  return `set_${setNumber}`;
}

export function buildSchema4WorkoutDocument(input: {
  plan: Schema4MappedPlan;
  workoutId: string;
  readinessId: string | null;
  location: Schema4LocationSnapshot;
  timestamp: Schema4TimestampFactory;
  isTestWorkout?: boolean;
}): Record<string, unknown> {
  const {plan, workoutId, readinessId, location, timestamp} = input;
  return {
    workoutId,
    workoutName: plan.workoutName,
    workoutDate: plan.workoutDate,
    workoutType: plan.workoutType,
    workoutStatus: 'Planned',
    planVersion: 1,
    startedAt: null,
    completedAt: null,
    readinessId,
    trainingLocationId: location.trainingLocationId,
    trainingLocationNameSnapshot: location.trainingLocationNameSnapshot,
    equipmentIdsSnapshot: [...location.equipmentIdsSnapshot],
    loadCapabilitiesSnapshot: location.loadCapabilitiesSnapshot,
    sessionRPE: null,
    howFeltPainIssues: '',
    workoutNotes: '',
    coachSummary: plan.coachSummary,
    warmupPlan: plan.warmupPlan,
    cooldownPlan: plan.cooldownPlan,
    source: plan.source,
    schemaVersion: '4.0',
    activeProtocolClaim: null,
    ...(input.isTestWorkout === true ? {isTestWorkout: true} : {}),
    createdAt: timestamp(),
    updatedAt: timestamp(),
  };
}

export function buildSchema4BlockDocument(
  block: Schema4MappedBlock,
  timestamp: Schema4TimestampFactory,
): Record<string, unknown> {
  return {
    blockId: schema4BlockId(block),
    blockOrder: block.blockOrder,
    blockLabel: block.blockLabel,
    blockTitle: block.blockTitle,
    blockDescription: block.blockDescription,
    blockType: block.blockType,
    restBetweenExercisesSec: block.restBetweenExercisesSec,
    restBetweenRoundsSec: block.restBetweenRoundsSec,
    protocol: block.protocol,
    lifecycleState: 'NotStarted',
    currentAttemptId: null,
    result: null,
    createdAt: timestamp(),
    updatedAt: timestamp(),
  };
}

export function buildSchema4ExerciseDocument(
  exercise: Schema4MappedExercise,
  timestamp: Schema4TimestampFactory,
): Record<string, unknown> {
  return {
    workoutExerciseId: schema4ExerciseId(exercise),
    exerciseId: exercise.exerciseId,
    exerciseNameSnapshot: exercise.exerciseNameSnapshot,
    exerciseOrderInBlock: exercise.exerciseOrderInBlock,
    targetSets: exercise.targetSets,
    targetReps: exercise.targetReps,
    targetDurationSec: exercise.targetDurationSec,
    targetLoadValue: exercise.targetLoadValue,
    targetLoadUnit: exercise.targetLoadUnit,
    targetLoadType: exercise.targetLoadType,
    targetRPE: exercise.targetRPE,
    recommendedRestSec: exercise.recommendedRestSec,
    restAfterExerciseSec: exercise.restAfterExerciseSec,
    coachingCues: exercise.coachingCues,
    exerciseNotes: '',
    createdAt: timestamp(),
    updatedAt: timestamp(),
  };
}

export function buildSchema4SetDocument(
  exercise: Schema4MappedExercise,
  setNumber: number,
  timestamp: Schema4TimestampFactory,
): Record<string, unknown> {
  const protocol = exercise.setPrescriptions.find(item => item.setNumber === setNumber)?.protocol ?? null;
  return {
    setId: schema4SetId(setNumber),
    setNumber,
    protocol,
    ...(protocol ? {lifecycleState: 'NotStarted', currentAttemptId: null, result: null} : {}),
    unitStatus: 'Unrecorded',
    actualLoadValue: null,
    actualLoadUnit: null,
    actualReps: null,
    actualDurationSec: null,
    actualRPE: null,
    completedAt: null,
    updatedAt: timestamp(),
  };
}

export function buildSchema4ImportReceiptDocument(input: {
  importRequestId: string;
  workoutId: string;
  payloadHash: string;
  timestamp: Schema4TimestampFactory;
}): Record<string, unknown> {
  return {
    importRequestId: input.importRequestId,
    workoutId: input.workoutId,
    payloadHash: input.payloadHash,
    status: 'Completed',
    schemaVersion: '1.0',
    workoutSchemaVersion: '4.0',
    createdAt: input.timestamp(),
  };
}
