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

export type {
  ImportSetPayload,
  ImportExercisePayload,
  ImportWorkoutPayload
} from '../../shared/workoutImportCore';

import {
  computeSha256,
  sanitizeAndSerializePayload
} from '../../shared/workoutImportCore';

import type {
  ImportExercisePayload,
  ImportSetPayload,
  ImportWorkoutPayload
} from '../../shared/workoutImportCore';

export {
  computeSha256,
  sanitizeAndSerializePayload,
  stableSerialize
} from '../../shared/workoutImportCore';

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
    const readinessRef = doc(
      db,
      'users',
      userId,
      'readiness',
      readinessId
    );
    const readinessSnap = await getDoc(readinessRef);

    if (readinessSnap.exists()) {
      const readinessData = readinessSnap.data();
      locationId = normalizeString(
        readinessData.trainingLocationId
      );
    }
  }

  if (!locationId) {
    const settingsRef = doc(
      db,
      'users',
      userId,
      'settings',
      'training'
    );
    const settingsSnap = await getDoc(settingsRef);

    if (settingsSnap.exists()) {
      locationId = normalizeString(
        settingsSnap.data().defaultTrainingLocationId
      );
    }
  }

  if (!locationId) {
    throw new Error(
      'No training location is available. Select a location in Readiness or configure a default location in Settings.'
    );
  }

  const locationRef = doc(
    db,
    'users',
    userId,
    'trainingLocations',
    locationId
  );
  const locationSnap = await getDoc(locationRef);

  if (!locationSnap.exists()) {
    throw new Error(
      'The selected training location no longer exists. Update Readiness or choose a valid default location.'
    );
  }

  const location = locationSnap.data() as TrainingLocation;

  return {
    trainingLocationId: location.locationId,
    trainingLocationNameSnapshot: location.name,
    equipmentIdsSnapshot: [...location.equipmentIds],
    loadCapabilitiesSnapshot: {
      dumbbells: {
        ...location.loadCapabilities.dumbbells
      },
      kettlebells: {
        weightsKg: [
          ...location.loadCapabilities.kettlebells.weightsKg
        ]
      },
      weightPlates: {
        ...location.loadCapabilities.weightPlates
      }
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

function normalizeString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized === '' ? null : normalized;
}

function normalizeSource(
  source: unknown
): 'Custom GPT' | 'Manual' | 'Imported' | 'Other' {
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
 * Calculates operation count and executes an atomic multi-collection batch write for a workout.
 * 
 * totalOperations = 1 Workout + N WorkoutExercises + M SetLogs + 1 WorkoutImportReceipt
 * totalOperations = 2 + N + M
 */
export async function importWorkoutAtomics(
  userId: string,
  payload: ImportWorkoutPayload,
  options: { isTestWorkout?: boolean } = {}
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
        if (options.isTestWorkout === true) {
          const existingWorkout = await getDoc(doc(db, 'users', userId, 'workouts', String(existingData.workoutId)));
          if (!existingWorkout.exists() || existingWorkout.data().isTestWorkout !== true) {
            return { success: false, alreadyImported: false, importRequestId, payloadHash, errorMessage: 'Idempotency Conflict: This request ID belongs to a workout that is not explicitly marked as a test workout.' };
          }
        }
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
    const workoutRecord: Record<string, unknown> = {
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
    };
    if (options.isTestWorkout === true) workoutRecord.isTestWorkout = true;
    batch.set(workoutRef, workoutRecord);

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
          if (options.isTestWorkout === true) {
            const raceWorkout = await getDoc(doc(db, 'users', userId, 'workouts', String(raceData.workoutId)));
            if (!raceWorkout.exists() || raceWorkout.data().isTestWorkout !== true) {
              return { success: false, alreadyImported: false, importRequestId, payloadHash, errorMessage: 'Idempotency Conflict: This request ID belongs to a workout that is not explicitly marked as a test workout.' };
            }
          }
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

export type {
  CanonicalExercise,
  ValidationError,
  ValidationResult,
  ValidationStats
} from '../../shared/workoutImportValidation';

import {
  validateWorkoutImportPayloadCore
} from '../../shared/workoutImportValidation';

/**
 * Browser adapter for the shared authoritative WorkoutImportPayload validator.
 *
 * Firestore loading remains here. Structural validation, canonical resolution,
 * mapping, set creation, and operation-count enforcement live in shared pure
 * code so the frontend and Cloud Function can use the same rules.
 */
export async function validateWorkoutImportPayload(
  payload: unknown,
  userId: string
) {
  let canonicalExercises: Array<{
    exerciseId: string;
    exerciseName: string;
    active?: boolean;
  }> = [];

  try {
    const querySnapshot = await getDocs(
      collection(db, 'users', userId, 'exercises')
    );

    canonicalExercises = querySnapshot.docs.map(snapshot => {
      const data = snapshot.data();

      return {
        exerciseId: String(data.exerciseId ?? snapshot.id),
        exerciseName: String(data.exerciseName ?? ''),
        active:
          typeof data.active === 'boolean'
            ? data.active
            : undefined
      };
    });
  } catch (error) {
    console.warn(
      'Failed to load exercises from Firestore, falling back to an empty list.',
      error
    );
  }

  return validateWorkoutImportPayloadCore(
    payload,
    canonicalExercises
  );
}
