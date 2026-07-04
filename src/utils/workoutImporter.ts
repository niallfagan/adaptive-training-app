/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, getDoc, writeBatch, serverTimestamp, Timestamp, collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import {
  WorkoutStatus,
  WorkoutType,
  BlockType,
  CompletionStatus,
  TrainingLocation,
  TrainingLocationLoadCapabilities
} from '../types';

export interface ImportSetPayload {
  setNumber: number;
  completionStatus: CompletionStatus;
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
  blockType?: BlockType | null;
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
  workoutDate: string; // YYYY-MM-DD
  workoutType: WorkoutType;
  coachSummary: string;
  warmupPlan?: string | null;
  cooldownPlan?: string | null;
  readinessId?: string | null;
  source?: 'Custom GPT' | 'Manual' | 'Imported' | 'Other' | null;
  exercises: ImportExercisePayload[];
}


interface WorkoutLocationSnapshot {
  trainingLocationId: string;
  trainingLocationNameSnapshot: string;
  equipmentIdsSnapshot: string[];
  loadCapabilitiesSnapshot: TrainingLocationLoadCapabilities;
}

async function resolveWorkoutLocationSnapshot(
  userId: string,
  readinessId: string | null
): Promise<WorkoutLocationSnapshot> {
  let locationId: string | null = null;

  if (readinessId) {
    const readinessRef = doc(db, 'users', userId, 'readiness', readinessId);
    const readinessSnap = await getDoc(readinessRef);
    if (readinessSnap.exists()) {
      const readinessData = readinessSnap.data();
      locationId = normalizeString(readinessData.trainingLocationId);
    }
  }

  if (!locationId) {
    const settingsRef = doc(db, 'users', userId, 'settings', 'training');
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists()) {
      locationId = normalizeString(settingsSnap.data().defaultTrainingLocationId);
    }
  }

  if (!locationId) {
    throw new Error('No training location is available. Select a location in Readiness or configure a default location in Settings.');
  }

  const locationRef = doc(db, 'users', userId, 'trainingLocations', locationId);
  const locationSnap = await getDoc(locationRef);
  if (!locationSnap.exists()) {
    throw new Error('The selected training location no longer exists. Update Readiness or choose a valid default location.');
  }

  const location = locationSnap.data() as TrainingLocation;
  return {
    trainingLocationId: location.locationId,
    trainingLocationNameSnapshot: location.name,
    equipmentIdsSnapshot: [...location.equipmentIds],
    loadCapabilitiesSnapshot: {
      dumbbells: { ...location.loadCapabilities.dumbbells },
      kettlebells: { weightsKg: [...location.loadCapabilities.kettlebells.weightsKg] },
      weightPlates: { ...location.loadCapabilities.weightPlates }
    }
  };
}

export interface ImportResult {
  success: boolean;
  alreadyImported: boolean;
  importRequestId: string;
  payloadHash: string;
  workoutId?: string;
  totalOperations?: number;
  errorMessage?: string;
}

/**
 * Environment-agnostic SHA-256 hashing function.
 * Supports standard browser SubtleCrypto and Node.js fallback.
 */
export async function computeSha256(text: string): Promise<string> {
  const cryptoObj = typeof window !== 'undefined' ? window.crypto : (globalThis.crypto || null);
  if (cryptoObj && cryptoObj.subtle) {
    const msgBuffer = new TextEncoder().encode(text);
    const hashBuffer = await cryptoObj.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } else {
    try {
      const crypto = await import('crypto');
      return crypto.createHash('sha256').update(text).digest('hex');
    } catch (e) {
      throw new Error('SHA-256 hashing is not supported in this runtime environment: ' + String(e));
    }
  }
}

function normalizeString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  return str === '' ? null : str;
}

function normalizeNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return isNaN(val) ? null : val;
  }
  const parsed = Number(val);
  return isNaN(parsed) ? null : parsed;
}

function normalizeSource(source: unknown): 'Custom GPT' | 'Manual' | 'Imported' | 'Other' {
  const s = normalizeString(source);
  if (s === 'Custom GPT' || s === 'Manual' || s === 'Imported' || s === 'Other') {
    return s;
  }
  return 'Imported';
}

/**
 * Stable, typed serializer accepting unknown.
 * Explicitly handles null, string, number, boolean, arrays, and objects with sorted keys.
 */
export function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map(item => stableSerialize(item));
    return '[' + items.join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sortedKeys = Object.keys(obj).sort();
    const parts = sortedKeys.map(key => {
      return JSON.stringify(key) + ':' + stableSerialize(obj[key]);
    });
    return '{' + parts.join(',') + '}';
  }
  return JSON.stringify(String(value));
}

/**
 * Sanitizes and serializes the workout payload deterministically to produce a stable hash.
 * 
 * Rules:
 * - Sort blocks by blockOrder.
 * - Sort exercises inside each block by exerciseOrderInBlock.
 * - Exclude importRequestId, generated document IDs, timestamps, and UI state.
 */
export function sanitizeAndSerializePayload(payload: ImportWorkoutPayload): string {
  const blockMap = new Map<string, {
    blockType: string | null;
    blockOrder: number | null;
    blockLabel: string | null;
    restBetweenExercisesSec: number | null;
    restBetweenRoundsSec: number | null;
    exercises: {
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
    }[];
  }>();

  // 1. Group exercises into blocks
  const exercisesToProcess = payload.exercises || [];
  exercisesToProcess.forEach(ex => {
    const bOrder = normalizeNumber(ex.blockOrder);
    const bLabel = normalizeString(ex.blockLabel);
    // Unique key for block grouping
    const key = `${bOrder ?? 0}_${bLabel ?? ''}`;

    let block = blockMap.get(key);
    if (!block) {
      block = {
        blockType: normalizeString(ex.blockType),
        blockOrder: bOrder,
        blockLabel: bLabel,
        restBetweenExercisesSec: normalizeNumber(ex.restBetweenExercisesSec),
        restBetweenRoundsSec: normalizeNumber(ex.restBetweenRoundsSec),
        exercises: []
      };
      blockMap.set(key, block);
    }

    // Map exercise to only its requested canonical fields
    const canonicalEx = {
      exerciseId: normalizeString(ex.exerciseId),
      exerciseNameSnapshot: normalizeString(ex.exerciseNameSnapshot),
      exerciseOrderInBlock: normalizeNumber(ex.exerciseOrderInBlock),
      targetSets: normalizeNumber(ex.targetSets),
      targetReps: normalizeString(ex.targetReps),
      targetDurationSec: normalizeNumber(ex.targetDurationSec),
      targetLoadValue: normalizeNumber(ex.targetLoadValue),
      targetLoadUnit: normalizeString(ex.targetLoadUnit),
      targetLoadType: normalizeString(ex.targetLoadType),
      targetRPE: normalizeNumber(ex.targetRPE),
      recommendedRestSec: normalizeNumber(ex.recommendedRestSec),
      restAfterExerciseSec: normalizeNumber(ex.restAfterExerciseSec),
      displayedTechniqueCue: normalizeString(ex.displayedTechniqueCue),
      sessionCoaching: normalizeString(ex.sessionCoaching)
    };

    block.exercises.push(canonicalEx);
  });

  // 2. Sort blocks by blockOrder
  const sortedBlocks = Array.from(blockMap.values()).sort((a, b) => {
    const orderA = a.blockOrder ?? 0;
    const orderB = b.blockOrder ?? 0;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    const labelA = a.blockLabel ?? '';
    const labelB = b.blockLabel ?? '';
    return labelA.localeCompare(labelB);
  });

  // 3. Sort exercises within each block by exerciseOrderInBlock
  sortedBlocks.forEach(block => {
    block.exercises.sort((a, b) => {
      const orderInBlockA = a.exerciseOrderInBlock ?? 0;
      const orderInBlockB = b.exerciseOrderInBlock ?? 0;
      return orderInBlockA - orderInBlockB;
    });
  });

  // 4. Build canonical top-level structure
  const canonicalPayload = {
    workoutName: normalizeString(payload.workoutName),
    workoutDate: normalizeString(payload.workoutDate),
    workoutType: normalizeString(payload.workoutType),
    coachSummary: normalizeString(payload.coachSummary),
    warmupPlan: normalizeString(payload.warmupPlan),
    cooldownPlan: normalizeString(payload.cooldownPlan),
    readinessId: normalizeString(payload.readinessId),
    source: normalizeSource(payload.source),
    blocks: sortedBlocks
  };

  // 5. Stable-serialize
  return stableSerialize(canonicalPayload);
}

/**
 * Calculates operation count and executes an atomic multi-collection batch write for a workout.
 * 
 * totalOperations = 1 Workout + N WorkoutExercises + M SetLogs + 1 WorkoutImportReceipt
 * totalOperations = 2 + N + M
 */
export async function importWorkoutAtomics(
  userId: string,
  payload: ImportWorkoutPayload
): Promise<ImportResult> {
  const importRequestId = payload.importRequestId;

  // 1. Validate basic user identifier and payload shape
  if (!userId || userId.trim() === '') {
    return { success: false, alreadyImported: false, importRequestId: importRequestId ?? '', payloadHash: '', errorMessage: 'Missing or invalid userId' };
  }
  if (!importRequestId || importRequestId.trim() === '') {
    return { success: false, alreadyImported: false, importRequestId: '', payloadHash: '', errorMessage: 'Missing or invalid importRequestId' };
  }

  try {
    // 2. Compute canonical payload hash
    const serialized = sanitizeAndSerializePayload(payload);
    const payloadHash = await computeSha256(serialized);

    // 3. Idempotency Check (Pre-batch read by exact importRequestId)
    const receiptRef = doc(db, 'users', userId, 'workoutImports', importRequestId);
    const receiptSnap = await getDoc(receiptRef);

    if (receiptSnap.exists()) {
      const existingData = receiptSnap.data();
      if (existingData.payloadHash === payloadHash) {
        return {
          success: true,
          alreadyImported: true,
          importRequestId,
          payloadHash,
          workoutId: existingData.workoutId,
          totalOperations: 0
        };
      } else {
        return {
          success: false,
          alreadyImported: false,
          importRequestId,
          payloadHash,
          errorMessage: 'Idempotency Conflict: A workout import with this ID already exists but with different contents.'
        };
      }
    }

    // 4. Resolve the training location from linked readiness, then fall back to the active default.
    const readinessId = normalizeString(payload.readinessId);
    const locationSnapshot = await resolveWorkoutLocationSnapshot(userId, readinessId);

    // 5. Calculate Operation Count
    const N = payload.exercises.length;
    const M = payload.exercises.reduce((sum, ex) => sum + (ex.sets ? ex.sets.length : 0), 0);
    const totalOperations = 2 + N + M;

    if (totalOperations > 500) {
      return {
        success: false,
        alreadyImported: false,
        importRequestId,
        payloadHash,
        errorMessage: `Batch operation count (${totalOperations}) exceeds maximum allowable Firestore batch limit of 500.`
      };
    }

    // 6. Build Write Batch
    const batch = writeBatch(db);

    // 6a. Generate Workout ID
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const workoutId = `imported_workout_${Date.now()}_${randomSuffix}`;
    const workoutRef = doc(db, 'users', userId, 'workouts', workoutId);

    // 6b. Queue Parent Workout Document
    batch.set(workoutRef, {
      workoutId,
      workoutName: payload.workoutName,
      workoutDate: payload.workoutDate,
      workoutType: payload.workoutType,
      workoutStatus: WorkoutStatus.Planned,
      startedAt: null,
      completedAt: null,
      readinessId,
      trainingLocationId: locationSnapshot.trainingLocationId,
      trainingLocationNameSnapshot: locationSnapshot.trainingLocationNameSnapshot,
      equipmentIdsSnapshot: locationSnapshot.equipmentIdsSnapshot,
      loadCapabilitiesSnapshot: locationSnapshot.loadCapabilitiesSnapshot,
      sessionRPE: null,
      howFeltPainIssues: '',
      workoutNotes: '',
      coachSummary: payload.coachSummary || '',
      warmupPlan: normalizeString(payload.warmupPlan),
      cooldownPlan: normalizeString(payload.cooldownPlan),
      source: normalizeSource(payload.source),
      schemaVersion: '3.0',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 6c. Queue Workout Exercises
    payload.exercises.forEach((ex, exIndex) => {
      const workoutExerciseId = `ex_${ex.exerciseId}_${exIndex}`;
      const exRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', workoutExerciseId);

      batch.set(exRef, {
        workoutExerciseId,
        exerciseId: ex.exerciseId,
        exerciseNameSnapshot: ex.exerciseNameSnapshot,
        exerciseOrder: ex.exerciseOrder,
        targetSets: ex.targetSets ?? null,
        targetReps: ex.targetReps ? String(ex.targetReps) : null,
        targetDurationSec: ex.targetDurationSec ?? null,
        recommendedRestSec: ex.recommendedRestSec ?? null,
        restBetweenExercisesSec: ex.restBetweenExercisesSec ?? null,
        restBetweenRoundsSec: ex.restBetweenRoundsSec ?? null,
        restAfterExerciseSec: ex.restAfterExerciseSec ?? null,
        targetLoadValue: ex.targetLoadValue ?? null,
        targetLoadUnit: ex.targetLoadUnit ?? null,
        targetLoadType: ex.targetLoadType ?? null,
        targetRPE: ex.targetRPE ?? null,
        displayedTechniqueCue: ex.displayedTechniqueCue ?? null,
        sessionCoaching: ex.sessionCoaching ?? null,
        blockLabel: ex.blockLabel ?? null,
        blockType: ex.blockType ?? null,
        blockOrder: ex.blockOrder ?? null,
        exerciseOrderInBlock: ex.exerciseOrderInBlock ?? null,
        nextSessionAdjustment: ex.nextSessionAdjustment ?? null,
        substitutedFromExerciseId: ex.substitutedFromExerciseId ?? null,
        substitutionReason: ex.substitutionReason ?? null,
        legacyCoachNotes: ex.legacyCoachNotes ?? null
      });

      // 6d. Queue Set Logs
      if (ex.sets) {
        ex.sets.forEach((set) => {
          const setId = `set_${set.setNumber}`;
          const setRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', workoutExerciseId, 'sets', setId);

          batch.set(setRef, {
            setId,
            setNumber: set.setNumber,
            actualLoadValue: set.actualLoadValue ?? null,
            actualLoadUnit: set.actualLoadUnit ?? null,
            actualLoadType: set.actualLoadType ?? null,
            actualReps: set.actualReps ?? null,
            actualDurationSec: set.actualDurationSec ?? null,
            actualRPE: set.actualRPE ?? null,
            completionStatus: set.completionStatus || 'Pending',
            substitutionNotes: set.substitutionNotes ?? '',
            notes: set.notes ?? '',
            completedAt: null,
            updatedAt: serverTimestamp()
          });
        });
      }
    });

    // 6e. Queue WorkoutImportReceipt Document with the payloadHash inside
    batch.set(receiptRef, {
      importRequestId,
      workoutId,
      payloadHash,
      status: 'Completed',
      schemaVersion: '1.0',
      createdAt: serverTimestamp()
    });

    // 6. Commit Batch Atomically with race condition recovery
    try {
      await batch.commit();
      return {
        success: true,
        alreadyImported: false,
        importRequestId,
        payloadHash,
        workoutId,
        totalOperations
      };
    } catch (batchErr: any) {
      console.warn('[workoutImporter] Batch commit failed, checking for race condition...', batchErr);
      
      // Reread receipt to see if another caller won the receipt creation race
      const raceSnap = await getDoc(receiptRef);
      if (raceSnap.exists()) {
        const raceData = raceSnap.data();
        if (raceData.payloadHash === payloadHash) {
          return {
            success: true,
            alreadyImported: true,
            importRequestId,
            payloadHash,
            workoutId: raceData.workoutId,
            totalOperations: 0
          };
        } else {
          return {
            success: false,
            alreadyImported: false,
            importRequestId,
            payloadHash,
            errorMessage: 'Idempotency Conflict: A workout import with this ID already exists but with different contents.'
          };
        }
      }
      
      // If still missing, return the original batch error
      throw batchErr;
    }
  } catch (error: any) {
    console.error('[workoutImporter] Fatal batch import failure', error);
    return {
      success: false,
      alreadyImported: false,
      importRequestId,
      payloadHash: '',
      errorMessage: error.message || String(error)
    };
  }
}

export interface ValidationError {
  path: string;
  value: any;
  message: string;
  candidates?: string[];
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

export async function validateWorkoutImportPayload(
  payload: any,
  userId: string
): Promise<{
  valid: boolean;
  errors: ValidationError[];
  mappedPayload?: ImportWorkoutPayload;
  stats?: {
    totalBlocks: number;
    totalExercises: number;
    totalSets: number;
    totalOperations: number;
    exerciseNames: string[];
  };
}> {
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

  if (payload.coachSummary !== undefined && payload.coachSummary !== null) {
    if (typeof payload.coachSummary !== 'string') {
      errors.push({ path: 'coachSummary', value: payload.coachSummary, message: 'coachSummary must be a string or null.' });
    } else if (payload.coachSummary.length > 4096) {
      errors.push({ path: 'coachSummary', value: payload.coachSummary, message: 'coachSummary cannot exceed 4096 characters.' });
    }
  }

  if (payload.warmupPlan !== undefined && payload.warmupPlan !== null) {
    if (typeof payload.warmupPlan !== 'string') {
      errors.push({ path: 'warmupPlan', value: payload.warmupPlan, message: 'warmupPlan must be a string or null.' });
    } else if (payload.warmupPlan.length > 4096) {
      errors.push({ path: 'warmupPlan', value: payload.warmupPlan, message: 'warmupPlan cannot exceed 4096 characters.' });
    }
  }

  if (payload.cooldownPlan !== undefined && payload.cooldownPlan !== null) {
    if (typeof payload.cooldownPlan !== 'string') {
      errors.push({ path: 'cooldownPlan', value: payload.cooldownPlan, message: 'cooldownPlan must be a string or null.' });
    } else if (payload.cooldownPlan.length > 4096) {
      errors.push({ path: 'cooldownPlan', value: payload.cooldownPlan, message: 'cooldownPlan cannot exceed 4096 characters.' });
    }
  }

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

  let canonicalExercises: any[] = [];
  try {
    const querySnapshot = await getDocs(collection(db, 'users', userId, 'exercises'));
    canonicalExercises = querySnapshot.docs.map(d => d.data());
  } catch (err) {
    console.warn('Failed to load exercises from Firestore, falling back to empty list', err);
  }

  const allowedBlockKeys = [
    'blockType', 'blockOrder', 'blockLabel', 'restBetweenExercisesSec', 'restBetweenRoundsSec', 'exercises'
  ];

  const allowedExerciseKeys = [
    'exerciseId', 'exerciseName', 'exerciseOrderInBlock', 'targetSets', 'targetReps',
    'targetDurationSec', 'targetLoadValue', 'targetLoadUnit', 'targetLoadType',
    'targetRPE', 'recommendedRestSec', 'restAfterExerciseSec', 'displayedTechniqueCue', 'sessionCoaching'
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
          message: 'blockLabel must be a string under 32 characters.'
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

      if (ex.targetDurationSec !== undefined && ex.targetDurationSec !== null) {
        if (!Number.isInteger(ex.targetDurationSec) || ex.targetDurationSec < 0) {
          errors.push({
            path: `${exPath}.targetDurationSec`,
            value: ex.targetDurationSec,
            message: 'targetDurationSec must be a non-negative integer.'
          });
        }
      }

      if (ex.targetLoadValue !== undefined && ex.targetLoadValue !== null) {
        if (typeof ex.targetLoadValue !== 'number' || ex.targetLoadValue < 0) {
          errors.push({
            path: `${exPath}.targetLoadValue`,
            value: ex.targetLoadValue,
            message: 'targetLoadValue must be a non-negative number.'
          });
        }
      }

      if (ex.targetRPE !== undefined && ex.targetRPE !== null) {
        if (typeof ex.targetRPE !== 'number' || ex.targetRPE < 1.0 || ex.targetRPE > 10.0) {
          errors.push({
            path: `${exPath}.targetRPE`,
            value: ex.targetRPE,
            message: 'targetRPE must be a number between 1.0 and 10.0.'
          });
        }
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
            completionStatus: CompletionStatus.Pending,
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
          blockType: block.blockType as BlockType,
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
    workoutType: payload.workoutType as WorkoutType,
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

