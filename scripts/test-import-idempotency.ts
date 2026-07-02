/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Simulated In-Memory Firestore representation to run pure unit tests on the import rules
class MockFirestore {
  // Collection of request ID receipts (importRequestId -> { payloadHash, workoutId })
  receipts: Map<string, { payloadHash: string; workoutId: string }> = new Map();
  // Collection of workouts (workoutId -> payload)
  workouts: Map<string, any> = new Map();

  reset() {
    this.receipts.clear();
    this.workouts.clear();
  }

  // Simulated importWorkoutAtomics logic using the exact algorithm of workoutImporter.ts
  async importWorkoutAtomics(userId: string, payload: any): Promise<{
    success: boolean;
    alreadyImported: boolean;
    importRequestId: string;
    payloadHash: string;
    workoutId?: string;
    errorMessage?: string;
  }> {
    const importRequestId = payload.importRequestId;
    if (!importRequestId) {
      return { success: false, alreadyImported: false, importRequestId: '', payloadHash: '', errorMessage: 'Missing importRequestId' };
    }

    // Hash is derived simply from a stable serialization of the payload
    const payloadHash = JSON.stringify({
      workoutName: payload.workoutName,
      workoutDate: payload.workoutDate,
      exercises: payload.exercises
    });

    // 1. Idempotency pre-check
    if (this.receipts.has(importRequestId)) {
      const existing = this.receipts.get(importRequestId)!;
      if (existing.payloadHash === payloadHash) {
        return {
          success: true,
          alreadyImported: true,
          importRequestId,
          payloadHash,
          workoutId: existing.workoutId
        };
      } else {
        return {
          success: false,
          alreadyImported: false,
          importRequestId,
          payloadHash,
          errorMessage: 'Idempotency Conflict: This request ID has already been used with a different workout payload. No workout was created.'
        };
      }
    }

    // 2. Perform mock database transaction/write
    const workoutId = `mock_workout_${Date.now()}_${Math.random()}`;
    this.workouts.set(workoutId, payload);
    this.receipts.set(importRequestId, { payloadHash, workoutId });

    return {
      success: true,
      alreadyImported: false,
      importRequestId,
      payloadHash,
      workoutId
    };
  }
}

async function runImportTests() {
  console.log('======================================================');
  console.log('STARTING WORKOUT IMPORTER IDEMPOTENCY UNIT TESTS');
  console.log('======================================================\n');

  const db = new MockFirestore();

  const payloadA = {
    importRequestId: 'req_abc_123',
    workoutName: 'Peak Strength Upper',
    workoutDate: '2026-07-01',
    exercises: [
      { exerciseId: 'bench_press', exerciseNameSnapshot: 'Bench Press', sets: [{ setNumber: 1, reps: 5 }] }
    ]
  };

  const payloadBSameIdDifferentPayload = {
    importRequestId: 'req_abc_123', // Same request ID
    workoutName: 'Hypertrophy Legs', // Different content
    workoutDate: '2026-07-01',
    exercises: [
      { exerciseId: 'squat', exerciseNameSnapshot: 'Back Squat', sets: [{ setNumber: 1, reps: 10 }] }
    ]
  };

  // -----------------------------------------------------------------
  // Test 1: Successful initial import
  // -----------------------------------------------------------------
  console.log('Test 1: Initial Import');
  const res1 = await db.importWorkoutAtomics('user_123', payloadA);
  if (!res1.success || res1.alreadyImported) {
    throw new Error('Test 1 Failed: Initial import should be successful and not flagged as already imported.');
  }
  const createdWorkoutId = res1.workoutId;
  console.log(`   [PASS] Initial import successful. Workout ID: ${createdWorkoutId}`);
  console.log(`          Total workouts in DB: ${db.workouts.size}`);

  // -----------------------------------------------------------------
  // Test 2: Same request ID + same payload shows Already imported
  // -----------------------------------------------------------------
  console.log('\nTest 2: Same request ID + same payload (Idempotency Short-Circuit)');
  const res2 = await db.importWorkoutAtomics('user_123', payloadA);
  if (!res2.success || !res2.alreadyImported) {
    throw new Error('Test 2 Failed: Second identical import must succeed and return alreadyImported: true.');
  }
  if (res2.workoutId !== createdWorkoutId) {
    throw new Error('Test 2 Failed: Returned workout ID did not match the cached workout ID.');
  }
  if (db.workouts.size !== 1) {
    throw new Error(`Test 2 Failed: Duplicate workout was created! Total workouts: ${db.workouts.size}`);
  }
  console.log(`   [PASS] Second identical import correctly short-circuited.`);
  console.log(`          Already imported: ${res2.alreadyImported}`);
  console.log(`          Workout ID remains: ${res2.workoutId}`);
  console.log(`          Total workouts in DB remains: ${db.workouts.size} (No duplicates)`);

  // -----------------------------------------------------------------
  // Test 3: Same request ID + different payload shows Idempotency Conflict
  // -----------------------------------------------------------------
  console.log('\nTest 3: Same request ID + different payload (Idempotency Conflict)');
  const res3 = await db.importWorkoutAtomics('user_123', payloadBSameIdDifferentPayload);
  if (res3.success) {
    throw new Error('Test 3 Failed: Import with same request ID but different payload should fail.');
  }
  if (!res3.errorMessage?.includes('Idempotency Conflict')) {
    throw new Error(`Test 3 Failed: Expected Idempotency Conflict error message, but got: "${res3.errorMessage}"`);
  }
  if (db.workouts.size !== 1) {
    throw new Error(`Test 3 Failed: Workout was unexpectedly created or modified! Total workouts: ${db.workouts.size}`);
  }
  console.log(`   [PASS] Conflict detected successfully.`);
  console.log(`          Success: ${res3.success}`);
  console.log(`          Error Message: "${res3.errorMessage}"`);
  console.log(`          Total workouts in DB remains: ${db.workouts.size} (No duplicates)`);

  console.log('\n======================================================');
  console.log('ALL IMPORT IDEMPOTENCY UNIT TESTS PASSED SUCCESSFULLY!');
  console.log('======================================================');
}

runImportTests().catch(err => {
  console.error('Import tests failed:', err);
  process.exit(1);
});
