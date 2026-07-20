export type ImportWorkoutType =
  | 'Strength'
  | 'Bike'
  | 'Mobility'
  | 'Recovery'
  | 'Other';

export type ImportBlockType =
  | 'Straight'
  | 'Superset'
  | 'Circuit';

export type ImportCompletionStatus =
  | 'Pending'
  | 'Completed'
  | 'Skipped';

export type ImportSource =
  | 'Custom GPT'
  | 'Manual'
  | 'Imported'
  | 'Other';

export interface ImportSetPayload {
  setNumber: number;
  completionStatus: ImportCompletionStatus;
  actualLoadValue: number | null;
  actualLoadUnit: string | null;
  actualLoadType: string | null;
  actualReps: number | null;
  actualDurationSec: number | null;
  actualRPE: number | null;
  substitutionNotes?: string;
  notes?: string;
}

export interface ImportExercisePayload {
  exerciseId: string;
  exerciseNameSnapshot: string;
  exerciseOrder: number;
  targetSets?: number | null;
  targetReps?: string | null;
  targetDurationSec?: number | null;
  recommendedRestSec?: number | null;
  restBetweenExercisesSec?: number | null;
  restBetweenRoundsSec?: number | null;
  restAfterExerciseSec?: number | null;
  targetLoadValue?: number | null;
  targetLoadUnit?: string | null;
  targetLoadType?: string | null;
  targetRPE?: number | null;
  displayedTechniqueCue?: string | null;
  sessionCoaching?: string | null;
  blockLabel?: string | null;
  blockType?: ImportBlockType | null;
  blockOrder?: number | null;
  exerciseOrderInBlock?: number | null;
  nextSessionAdjustment?: string | null;
  substitutedFromExerciseId?: string | null;
  substitutionReason?: string | null;
  legacyCoachNotes?: string | null;
  sets: ImportSetPayload[];
}

export interface ImportWorkoutPayload {
  importRequestId: string;
  workoutName: string;
  workoutDate: string;
  workoutType: ImportWorkoutType;
  coachSummary: string;
  warmupPlan?: string | null;
  cooldownPlan?: string | null;
  readinessId?: string | null;
  source?: ImportSource | null;
  exercises: ImportExercisePayload[];
}

function normalizeString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized === '' ? null : normalized;
}

function normalizeNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isNaN(value) ? null : value;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function normalizeSource(source: unknown): ImportSource {
  const normalized = normalizeString(source);

  if (
    normalized === 'Custom GPT' ||
    normalized === 'Manual' ||
    normalized === 'Imported' ||
    normalized === 'Other'
  ) {
    return normalized;
  }

  return 'Imported';
}

/**
 * Stable serializer for deterministic hashes.
 *
 * Object keys are sorted. Array order is retained.
 * Undefined is normalized to null to preserve the existing importer behavior.
 */
export function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(item => stableSerialize(item)).join(',')}]`;
  }

  if (typeof value === 'object') {
    const objectValue = value as Record<string, unknown>;

    const members = Object.keys(objectValue)
      .sort()
      .map(
        key =>
          `${JSON.stringify(key)}:${stableSerialize(objectValue[key])}`
      );

    return `{${members.join(',')}}`;
  }

  return JSON.stringify(String(value));
}

/**
 * SHA-256 based on the Web Crypto API.
 *
 * Supported by modern browsers and the Node.js 22 runtime used by
 * Cloud Functions. This avoids bundling Node's "crypto" module into
 * the browser build.
 */
export async function computeSha256(text: string): Promise<string> {
  const cryptoObject = globalThis.crypto;

  if (!cryptoObject?.subtle) {
    throw new Error(
      'SHA-256 hashing is not supported in this runtime environment.'
    );
  }

  const encoded = new TextEncoder().encode(text);
  const digest = await cryptoObject.subtle.digest('SHA-256', encoded);

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Produces the exact canonical payload representation used by existing
 * WorkoutImport receipts.
 *
 * importRequestId, generated IDs, timestamps, set actuals, and UI state
 * are intentionally excluded.
 */
export function sanitizeAndSerializePayload(
  payload: ImportWorkoutPayload
): string {
  const blockMap = new Map<
    string,
    {
      blockType: string | null;
      blockOrder: number | null;
      blockLabel: string | null;
      restBetweenExercisesSec: number | null;
      restBetweenRoundsSec: number | null;
      exercises: Array<{
        exerciseId: string | null;
        exerciseNameSnapshot: string | null;
        exerciseOrderInBlock: number | null;
        targetSets: number | null;
        targetReps: string | null;
        targetDurationSec: number | null;
        targetLoadValue: number | null;
        targetLoadUnit: string | null;
        targetLoadType: string | null;
        targetRPE: number | null;
        recommendedRestSec: number | null;
        restAfterExerciseSec: number | null;
        displayedTechniqueCue: string | null;
        sessionCoaching: string | null;
      }>;
    }
  >();

  for (const exercise of payload.exercises ?? []) {
    const blockOrder = normalizeNumber(exercise.blockOrder);
    const blockLabel = normalizeString(exercise.blockLabel);
    const key = `${blockOrder ?? 0}_${blockLabel ?? ''}`;

    let block = blockMap.get(key);

    if (!block) {
      block = {
        blockType: normalizeString(exercise.blockType),
        blockOrder,
        blockLabel,
        restBetweenExercisesSec: normalizeNumber(
          exercise.restBetweenExercisesSec
        ),
        restBetweenRoundsSec: normalizeNumber(
          exercise.restBetweenRoundsSec
        ),
        exercises: []
      };

      blockMap.set(key, block);
    }

    block.exercises.push({
      exerciseId: normalizeString(exercise.exerciseId),
      exerciseNameSnapshot: normalizeString(
        exercise.exerciseNameSnapshot
      ),
      exerciseOrderInBlock: normalizeNumber(
        exercise.exerciseOrderInBlock
      ),
      targetSets: normalizeNumber(exercise.targetSets),
      targetReps: normalizeString(exercise.targetReps),
      targetDurationSec: normalizeNumber(exercise.targetDurationSec),
      targetLoadValue: normalizeNumber(exercise.targetLoadValue),
      targetLoadUnit: normalizeString(exercise.targetLoadUnit),
      targetLoadType: normalizeString(exercise.targetLoadType),
      targetRPE: normalizeNumber(exercise.targetRPE),
      recommendedRestSec: normalizeNumber(
        exercise.recommendedRestSec
      ),
      restAfterExerciseSec: normalizeNumber(
        exercise.restAfterExerciseSec
      ),
      displayedTechniqueCue: normalizeString(
        exercise.displayedTechniqueCue
      ),
      sessionCoaching: normalizeString(exercise.sessionCoaching)
    });
  }

  const sortedBlocks = Array.from(blockMap.values()).sort(
    (left, right) => {
      const orderDifference =
        (left.blockOrder ?? 0) - (right.blockOrder ?? 0);

      if (orderDifference !== 0) {
        return orderDifference;
      }

      return (left.blockLabel ?? '').localeCompare(
        right.blockLabel ?? ''
      );
    }
  );

  for (const block of sortedBlocks) {
    block.exercises.sort(
      (left, right) =>
        (left.exerciseOrderInBlock ?? 0) -
        (right.exerciseOrderInBlock ?? 0)
    );
  }

  return stableSerialize({
    workoutName: normalizeString(payload.workoutName),
    workoutDate: normalizeString(payload.workoutDate),
    workoutType: normalizeString(payload.workoutType),
    coachSummary: normalizeString(payload.coachSummary),
    warmupPlan: normalizeString(payload.warmupPlan),
    cooldownPlan: normalizeString(payload.cooldownPlan),
    readinessId: normalizeString(payload.readinessId),
    source: normalizeSource(payload.source),
    blocks: sortedBlocks
  });
}

/** Canonical schema-4 plan preserves authoritative block protocol attachment for hashing. */
export function canonicalizeSchema4Plan(payload: { workoutName: unknown; workoutDate: unknown; workoutType: unknown; blocks: unknown[] }) {
  return { schemaVersion: '4.0' as const, workoutName: normalizeString(payload.workoutName), workoutDate: normalizeString(payload.workoutDate), workoutType: normalizeString(payload.workoutType), blocks: payload.blocks.map(block => ({ ...(block as Record<string, unknown>), protocol: (block as Record<string, unknown>).protocol ?? null })) };
}

export function sanitizeAndSerializeSchema4Payload(payload: { workoutName: unknown; workoutDate: unknown; workoutType: unknown; blocks: unknown[] }): string {
  return stableSerialize(canonicalizeSchema4Plan(payload));
}

import type { BlockProtocol, IntraSetProtocol } from './protocols';

export interface Schema3MappedPlan { kind: 'schema3'; payload: ImportWorkoutPayload; }
export interface Schema4SetPrescription { setNumber:number; protocol: IntraSetProtocol; }
export interface Schema4MappedExercise {
  exerciseId:string; exerciseNameSnapshot:string; exerciseOrderInBlock:number;
  targetSets:number; targetReps:string; targetDurationSec:number; targetLoadValue:number|null;
  targetLoadUnit:string|null; targetLoadType:string|null; targetRPE:number;
  recommendedRestSec:number|null; restAfterExerciseSec:number|null; coachingCues:string;
  setPrescriptions: Schema4SetPrescription[];
}
export interface Schema4MappedBlock {
  blockOrder:number; blockLabel:string|null; blockType:'Straight'|'Superset'|'Circuit'|'Complex';
  restBetweenExercisesSec:number|null; restBetweenRoundsSec:number|null; protocol:BlockProtocol|null;
  exercises:Schema4MappedExercise[];
}
export interface Schema4MappedPlan {
  kind:'schema4'; schemaVersion:'4.0'; importRequestId:string; workoutName:string; workoutDate:string;
  workoutType:ImportWorkoutType; coachSummary:string; warmupPlan:string|null; cooldownPlan:string|null;
  readinessId:string|null; source:ImportSource; blocks:Schema4MappedBlock[];
}
export type MappedWorkoutPlan = Schema3MappedPlan | Schema4MappedPlan;

/** Canonical schema-4 hash input: ordered prescription only, never request/runtime state. */
export function sanitizeAndSerializeSchema4MappedPlan(plan: Schema4MappedPlan): string {
  return stableSerialize({
    schemaVersion: '4.0', workoutName: plan.workoutName, workoutDate: plan.workoutDate,
    workoutType: plan.workoutType, coachSummary: plan.coachSummary, warmupPlan: plan.warmupPlan,
    cooldownPlan: plan.cooldownPlan, readinessId: plan.readinessId, source: plan.source,
    blocks: [...plan.blocks].sort((a, b) => a.blockOrder - b.blockOrder).map(block => ({
      blockOrder: block.blockOrder, blockLabel: block.blockLabel, blockType: block.blockType,
      restBetweenExercisesSec: block.restBetweenExercisesSec, restBetweenRoundsSec: block.restBetweenRoundsSec,
      protocol: block.protocol,
      exercises: [...block.exercises].sort((a, b) => a.exerciseOrderInBlock - b.exerciseOrderInBlock).map(exercise => ({
        exerciseId: exercise.exerciseId, exerciseNameSnapshot: exercise.exerciseNameSnapshot,
        exerciseOrderInBlock: exercise.exerciseOrderInBlock, targetSets: exercise.targetSets,
        targetReps: exercise.targetReps, targetDurationSec: exercise.targetDurationSec,
        targetLoadValue: exercise.targetLoadValue, targetLoadUnit: exercise.targetLoadUnit,
        targetLoadType: exercise.targetLoadType, targetRPE: exercise.targetRPE,
        recommendedRestSec: exercise.recommendedRestSec, restAfterExerciseSec: exercise.restAfterExerciseSec,
        coachingCues: exercise.coachingCues,
        setPrescriptions: [...exercise.setPrescriptions].sort((a, b) => a.setNumber - b.setNumber)
      }))
    }))
  });
}
