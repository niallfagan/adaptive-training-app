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

export const DELETE_ALL_TEST_WORKOUTS_PHRASE = 'DELETE ALL TEST WORKOUTS';
const DELETE_CHUNK_SIZE = 450;

export interface TestWorkoutSummary {
  workoutId: string;
  workoutName: string;
  workoutDate: string;
  workoutStatus: string;
  source: string;
  exerciseCount: number;
  setCount: number;
  receiptCount: number;
}

export interface TestWorkoutDeletionResult {
  workoutId: string;
  success: boolean;
  deletedDocuments: number;
  error?: string;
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
  const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises'));
  let setCount = 0;
  for (const exercise of exercises.docs) {
    setCount += (await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.id, 'sets'))).size;
  }
  const receipts = await getDocs(query(collection(db, 'users', userId, 'workoutImports'), where('workoutId', '==', workoutId)));
  return {
    workoutId,
    workoutName: String(data.workoutName ?? '(Unnamed workout)'),
    workoutDate: String(data.workoutDate ?? '(Unknown date)'),
    workoutStatus: String(data.workoutStatus ?? '(Unknown status)'),
    source: String(data.source ?? '(Unknown source)'),
    exerciseCount: exercises.size,
    setCount,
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

async function collectOwnedReferences(userId: string, workoutId: string): Promise<DocumentReference[]> {
  const owned: DocumentReference[] = [];
  const exercises = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises'));
  for (const exercise of exercises.docs) {
    const sets = await getDocs(collection(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.id, 'sets'));
    owned.push(...sets.docs.map(item => item.ref), exercise.ref);
  }
  const receipts = await getDocs(query(collection(db, 'users', userId, 'workoutImports'), where('workoutId', '==', workoutId)));
  owned.push(...receipts.docs.map(item => item.ref));
  return owned;
}

export async function deleteTestWorkout(userId: string, workoutId: string): Promise<TestWorkoutDeletionResult> {
  const parentRef = doc(db, 'users', userId, 'workouts', workoutId);
  try {
    const parent = await getDoc(parentRef);
    if (!parent.exists() || !isExplicitTestWorkout(parent.data())) {
      throw new Error('Deletion refused: the workout is missing or is not explicitly marked as a test workout.');
    }

    const owned = await collectOwnedReferences(userId, workoutId);
    for (const chunk of chunkForFirestore(owned)) {
      const batch = writeBatch(db);
      chunk.forEach(reference => batch.delete(reference));
      await batch.commit();
    }

    const remainingOwned = await Promise.all(owned.map(reference => getDoc(reference)));
    if (remainingOwned.some(snapshot => snapshot.exists())) {
      throw new Error('Verification failed: one or more owned records remain; the parent workout was not deleted. Retry cleanup.');
    }

    const parentBatch = writeBatch(db);
    parentBatch.delete(parentRef);
    await parentBatch.commit();
    const [remainingParent, remainingReceipts] = await Promise.all([
      getDoc(parentRef),
      getDocs(query(collection(db, 'users', userId, 'workoutImports'), where('workoutId', '==', workoutId)))
    ]);
    if (remainingParent.exists() || !remainingReceipts.empty) {
      throw new Error('Verification failed: the workout or an associated import receipt remains. Retry cleanup.');
    }
    return { workoutId, success: true, deletedDocuments: owned.length + 1 };
  } catch (error) {
    return { workoutId, success: false, deletedDocuments: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function deleteAllTestWorkouts(userId: string, workoutIds: string[]): Promise<TestWorkoutDeletionResult[]> {
  const results: TestWorkoutDeletionResult[] = [];
  for (const workoutId of workoutIds) results.push(await deleteTestWorkout(userId, workoutId));
  return results;
}
