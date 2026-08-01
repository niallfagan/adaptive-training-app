import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  type DocumentReference
} from 'firebase/firestore';

import { db } from '../firebase';

const DELETE_CHUNK_SIZE = 450;

export interface TestWorkoutSummary {
  workoutId: string;
  workoutName: string;
  workoutDate: string;
  workoutStatus: string;
  source: string;
  exerciseCount: number;
  setCount: number;
  attemptCount: number;
  receiptCount: number;
}

export interface TestWorkoutDeletionResult {
  workoutId: string;
  success: boolean;
  deletedDocuments: number;
  error?: string;
}

export interface TestWorkoutDeletionAdapter {
  workoutId: string;
  isMarkedParent(): Promise<boolean>;
  collectOwnedRecordIds(): Promise<string[]>;
  deleteOwnedRecordBatch(recordIds: string[]): Promise<void>;
  deleteParent(): Promise<void>;
  parentExists(): Promise<boolean>;
  findReceiptIds(): Promise<string[]>;
}

export function isExplicitTestWorkout(data: Record<string, unknown>): boolean {
  return data.isTestWorkout === true;
}

export function chunkForFirestore<T>(items: T[], size = DELETE_CHUNK_SIZE): T[][] {
  if (!Number.isInteger(size) || size < 1 || size > 500) {
    throw new Error('Firestore deletion chunk size must be an integer from 1 to 500.');
  }
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

async function loadSummary(userId: string, workoutId: string, data: Record<string, unknown>): Promise<TestWorkoutSummary> {
  let exerciseCount = 0;
  let setCount = 0;
  let attemptCount = 0;
  if (data.schemaVersion === '4.0') {
    const blocks = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks'));
    for (const block of blocks.docs) {
      const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks', block.id, 'exercises'));
      exerciseCount += exercises.size;
      for (const exercise of exercises.docs) {
        setCount += (await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks', block.id, 'exercises', exercise.id, 'sets'))).size;
      }
    }
    attemptCount = (await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'protocolAttempts'))).size;
  } else {
    const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises'));
    exerciseCount = exercises.size;
    for (const exercise of exercises.docs) {
      setCount += (await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.id, 'sets'))).size;
    }
  }
  const receipts = await getDocs(query(collection(db, 'users', userId, 'workoutImports'), where('workoutId', '==', workoutId)));
  return {
    workoutId,
    workoutName: String(data.workoutName ?? '(Unnamed workout)'),
    workoutDate: String(data.workoutDate ?? '(Unknown date)'),
    workoutStatus: String(data.workoutStatus ?? '(Unknown status)'),
    source: String(data.source ?? '(Unknown source)'),
    exerciseCount,
    setCount,
    attemptCount,
    receiptCount: receipts.size
  };
}

export async function listTestWorkouts(userId: string): Promise<TestWorkoutSummary[]> {
  const snapshot = await getDocs(query(collection(db, 'users', userId, 'workouts'), where('isTestWorkout', '==', true)));
  const summaries = await Promise.all(snapshot.docs
    .filter(item => isExplicitTestWorkout(item.data()))
    .map(item => loadSummary(userId, item.id, item.data())));
  return summaries.sort((a, b) => b.workoutDate.localeCompare(a.workoutDate) || a.workoutName.localeCompare(b.workoutName));
}

function createFirestoreDeletionAdapter(userId: string, workoutId: string): TestWorkoutDeletionAdapter {
  const parentRef = doc(db, 'users', userId, 'workouts', workoutId);
  const references = new Map<string, DocumentReference>();

  const receiptQuery = () => query(collection(db, 'users', userId, 'workoutImports'), where('workoutId', '==', workoutId));
  const collectOwnedReferences = async () => {
    references.clear();
    const parent = await getDoc(parentRef);
    if (parent.data()?.schemaVersion === '4.0') {
      const blocks = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks'));
      for (const block of blocks.docs) {
        const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks', block.id, 'exercises'));
        for (const exercise of exercises.docs) {
          const sets = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'blocks', block.id, 'exercises', exercise.id, 'sets'));
          for (const item of sets.docs) references.set(item.ref.path, item.ref);
          references.set(exercise.ref.path, exercise.ref);
        }
        references.set(block.ref.path, block.ref);
      }
      const attempts = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'protocolAttempts'));
      for (const attempt of attempts.docs) references.set(attempt.ref.path, attempt.ref);
    } else {
      const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises'));
      for (const exercise of exercises.docs) {
        const sets = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.id, 'sets'));
        for (const item of sets.docs) references.set(item.ref.path, item.ref);
        references.set(exercise.ref.path, exercise.ref);
      }
    }
    const receipts = await getDocs(receiptQuery());
    for (const item of receipts.docs) references.set(item.ref.path, item.ref);
    return [...references.keys()];
  };

  return {
    workoutId,
    async isMarkedParent() {
      const parent = await getDoc(parentRef);
      return parent.exists() && isExplicitTestWorkout(parent.data());
    },
    async collectOwnedRecordIds() {
      return collectOwnedReferences();
    },
    async deleteOwnedRecordBatch(recordIds) {
      const batch = writeBatch(db);
      for (const recordId of recordIds) {
        const reference = references.get(recordId);
        if (!reference) throw new Error(`Deletion manifest reference is missing: ${recordId}`);
        batch.delete(reference);
      }
      await batch.commit();
    },
    async deleteParent() {
      const batch = writeBatch(db);
      batch.delete(parentRef);
      await batch.commit();
    },
    async parentExists() {
      return (await getDoc(parentRef)).exists();
    },
    async findReceiptIds() {
      return (await getDocs(receiptQuery())).docs.map(item => item.id);
    }
  };
}

export async function executeTestWorkoutDeletion(adapter: TestWorkoutDeletionAdapter): Promise<TestWorkoutDeletionResult> {
  let deletedDocuments = 0;
  try {
    if (!await adapter.isMarkedParent()) {
      throw new Error('Deletion refused: the workout is missing or is not explicitly marked as a test workout.');
    }

    const ownedRecordIds = await adapter.collectOwnedRecordIds();
    for (const chunk of chunkForFirestore(ownedRecordIds)) {
      await adapter.deleteOwnedRecordBatch(chunk);
      deletedDocuments += chunk.length;
    }

    // Re-query the complete owned hierarchy while the marked parent still exists.
    // This catches failed deletions and any record not present in the first manifest.
    const remainingOwned = await adapter.collectOwnedRecordIds();
    if (remainingOwned.length > 0) {
      throw new Error(`Verification failed: ${remainingOwned.length} owned record(s) remain; the parent workout was not deleted. Retry cleanup.`);
    }

    await adapter.deleteParent();
    deletedDocuments += 1;
    const [parentStillExists, remainingReceipts] = await Promise.all([
      adapter.parentExists(),
      adapter.findReceiptIds()
    ]);
    if (parentStillExists || remainingReceipts.length > 0) {
      throw new Error(`Verification failed: ${parentStillExists ? 'the workout remains' : 'the workout is gone'} and ${remainingReceipts.length} associated import receipt(s) remain. Retry cleanup.`);
    }
    return { workoutId: adapter.workoutId, success: true, deletedDocuments };
  } catch (error) {
    return {
      workoutId: adapter.workoutId,
      success: false,
      deletedDocuments,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function deleteTestWorkout(userId: string, workoutId: string): Promise<TestWorkoutDeletionResult> {
  return executeTestWorkoutDeletion(createFirestoreDeletionAdapter(userId, workoutId));
}

export async function executeGlobalTestWorkoutDeletion(
  workoutIds: string[],
  deleteOne: (workoutId: string) => Promise<TestWorkoutDeletionResult>
): Promise<TestWorkoutDeletionResult[]> {
  const results: TestWorkoutDeletionResult[] = [];
  for (const workoutId of workoutIds) {
    try {
      results.push(await deleteOne(workoutId));
    } catch (error) {
      results.push({ workoutId, success: false, deletedDocuments: 0, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}

export async function deleteAllTestWorkouts(userId: string, workoutIds: string[]): Promise<TestWorkoutDeletionResult[]> {
  return executeGlobalTestWorkoutDeletion(workoutIds, workoutId => deleteTestWorkout(userId, workoutId));
}
