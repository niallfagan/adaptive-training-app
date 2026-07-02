/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, collection, getDocs, writeBatch, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Exercise } from '../types';

export interface DetailedError {
  phase: 'initial collection read' | 'comparison' | 'exercise batch write' | 'alternatives batch write' | 'unknown';
  operation: string;
  path: string;
  code?: string;
  message: string;
  batchNumber?: number;
  recordIds?: string[];
}

export interface ImportResult {
  exercises: {
    created: number;
    updated: number;
    unchanged: number;
    failed: number;
    failedDetails: string[];
  };
  alternatives: {
    created: number;
    updated: number;
    unchanged: number;
    failed: number;
    failedDetails: string[];
  };
  success: boolean;
  errorMessage?: string;
  detailedErrors?: DetailedError[];
}

export interface ImportOptions {
  userId: string;
  exercisesSource: any[];
  alternativesSource: any[];
  includeMockMalformed?: boolean;
  simulateUnauthorized?: boolean;
}

export interface TestWriteResult {
  validationErrors: string[];
  sanitizedPayload: any;
  payloadTypes: Record<string, string>;
  success: boolean;
  code?: string;
  message?: string;
  path: string;
}

export interface TestReadResult {
  success: boolean;
  count: number;
  code?: string;
  message?: string;
  path: string;
  firstFiveIds: string[];
}

export function formatDetailedError(err: DetailedError): string {
  const parts = [
    `[Phase: ${err.phase.toUpperCase()}]`,
    `Op: ${err.operation}`,
    `Path: ${err.path}`,
    err.code ? `Code: ${err.code}` : null,
    `Message: ${err.message}`,
    err.batchNumber !== undefined ? `Batch: #${err.batchNumber}` : null,
    err.recordIds && err.recordIds.length > 0 ? `Records: [${err.recordIds.join(', ')}]` : null,
  ].filter(Boolean);
  return parts.join(' | ');
}

/**
 * Validates an exercise object according to approved fields and constraints.
 */
export function validateExercise(ex: any): string[] {
  const errors: string[] = [];
  if (!ex.exerciseId || typeof ex.exerciseId !== 'string' || ex.exerciseId.trim() === '') {
    errors.push('Missing or empty exerciseId');
  }
  if (!ex.exerciseName || typeof ex.exerciseName !== 'string' || ex.exerciseName.trim() === '') {
    errors.push(`Exercise ${ex.exerciseId || 'unknown'}: Missing or empty exerciseName`);
  }
  // Check field lengths based on Firestore rules
  if (ex.exerciseId && ex.exerciseId.length > 128) {
    errors.push(`Exercise ${ex.exerciseId}: exerciseId exceeds maximum length of 128`);
  }
  if (ex.exerciseName && ex.exerciseName.length > 256) {
    errors.push(`Exercise ${ex.exerciseId}: exerciseName exceeds maximum length of 256`);
  }
  if (ex.notes && ex.notes.length > 2048) {
    errors.push(`Exercise ${ex.exerciseId}: notes exceed maximum length of 2048`);
  }
  return errors;
}

/**
 * Clean exercise data according to our empty-value policy:
 * - omit optional fields that are blank in the source
 * - preserve empty technique cues as an empty array only if already in that format
 * - do not convert blank strings into fabricated defaults
 * - add 'active: true' as application metadata
 */
export function cleanExerciseForFirestore(ex: any): any {
  const cleaned: any = {
    exerciseId: ex.exerciseId,
    exerciseName: ex.exerciseName,
  };

  const stringFields = [
    'exerciseTier',
    'exerciseCategory',
    'equipment',
    'movementPattern',
    'exercisePurpose',
    'programmingIntent',
    'defaultRepRange',
    'fatigueCost',
    'progressionType',
    'defaultLoadUnit',
    'defaultLoadType',
    'notes'
  ];

  for (const field of stringFields) {
    if (ex[field] !== undefined && ex[field] !== null && String(ex[field]).trim() !== '') {
      cleaned[field] = String(ex[field]).trim();
    }
  }

  if (ex.unilateral !== undefined && ex.unilateral !== null) {
    cleaned.unilateral = !!ex.unilateral;
  }

  if (Array.isArray(ex.techniqueCues)) {
    cleaned.techniqueCues = ex.techniqueCues;
  } else if (ex.techniqueCues !== undefined && ex.techniqueCues !== null) {
    const cueStr = String(ex.techniqueCues).trim();
    cleaned.techniqueCues = cueStr ? [cueStr] : [];
  }

  // Active added as application metadata
  cleaned.active = ex.active !== undefined ? !!ex.active : true;

  return cleaned;
}

/**
 * Checks if a cleaned local exercise is identical to what is in Firestore.
 */
export function areExercisesEqual(localCleaned: any, remoteDoc: any): boolean {
  const fieldsToCompare = [
    'exerciseId', 'exerciseName', 'exerciseTier', 'exerciseCategory',
    'equipment', 'movementPattern', 'unilateral', 'exercisePurpose',
    'programmingIntent', 'defaultRepRange', 'fatigueCost', 'progressionType',
    'defaultLoadUnit', 'defaultLoadType', 'notes', 'active'
  ];

  for (const field of fieldsToCompare) {
    const localVal = localCleaned[field];
    const remoteVal = remoteDoc[field];

    // Omitted fields in localCleaned must be missing/undefined or null in remoteDoc
    if (localVal === undefined) {
      if (remoteVal !== undefined && remoteVal !== null) {
        return false;
      }
    } else if (localVal !== remoteVal) {
      return false;
    }
  }

  // Compare techniqueCues arrays
  const localCues: string[] = localCleaned.techniqueCues || [];
  const remoteCues: string[] = remoteDoc.techniqueCues || [];

  if (localCues.length !== remoteCues.length) {
    return false;
  }

  for (let i = 0; i < localCues.length; i++) {
    if (localCues[i] !== remoteCues[i]) {
      return false;
    }
  }

  return true;
}

/**
 * Core idempotent, batched importer for V7 Exercises and Alternatives with enhanced diagnostics.
 */
export async function runV7Import(options: ImportOptions): Promise<ImportResult> {
  const { userId, exercisesSource, alternativesSource, includeMockMalformed, simulateUnauthorized } = options;

  const result: ImportResult = {
    exercises: { created: 0, updated: 0, unchanged: 0, failed: 0, failedDetails: [] },
    alternatives: { created: 0, updated: 0, unchanged: 0, failed: 0, failedDetails: [] },
    success: true,
    detailedErrors: [],
  };

  const targetUserId = simulateUnauthorized ? 'some_unauthorized_user_id' : userId;

  const existingExercises = new Map<string, any>();
  const existingAlternatives = new Map<string, any>();

  // --- PHASE 1: FETCH EXISTING FIRESTORE DOCUMENTS ---
  const exercisesPath = `users/${targetUserId}/exercises`;
  try {
    const exercisesColRef = collection(db, 'users', targetUserId, 'exercises');
    const exercisesSnap = await getDocs(exercisesColRef);
    exercisesSnap.forEach((docSnap) => {
      existingExercises.set(docSnap.id, docSnap.data());
    });
  } catch (err: any) {
    console.error(`[Importer Error] Initial collection read failed for path: ${exercisesPath}`, err);
    let errorMsg = err.message || String(err);
    // Safe REDACT key
    errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');
    
    const detailedErr: DetailedError = {
      phase: 'initial collection read',
      operation: 'getDocs',
      path: exercisesPath,
      code: err.code || err.status || 'unknown',
      message: errorMsg,
    };
    result.detailedErrors!.push(detailedErr);
    result.exercises.failedDetails.push(formatDetailedError(detailedErr));
    result.success = false;
    return result;
  }

  const alternativesPath = `users/${targetUserId}/exerciseAlternatives`;
  try {
    const alternativesColRef = collection(db, 'users', targetUserId, 'exerciseAlternatives');
    const alternativesSnap = await getDocs(alternativesColRef);
    alternativesSnap.forEach((docSnap) => {
      existingAlternatives.set(docSnap.id, docSnap.data());
    });
  } catch (err: any) {
    console.error(`[Importer Error] Initial collection read failed for path: ${alternativesPath}`, err);
    let errorMsg = err.message || String(err);
    errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');

    const detailedErr: DetailedError = {
      phase: 'initial collection read',
      operation: 'getDocs',
      path: alternativesPath,
      code: err.code || err.status || 'unknown',
      message: errorMsg,
    };
    result.detailedErrors!.push(detailedErr);
    result.alternatives.failedDetails.push(formatDetailedError(detailedErr));
    result.success = false;
    return result;
  }

  // --- PHASE 2: PREPARE EXERCISE WRITES (COMPARISON) ---
  const exercisesToProcess = [...exercisesSource];

  if (includeMockMalformed) {
    exercisesToProcess.push({
      exerciseId: 'EX9999',
      exerciseName: '', // Malformed
      notes: 'Malformed mock record to test error handling.'
    });
  }

  interface PendingWrite {
    docRef: any;
    data: any;
    isUpdate: boolean;
    exerciseId: string;
  }

  const pendingExerciseWrites: PendingWrite[] = [];

  try {
    for (const rawEx of exercisesToProcess) {
      const validationErrors = validateExercise(rawEx);
      if (validationErrors.length > 0) {
        result.exercises.failed += 1;
        result.exercises.failedDetails.push(
          `[Phase: COMPARISON] Validation failed for local raw ID: ${rawEx.exerciseId || 'unknown'}. Errors: ${validationErrors.join(', ')}`
        );
        continue;
      }

      const cleaned = cleanExerciseForFirestore(rawEx);
      const existing = existingExercises.get(cleaned.exerciseId);

      if (!existing) {
        const docRef = doc(db, 'users', targetUserId, 'exercises', cleaned.exerciseId);
        pendingExerciseWrites.push({
          docRef,
          data: cleaned,
          isUpdate: false,
          exerciseId: cleaned.exerciseId,
        });
      } else {
        if (areExercisesEqual(cleaned, existing)) {
          result.exercises.unchanged += 1;
        } else {
          const docRef = doc(db, 'users', targetUserId, 'exercises', cleaned.exerciseId);
          pendingExerciseWrites.push({
            docRef,
            data: cleaned,
            isUpdate: true,
            exerciseId: cleaned.exerciseId,
          });
        }
      }
    }
  } catch (err: any) {
    console.error('[Importer Error] Comparison phase failed', err);
    let errorMsg = err.message || String(err);
    errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');

    const detailedErr: DetailedError = {
      phase: 'comparison',
      operation: 'local evaluation',
      path: `users/${targetUserId}/exercises/*`,
      code: err.code || 'unknown',
      message: errorMsg,
    };
    result.detailedErrors!.push(detailedErr);
    result.exercises.failedDetails.push(formatDetailedError(detailedErr));
    result.success = false;
    return result;
  }

  // --- PHASE 3: EXECUTE EXERCISE WRITES IN BATCHES ---
  const BATCH_SIZE = 50;
  for (let i = 0; i < pendingExerciseWrites.length; i += BATCH_SIZE) {
    const currentBatchWrites = pendingExerciseWrites.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const recordIds = currentBatchWrites.map(w => w.exerciseId);
    const batch = writeBatch(db);

    for (const write of currentBatchWrites) {
      batch.set(write.docRef, write.data);
    }

    try {
      await batch.commit();
      for (const write of currentBatchWrites) {
        if (write.isUpdate) {
          result.exercises.updated += 1;
        } else {
          result.exercises.created += 1;
        }
      }
    } catch (batchError: any) {
      console.error(`[Importer Error] Exercise batch write failed for batch #${batchNum} (IDs: ${recordIds.join(', ')})`, batchError);
      let errorMsg = batchError.message || String(batchError);
      errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');

      const detailedErr: DetailedError = {
        phase: 'exercise batch write',
        operation: 'batch.commit',
        path: `users/${targetUserId}/exercises/{id}`,
        code: batchError.code || batchError.status || 'unknown',
        message: errorMsg,
        batchNumber: batchNum,
        recordIds: recordIds,
      };
      result.detailedErrors!.push(detailedErr);
      result.exercises.failed += currentBatchWrites.length;
      result.exercises.failedDetails.push(formatDetailedError(detailedErr));
      result.success = false;
    }
  }

  // --- PHASE 4: PREPARE AND EXECUTE ALTERNATIVES WRITES ---
  const pendingAltWrites: { docRef: any; data: any; isUpdate: boolean; altId: string }[] = [];

  for (const rawAlt of alternativesSource) {
    if (!rawAlt.alternativeId || !rawAlt.exerciseId || !rawAlt.alternativeExerciseId) {
      result.alternatives.failed += 1;
      result.alternatives.failedDetails.push(`[Phase: COMPARISON] Alternative missing key fields: ${JSON.stringify(rawAlt)}`);
      continue;
    }

    const existing = existingAlternatives.get(rawAlt.alternativeId);
    if (!existing) {
      const docRef = doc(db, 'users', targetUserId, 'exerciseAlternatives', rawAlt.alternativeId);
      pendingAltWrites.push({
        docRef,
        data: rawAlt,
        isUpdate: false,
        altId: rawAlt.alternativeId,
      });
    } else {
      let equal = true;
      const keys = ['alternativeId', 'exerciseId', 'alternativeExerciseId', 'alternativeReason', 'priority', 'notes', 'active'];
      for (const key of keys) {
        if (rawAlt[key] !== existing[key]) {
          equal = false;
          break;
        }
      }

      if (equal) {
        result.alternatives.unchanged += 1;
      } else {
        const docRef = doc(db, 'users', targetUserId, 'exerciseAlternatives', rawAlt.alternativeId);
        pendingAltWrites.push({
          docRef,
          data: rawAlt,
          isUpdate: true,
          altId: rawAlt.alternativeId,
        });
      }
    }
  }

  for (let i = 0; i < pendingAltWrites.length; i += BATCH_SIZE) {
    const currentBatchWrites = pendingAltWrites.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const recordIds = currentBatchWrites.map(w => w.altId);
    const batch = writeBatch(db);

    for (const write of currentBatchWrites) {
      batch.set(write.docRef, write.data);
    }

    try {
      await batch.commit();
      for (const write of currentBatchWrites) {
        if (write.isUpdate) {
          result.alternatives.updated += 1;
        } else {
          result.alternatives.created += 1;
        }
      }
    } catch (batchError: any) {
      console.error(`[Importer Error] Alternatives batch write failed for batch #${batchNum} (IDs: ${recordIds.join(', ')})`, batchError);
      let errorMsg = batchError.message || String(batchError);
      errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');

      const detailedErr: DetailedError = {
        phase: 'alternatives batch write',
        operation: 'batch.commit',
        path: `users/${targetUserId}/exerciseAlternatives/{id}`,
        code: batchError.code || batchError.status || 'unknown',
        message: errorMsg,
        batchNumber: batchNum,
        recordIds: recordIds,
      };
      result.detailedErrors!.push(detailedErr);
      result.alternatives.failed += currentBatchWrites.length;
      result.alternatives.failedDetails.push(formatDetailedError(detailedErr));
      result.success = false;
    }
  }

  if (result.exercises.failed > 0 || result.alternatives.failed > 0 || (result.detailedErrors && result.detailedErrors.length > 0)) {
    result.success = false;
  }

  return result;
}

/**
 * Diagnostic write action for EX0001
 */
export async function testOneExerciseWrite(userId: string, rawEx: any): Promise<TestWriteResult> {
  const validationErrors = validateExercise(rawEx);
  const cleaned = cleanExerciseForFirestore(rawEx);

  const payloadTypes: Record<string, string> = {};
  for (const [key, val] of Object.entries(cleaned)) {
    if (Array.isArray(val)) {
      payloadTypes[key] = `Array<${typeof val[0]}> (${val.length} items)`;
    } else {
      payloadTypes[key] = typeof val;
    }
  }

  const path = `users/${userId}/exercises/${cleaned.exerciseId || 'EX0001'}`;
  const result: TestWriteResult = {
    validationErrors,
    sanitizedPayload: cleaned,
    payloadTypes,
    success: false,
    path,
  };

  if (validationErrors.length > 0) {
    return result;
  }

  try {
    const docRef = doc(db, 'users', userId, 'exercises', cleaned.exerciseId);
    await setDoc(docRef, cleaned);
    result.success = true;
  } catch (err: any) {
    console.error(`[Test Write Error] Failed to write EX0001 for path: ${path}`, err);
    result.success = false;
    result.code = err.code || err.status || 'unknown';
    let errorMsg = err.message || String(err);
    errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');
    result.message = errorMsg;
  }

  return result;
}

/**
 * Diagnostic read action for users collection exercises
 */
export async function testExerciseCollectionRead(userId: string): Promise<TestReadResult> {
  const path = `users/${userId}/exercises`;
  const result: TestReadResult = {
    success: false,
    count: 0,
    path,
    firstFiveIds: [],
  };

  try {
    const colRef = collection(db, 'users', userId, 'exercises');
    const snap = await getDocs(colRef);
    result.success = true;
    result.count = snap.size;

    const ids: string[] = [];
    snap.forEach((docSnap) => {
      if (ids.length < 5) {
        ids.push(docSnap.id);
      }
    });
    result.firstFiveIds = ids;
  } catch (err: any) {
    console.error(`[Test Read Error] Failed to read collection at path: ${path}`, err);
    result.success = false;
    result.code = err.code || err.status || 'unknown';
    let errorMsg = err.message || String(err);
    errorMsg = errorMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');
    result.message = errorMsg;
  }

  return result;
}
