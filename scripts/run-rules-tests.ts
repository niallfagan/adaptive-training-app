/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import {
  doc,
  writeBatch,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp
} from 'firebase/firestore';
import {
  ImportWorkoutPayload,
  sanitizeAndSerializePayload,
  computeSha256
} from '../src/utils/workoutImporter';
import { WorkoutType, BlockType, CompletionStatus } from '../src/types';
import {
  buildSchema4BlockDocument,
  buildSchema4ExerciseDocument,
  buildSchema4ImportReceiptDocument,
  buildSchema4SetDocument,
  buildSchema4WorkoutDocument,
  countSchema4PersistenceOperations,
  schema4BlockId,
  schema4ExerciseId,
  schema4SetId,
  serializeSchema4Plan,
  type Schema4MappedPlan,
} from '../shared/schema4Workout';
import {validateWorkoutImportPayloadCore} from '../shared/workoutImportValidation';

async function runTests() {
  console.log("=== STARTING FIRESTORE SECURITY RULES UNIT TESTS ===");

  const testEnv = await initializeTestEnvironment({
    projectId: "demo-strength-ai-rules",
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: Number(process.env.FIRESTORE_EMULATOR_PORT || 8080)
    }
  });

  const userId = "user_njfagan_gmail";
  const authContext = testEnv.authenticatedContext(userId, {
    email: 'njfagan@gmail.com',
    email_verified: true
  });
  const db = authContext.firestore();

  // Helper to assert operation succeeds
  const assertSucceeds = async (promise: Promise<any>, desc: string) => {
    try {
      await promise;
      console.log(`   [PASS] ${desc}`);
    } catch (err: any) {
      console.error(`   [FAIL] ${desc}`);
      console.error(`          Error: ${err.message || err}`);
      throw err;
    }
  };

  // Helper to assert operation fails
  const assertFails = async (promise: Promise<any>, desc: string) => {
    try {
      await promise;
    } catch (err: any) {
      console.log(`   [PASS] ${desc} (Failed as expected: ${err.code || err.message})`);
      return;
    }

    console.error(`   [FAIL] ${desc} (Expected failure but succeeded)`);
    throw new Error(`Expected ${desc} to fail, but it succeeded.`);
  };

  const assert: (condition: unknown, desc: string) => asserts condition = (condition, desc) => {
    if (!condition) {
      throw new Error(desc);
    }
    console.log(`   [PASS] ${desc}`);
  };

  let batch = writeBatch(db);

  try {
    // ----------------------------------------------------
    // TRAINING LOCATIONS FOUNDATION TESTS
    // ----------------------------------------------------
    console.log("\n0. Testing training locations and default-location invariants...");
    await testEnv.clearFirestore();

    const baseCapabilities = {
      dumbbells: { minLb: 5, maxLb: 50, incrementLb: 5 },
      kettlebells: { weightsKg: [8, 12, 16, 20, 24] },
      weightPlates: { maxTotalLoadLb: 405 }
    };

    const homeLocationRef = doc(db, 'users', userId, 'trainingLocations', 'home');
    const trainingSettingsRef = doc(db, 'users', userId, 'settings', 'training');
    batch = writeBatch(db);
    batch.set(homeLocationRef, {
      locationId: 'home',
      name: 'Home',
      normalizedName: 'home',
      isActive: true,
      equipmentIds: ['barbell', 'weight_plates', 'dumbbells', 'kettlebells'],
      loadCapabilities: baseCapabilities,
      notes: '',
      schemaVersion: '1.0',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(trainingSettingsRef, {
      defaultTrainingLocationId: 'home',
      schemaVersion: '1.0',
      updatedAt: serverTimestamp()
    });
    await assertSucceeds(batch.commit(), 'First active location and default settings can be created atomically');

    await assertFails(setDoc(doc(db, 'users', userId, 'settings', 'training'), {
      defaultTrainingLocationId: 'missing_location',
      schemaVersion: '1.0',
      updatedAt: serverTimestamp()
    }), 'Default cannot point to a nonexistent location');

    await assertFails(updateDoc(homeLocationRef, {
      isActive: false,
      updatedAt: serverTimestamp()
    }), 'Current default cannot be deactivated without changing the default pointer');

    const schoolLocationRef = doc(db, 'users', userId, 'trainingLocations', 'school');
    await assertSucceeds(setDoc(schoolLocationRef, {
      locationId: 'school',
      name: 'School',
      normalizedName: 'school',
      isActive: true,
      equipmentIds: ['bodyweight', 'floor_space'],
      loadCapabilities: {
        dumbbells: { minLb: null, maxLb: null, incrementLb: null },
        kettlebells: { weightsKg: [] },
        weightPlates: { maxTotalLoadLb: null }
      },
      notes: '',
      schemaVersion: '1.0',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'A second valid active location can be created');

    batch = writeBatch(db);
    batch.update(homeLocationRef, { isActive: false, updatedAt: serverTimestamp() });
    batch.set(trainingSettingsRef, {
      defaultTrainingLocationId: 'school',
      schemaVersion: '1.0',
      updatedAt: serverTimestamp()
    });
    await assertSucceeds(batch.commit(), 'Default switch and prior-default deactivation succeed atomically');

    await assertFails(deleteDoc(homeLocationRef), 'Training location deletion is forbidden');

    const readinessWithLocationRef = doc(db, 'users', userId, 'readiness', '2026-07-04');
    await assertSucceeds(setDoc(readinessWithLocationRef, {
      readinessId: '2026-07-04',
      date: '2026-07-04',
      sleepHours: 7.5,
      stress: 'Low',
      energy: 'High',
      legFreshness: 'Neutral',
      otherSoreness: 'None',
      rideLoadYesterday: 'Easy',
      timeAvailableMin: 55,
      trainingLocationId: 'school',
      trainingLocationNameSnapshot: 'School',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Readiness can store a valid training-location reference and name snapshot');

    await assertFails(setDoc(doc(db, 'users', userId, 'readiness', '2026-07-05'), {
      readinessId: '2026-07-05',
      date: '2026-07-05',
      sleepHours: 7,
      stress: 'Low',
      energy: 'Medium',
      legFreshness: 'Neutral',
      otherSoreness: 'None',
      rideLoadYesterday: 'None',
      timeAvailableMin: 55,
      trainingLocationId: 'school',
      trainingLocationNameSnapshot: 'Wrong Name',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Readiness rejects a mismatched location name snapshot');

    await assertSucceeds(setDoc(doc(db, 'users', userId, 'readiness', '2026-06-30'), {
      readinessId: '2026-06-30',
      date: '2026-06-30',
      sleepHours: 6.5,
      stress: 'Medium',
      energy: 'Medium',
      legFreshness: 'Neutral',
      otherSoreness: 'None',
      rideLoadYesterday: 'None',
      timeAvailableMin: 55,
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Legacy readiness without location fields remains valid');

    const unauthorizedDb = testEnv.authenticatedContext('other_user', {
      email: 'other@example.com',
      email_verified: true
    }).firestore();
    await assertFails(getDocs(collection(unauthorizedDb, 'users', userId, 'trainingLocations')), 'Unauthorized user cannot list training locations');

    // ----------------------------------------------------
    // TEST 1: Valid 17-write atomic import
    // ----------------------------------------------------
    console.log("\n1. Testing valid 17-write atomic import batch...");
    await testEnv.clearFirestore();

    const importRequestId = "manual_20260701_strength_001";
    const workoutId = "workout_1234567890";
    const payloadHash = "e365a6e5fe7bb21a256cbce6b121ff72887835fc3575871f8c57f71b82c84ac3";

    batch = writeBatch(db);

    // 1. Parent Workout
    const workoutRef = doc(db, 'users', userId, 'workouts', workoutId);
    batch.set(workoutRef, {
      workoutId,
      workoutName: "Milestone 6 Advanced Peak Capacity Push",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Planned",
      trainingLocationId: "school",
      trainingLocationNameSnapshot: "School",
      equipmentIdsSnapshot: ["bodyweight", "floor_space"],
      loadCapabilitiesSnapshot: {
        dumbbells: { minLb: null, maxLb: null, incrementLb: null },
        kettlebells: { weightsKg: [] },
        weightPlates: { maxTotalLoadLb: null }
      },
      source: "Imported",
      isTestWorkout: true,
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 2. Four Workout Exercises (N = 4)
    for (let i = 0; i < 4; i++) {
      const exerciseId = `EX000${i + 1}`;
      const workoutExerciseId = `ex_${exerciseId}_${i}`;
      const exRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', workoutExerciseId);

      batch.set(exRef, {
        workoutExerciseId,
        exerciseId,
        exerciseNameSnapshot: "Exercise Snaps",
        exerciseOrder: i,
        blockLabel: "A",
        blockType: "Straight",
        blockOrder: 0,
        exerciseOrderInBlock: i
      });

      // 3. Set logs per exercise (total M = 11 sets)
      const setsCount = i === 3 ? 2 : 3; // 3 + 3 + 3 + 2 = 11 sets
      for (let j = 1; j <= setsCount; j++) {
        const setId = `set_${j}`;
        const setRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', workoutExerciseId, 'sets', setId);
        batch.set(setRef, {
          setId,
          setNumber: j,
          completionStatus: "Pending"
        });
      }
    }

    // 4. Import Receipt (1 Write)
    const receiptRef = doc(db, 'users', userId, 'workoutImports', importRequestId);
    batch.set(receiptRef, {
      importRequestId,
      workoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });

    await assertSucceeds(batch.commit(), "17-write atomic batch commit succeeds");

    // ----------------------------------------------------
    // TEST 2: Receipt ID equals importRequestId
    // ----------------------------------------------------
    console.log("\n2. Testing receipt ID mismatch validation...");
    batch = writeBatch(db);
    const badReceiptId = "different_request_id_123";
    const badReceiptRef = doc(db, 'users', userId, 'workoutImports', badReceiptId);
    batch.set(badReceiptRef, {
      importRequestId: "some_other_id_abc", // mismatch
      workoutId: "workout_new_999",
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });
    // Write new parent workout to satisfy receipt dependency
    const parentNewRef = doc(db, 'users', userId, 'workouts', "workout_new_999");
    batch.set(parentNewRef, {
      workoutId: "workout_new_999",
      workoutName: "Some Name",
      workoutDate: "2026-07-02",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "Batch with mismatched receipt ID in doc path vs field is rejected");

    // ----------------------------------------------------
    // TEST 3: Duplicate importRequestId is blocked (Idempotency)
    // ----------------------------------------------------
    console.log("\n3. Testing duplicate importRequestId create is blocked (idempotency)...");
    batch = writeBatch(db);
    const dupWorkoutId = "workout_duplicate_123";
    const dupWorkoutRef = doc(db, 'users', userId, 'workouts', dupWorkoutId);
    batch.set(dupWorkoutRef, {
      workoutId: dupWorkoutId,
      workoutName: "Dup Name",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    // Reuse original importRequestId
    const dupReceiptRef = doc(db, 'users', userId, 'workoutImports', importRequestId);
    batch.set(dupReceiptRef, {
      importRequestId,
      workoutId: dupWorkoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "Re-creating an existing receipt ID is blocked");

    // ----------------------------------------------------
    // TEST 4: Same request ID and different hash
    // ----------------------------------------------------
    console.log("\n4. Testing same request ID and different hash create is blocked...");
    batch = writeBatch(db);
    const diffHashReceiptRef = doc(db, 'users', userId, 'workoutImports', importRequestId);
    batch.set(diffHashReceiptRef, {
      importRequestId,
      workoutId: "workout_some_other_id_777",
      payloadHash: "f00000000000000000000000000000000000000000000000000000000000000f",
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "Creating with an existing ID even with different hash is blocked");

    // ----------------------------------------------------
    // TEST 5: Receipt pointing to an existing unrelated workout denied
    // ----------------------------------------------------
    console.log("\n5. Testing receipt pointing to an existing unrelated workout is denied...");
    batch = writeBatch(db);
    const newReceiptId = "manual_20260701_strength_new_999";
    const newReceiptRef = doc(db, 'users', userId, 'workoutImports', newReceiptId);
    batch.set(newReceiptRef, {
      importRequestId: newReceiptId,
      workoutId: workoutId, // existing workoutId from Test 1
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "New receipt pointing to a pre-existing workout is denied");

    // ----------------------------------------------------
    // TEST 6: Child-only create without parent denied
    // ----------------------------------------------------
    console.log("\n6. Testing child-only create without parent in batch or database is denied...");
    batch = writeBatch(db);
    const lonelyExRef = doc(db, 'users', userId, 'workouts', "nonexistent_workout", "exercises", "ex_EX1234_0");
    batch.set(lonelyExRef, {
      workoutExerciseId: "ex_EX1234_0",
      exerciseId: "EX1234",
      exerciseNameSnapshot: "Isolated",
      exerciseOrder: 0
    });

    await assertFails(batch.commit(), "Creating exercise child without parent is denied");

    // ----------------------------------------------------
    // TEST 7: New parent with non-Planned status denied
    // ----------------------------------------------------
    console.log("\n7. Testing new parent with non-Planned status is denied...");
    batch = writeBatch(db);
    const nonPlannedWorkoutId = "workout_nonplanned_999";
    const nonPlannedWorkoutRef = doc(db, 'users', userId, 'workouts', nonPlannedWorkoutId);
    batch.set(nonPlannedWorkoutRef, {
      workoutId: nonPlannedWorkoutId,
      workoutName: "Non Planned",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Completed", // Completed instead of Planned
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    const nonPlannedExRef = doc(db, 'users', userId, 'workouts', nonPlannedWorkoutId, "exercises", "ex_EX0001_0");
    batch.set(nonPlannedExRef, {
      workoutExerciseId: "ex_EX0001_0",
      exerciseId: "EX0001",
      exerciseNameSnapshot: "Plannish",
      exerciseOrder: 0
    });

    await assertFails(batch.commit(), "New parent created with Completed status blocks child writes");

    // ----------------------------------------------------
    // TEST 8: Completed-parent child create/update denied
    // ----------------------------------------------------
    console.log("\n8. Testing child write/update under pre-existing Completed workout is denied...");
    const completedWorkoutId = "workout_completed_test";
    const completedWorkoutRef = doc(db, 'users', userId, 'workouts', completedWorkoutId);

    // Create as Planned
    await setDoc(completedWorkoutRef, {
      workoutId: completedWorkoutId,
      workoutName: "Workout Done",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // Update to Completed
    await updateDoc(completedWorkoutRef, {
      workoutStatus: "Completed",
      updatedAt: serverTimestamp()
    });

    // Now attempt to write a child exercise under this Completed workout
    const completedChildRef = doc(db, 'users', userId, 'workouts', completedWorkoutId, "exercises", "ex_EX0001_0");
    await assertFails(
      setDoc(completedChildRef, {
        workoutExerciseId: "ex_EX0001_0",
        exerciseId: "EX0001",
        exerciseNameSnapshot: "Denied",
        exerciseOrder: 0
      }),
      "Adding a child exercise to an already Completed workout is denied"
    );

    // ----------------------------------------------------
    // TEST 9: Malformed payloadHash denied
    // ----------------------------------------------------
    console.log("\n9. Testing malformed hash denied...");
    batch = writeBatch(db);
    const malformedReceiptId = "manual_20260701_strength_malformed_001";
    const malformedReceiptRef = doc(db, 'users', userId, 'workoutImports', malformedReceiptId);
    batch.set(malformedReceiptRef, {
      importRequestId: malformedReceiptId,
      workoutId: "workout_malformed_999",
      payloadHash: "shorterned-hash-123", // invalid length and chars
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });
    // Add parent workout to satisfy receipt dependency
    const malformedWorkoutRef = doc(db, 'users', userId, 'workouts', "workout_malformed_999");
    batch.set(malformedWorkoutRef, {
      workoutId: "workout_malformed_999",
      workoutName: "Malformed",
      workoutDate: "2026-07-02",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "Receipt with malformed payloadHash is denied");

    // ----------------------------------------------------
    // ----------------------------------------------------
    // TEST 10: Receipt update denied; authorized listing and
    // conditional deletion remain allowed
    // ----------------------------------------------------
    console.log("\n10. Testing workout-import receipt permissions...");
    const existingReceiptRef = doc(db, 'users', userId, 'workoutImports', importRequestId);

    await assertFails(
      updateDoc(existingReceiptRef, { status: "Pending" }),
      "Receipt update is denied"
    );

    await assertSucceeds(
      getDocs(collection(db, 'users', userId, 'workoutImports')),
      "Authorized user can list their workout-import receipts"
    );

    await assertSucceeds(
      deleteDoc(existingReceiptRef),
      "Receipt deletion succeeds when the linked workout is deletable"
    );

    // ----------------------------------------------------
    // TEST 10A: Explicit marker schema and deletion identity
    // ----------------------------------------------------
    console.log("\n10A. Testing explicit test-workout marker enforcement...");
    const markerBase = {
      workoutName: "Marker rules check",
      workoutDate: "2026-07-03",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    const invalidMarkerRef = doc(db, 'users', userId, 'workouts', 'invalid_marker_workout');
    await assertFails(setDoc(invalidMarkerRef, {
      ...markerBase,
      workoutId: 'invalid_marker_workout',
      isTestWorkout: null
    }), 'Present null isTestWorkout is rejected');

    const genuineImportedRef = doc(db, 'users', userId, 'workouts', 'genuine_imported_workout');
    await assertSucceeds(setDoc(genuineImportedRef, {
      ...markerBase,
      workoutId: 'genuine_imported_workout'
    }), 'An unmarked Imported workout remains valid');
    await assertFails(deleteDoc(genuineImportedRef), 'Imported source alone does not grant deletion eligibility');
    await assertFails(updateDoc(genuineImportedRef, {
      isTestWorkout: true,
      updatedAt: serverTimestamp()
    }), 'Ordinary updates cannot add the test marker');

    const explicitFalseRef = doc(db, 'users', userId, 'workouts', 'explicit_false_workout');
    await assertSucceeds(setDoc(explicitFalseRef, {
      ...markerBase,
      workoutId: 'explicit_false_workout',
      isTestWorkout: false
    }), 'Explicit boolean false test marker is accepted as non-test');
    await assertFails(deleteDoc(explicitFalseRef), 'Explicit false does not grant deletion eligibility');

    const markedTestRef = doc(db, 'users', userId, 'workouts', 'explicit_test_workout');
    await assertSucceeds(setDoc(markedTestRef, {
      ...markerBase,
      workoutId: 'explicit_test_workout',
      isTestWorkout: true
    }), 'Explicit boolean true test marker is accepted');
    await assertSucceeds(deleteDoc(markedTestRef), 'Explicitly marked test workout deletion is allowed');

    // ----------------------------------------------------
    // TEST 11: Invalid SetLog causes full atomic rollback
    // ----------------------------------------------------
    console.log("\n11. Testing invalid SetLog structure rolls back entire batch...");
    const rollbackWorkoutId = "workout_rollback_999";
    const rollbackReceiptId = "manual_rollback_001";

    batch = writeBatch(db);

    // Valid workout
    batch.set(doc(db, 'users', userId, 'workouts', rollbackWorkoutId), {
      workoutId: rollbackWorkoutId,
      workoutName: "Rollback Parent",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // Valid exercise
    batch.set(doc(db, 'users', userId, 'workouts', rollbackWorkoutId, "exercises", "ex_EX0001_0"), {
      workoutExerciseId: "ex_EX0001_0",
      exerciseId: "EX0001",
      exerciseNameSnapshot: "EX1",
      exerciseOrder: 0
    });

    // Invalid set log (fails schema checks due to massive actualReps and bad completionStatus)
    batch.set(doc(db, 'users', userId, 'workouts', rollbackWorkoutId, "exercises", "ex_EX0001_0", "sets", "set_1"), {
      setId: "set_1",
      setNumber: 1,
      completionStatus: "SuperComplete", // Invalid enum status
      actualReps: 999999 // Out of range [0, 500]
    });

    // Valid receipt
    batch.set(doc(db, 'users', userId, 'workoutImports', rollbackReceiptId), {
      importRequestId: rollbackReceiptId,
      workoutId: rollbackWorkoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });

    await assertFails(batch.commit(), "Batch containing one invalid SetLog is completely rejected");

    // Verify parent workout does NOT exist in the database (proving full atomic rollback)
    const rolledBackSnap = await getDoc(doc(db, 'users', userId, 'workouts', rollbackWorkoutId));
    if (!rolledBackSnap.exists()) {
      console.log("   [PASS] Verified parent workout is absent from the database (successful atomic rollback)");
    } else {
      console.error("   [FAIL] Parent workout exists! Atomic rollback failed.");
      throw new Error("Atomic rollback failed");
    }

    // ----------------------------------------------------
    // TEST 12: Realistic batch does not exceed rules access-call limits
    // ----------------------------------------------------
    console.log("\n12. Testing realistic 17-write batch runs successfully without exceeding access-call limits...");
    // Test 1 already ran successfully under actual emulator rules constraints!
    console.log("   [PASS] 17-write batch successfully committed under actual rules access constraints.");

    // ----------------------------------------------------
    // TEST 13: Receipt read authorization checks
    // ----------------------------------------------------
    console.log("\n13. Testing receipt read authorization checks...");
    // Authorized user njfagan should succeed
    const rSnap = doc(db, 'users', userId, 'workoutImports', importRequestId);
    await assertSucceeds(getDoc(rSnap), "Authorized user can read their own import receipt");

    // Unauthorized user should fail
    const unauthContext = testEnv.authenticatedContext("user_other_id", {
      email: 'other@gmail.com',
      email_verified: true
    });
    const unauthDb = unauthContext.firestore();
    const badReceiptRefUnauth = doc(unauthDb, 'users', userId, 'workoutImports', importRequestId);
    await assertFails(getDoc(badReceiptRefUnauth), "Unauthorized user is blocked from reading another user's receipt");

    // ----------------------------------------------------
    // TEST 14: Invalid new-parent states
    // ----------------------------------------------------
    console.log("\n14. Testing invalid new-parent states (In Progress, Cancelled, Completed)...");

    // Status: In Progress
    batch = writeBatch(db);
    const inProgressWorkoutId = "workout_in_progress_fail";
    batch.set(doc(db, 'users', userId, 'workouts', inProgressWorkoutId), {
      workoutId: inProgressWorkoutId,
      workoutName: "In Progress Fail",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "In Progress", // invalid for initial import
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(doc(db, 'users', userId, 'workoutImports', "manual_inprogress_receipt"), {
      importRequestId: "manual_inprogress_receipt",
      workoutId: inProgressWorkoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });
    await assertFails(batch.commit(), "Batch with new In Progress workout is denied");

    // Status: Cancelled
    batch = writeBatch(db);
    const cancelledWorkoutId = "workout_cancelled_fail";
    batch.set(doc(db, 'users', userId, 'workouts', cancelledWorkoutId), {
      workoutId: cancelledWorkoutId,
      workoutName: "Cancelled Fail",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Cancelled", // invalid for initial import
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(doc(db, 'users', userId, 'workoutImports', "manual_cancelled_receipt"), {
      importRequestId: "manual_cancelled_receipt",
      workoutId: cancelledWorkoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });
    await assertFails(batch.commit(), "Batch with new Cancelled workout is denied");

    // Status: Completed
    batch = writeBatch(db);
    const completedFailWorkoutId = "workout_completed_fail";
    batch.set(doc(db, 'users', userId, 'workouts', completedFailWorkoutId), {
      workoutId: completedFailWorkoutId,
      workoutName: "Completed Fail",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Completed", // invalid for initial import
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    batch.set(doc(db, 'users', userId, 'workoutImports', "manual_completed_receipt"), {
      importRequestId: "manual_completed_receipt",
      workoutId: completedFailWorkoutId,
      payloadHash,
      status: "Completed",
      schemaVersion: "1.0",
      createdAt: serverTimestamp()
    });
    await assertFails(batch.commit(), "Batch with new Completed workout is denied");

    // ----------------------------------------------------
    // TEST 15: Existing mutable parent transitions
    // ----------------------------------------------------
    console.log("\n15. Testing existing mutable parent transitions...");
    const mutableWorkoutId = "workout_mutable_transitions";
    const mutableWorkoutRef = doc(db, 'users', userId, 'workouts', mutableWorkoutId);

    // Create a pre-existing Planned workout
    await setDoc(mutableWorkoutRef, {
      workoutId: mutableWorkoutId,
      workoutName: "Mutable Workout",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "Planned",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    const transitionChildId = "ex_EX0001_transition";
    const transitionChildRef = doc(db, 'users', userId, 'workouts', mutableWorkoutId, 'exercises', transitionChildId);

    // 15a. Child create under Planned parent succeeds
    await assertSucceeds(
      setDoc(transitionChildRef, {
        workoutExerciseId: transitionChildId,
        exerciseId: "EX0001",
        exerciseNameSnapshot: "Transition Ex",
        exerciseOrder: 0
      }),
      "Child exercise create under Planned parent succeeds"
    );

    // 15b. Child update under Planned parent succeeds
    await assertSucceeds(
      updateDoc(transitionChildRef, {
        exerciseNameSnapshot: "Transition Ex Updated"
      }),
      "Child exercise update under Planned parent succeeds"
    );

    // Change parent to In Progress
    await updateDoc(mutableWorkoutRef, {
      workoutStatus: "In Progress",
      updatedAt: serverTimestamp()
    });

    const transitionChild2Id = "ex_EX0002_transition";
    const transitionChild2Ref = doc(db, 'users', userId, 'workouts', mutableWorkoutId, 'exercises', transitionChild2Id);

    // 15c. Child create under In Progress parent succeeds
    await assertSucceeds(
      setDoc(transitionChild2Ref, {
        workoutExerciseId: transitionChild2Id,
        exerciseId: "EX0002",
        exerciseNameSnapshot: "Transition Ex 2",
        exerciseOrder: 1
      }),
      "Child exercise create under In Progress parent succeeds"
    );

    // 15d. Child update under In Progress parent succeeds
    await assertSucceeds(
      updateDoc(transitionChildRef, {
        exerciseNameSnapshot: "Transition Ex Updated Again"
      }),
      "Child exercise update under In Progress parent succeeds"
    );

    // ----------------------------------------------------
    // TEST 16: Cancelled and Completed parent (no modifications)
    // ----------------------------------------------------
    console.log("\n16. Testing Cancelled and Completed parent (no modifications allowed)...");

    // 16-Cancelled. Change parent to Cancelled
    await updateDoc(mutableWorkoutRef, {
      workoutStatus: "Cancelled",
      completedAt: null,
      updatedAt: serverTimestamp()
    });

    const blockedChildCancelledId = "ex_EX0003_cancelled_blocked";
    const blockedChildCancelledRef = doc(db, 'users', userId, 'workouts', mutableWorkoutId, 'exercises', blockedChildCancelledId);

    // 16a. Child create under Cancelled parent is denied
    await assertFails(
      setDoc(blockedChildCancelledRef, {
        workoutExerciseId: blockedChildCancelledId,
        exerciseId: "EX0003",
        exerciseNameSnapshot: "Blocked Ex Cancelled",
        exerciseOrder: 2
      }),
      "Child exercise create under Cancelled parent is denied"
    );

    // 16b. Child update under Cancelled parent is denied
    await assertFails(
      updateDoc(transitionChildRef, {
        exerciseNameSnapshot: "Transition Ex Try Hack Cancelled"
      }),
      "Child exercise update under Cancelled parent is denied"
    );

    // 16-Completed. Use a separate pre-existing In Progress parent and change it to Completed.
    const completedParentWorkoutId = "workout_completed_parent_blocked";
    const completedParentWorkoutRef = doc(db, 'users', userId, 'workouts', completedParentWorkoutId);
    await setDoc(completedParentWorkoutRef, {
      workoutId: completedParentWorkoutId,
      workoutName: "Completed Parent Workout",
      workoutDate: "2026-07-01",
      workoutType: "Strength",
      workoutStatus: "In Progress",
      source: "Imported",
      schemaVersion: "3.0",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    const completedParentExistingChildId = "ex_EX0001_completed_transition";
    const completedParentExistingChildRef = doc(db, 'users', userId, 'workouts', completedParentWorkoutId, 'exercises', completedParentExistingChildId);
    await setDoc(completedParentExistingChildRef, {
      workoutExerciseId: completedParentExistingChildId,
      exerciseId: "EX0001",
      exerciseNameSnapshot: "Completed Parent Existing Ex",
      exerciseOrder: 0
    });

    await updateDoc(completedParentWorkoutRef, {
      workoutStatus: "Completed",
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    const blockedChildId = "ex_EX0003_blocked";
    const blockedChildRef = doc(db, 'users', userId, 'workouts', completedParentWorkoutId, 'exercises', blockedChildId);

    // 16c. Child create under Completed parent is denied
    await assertFails(
      setDoc(blockedChildRef, {
        workoutExerciseId: blockedChildId,
        exerciseId: "EX0003",
        exerciseNameSnapshot: "Blocked Ex Completed",
        exerciseOrder: 2
      }),
      "Child exercise create under Completed parent is denied"
    );

    // 16d. Child update under Completed parent is denied
    await assertFails(
      updateDoc(completedParentExistingChildRef, {
        exerciseNameSnapshot: "Transition Ex Try Hack Completed"
      }),
      "Child exercise update under Completed parent is denied"
    );


    // ----------------------------------------------------
    // TEST 17: Workout cancellation and planVersion regression tests
    // ----------------------------------------------------
    console.log("\n17. Testing workout cancellation, completion, planVersion, and blockLabel boundaries...");
    await testEnv.clearFirestore();

    const baseWorkout = (id: string, status: string = 'Planned', planVersion: any = 1) => {
      const data: any = {
        workoutId: id,
        workoutName: `Lifecycle ${id}`,
        workoutDate: '2026-07-16',
        workoutType: 'Strength',
        workoutStatus: status,
        completedAt: null,
        source: 'Custom GPT',
        schemaVersion: '3.0',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      if (planVersion !== undefined) {
        data.planVersion = planVersion;
      }

      if (status === 'In Progress' || status === 'Completed') {
        data.startedAt = serverTimestamp();
      }
      if (status === 'Completed') {
        data.completedAt = serverTimestamp();
      }

      return data;
    };

    const exercisePayload = (id: string, blockLabel: string = 'A') => ({
      workoutExerciseId: id,
      exerciseId: 'EX0001',
      exerciseNameSnapshot: 'Barbell Bench Press',
      exerciseOrder: 1,
      blockLabel,
      blockType: 'Straight',
      blockOrder: 1,
      exerciseOrderInBlock: 1
    });

    const setPayload = (id: string, setNumber: number, completionStatus: string) => ({
      setId: id,
      setNumber,
      completionStatus,
      completedAt: completionStatus === 'Completed' ? serverTimestamp() : null,
      updatedAt: serverTimestamp()
    });

    const seedWorkoutWithSets = async (id: string, status: string, planVersion: any = 1, marker?: boolean) => {
      const workoutRef = doc(db, 'users', userId, 'workouts', id);
      const exerciseRef = doc(db, 'users', userId, 'workouts', id, 'exercises', 'ex_1');
      const seedBatch = writeBatch(db);
      const workoutData = baseWorkout(id, 'Planned', planVersion);
      if (marker !== undefined) workoutData.isTestWorkout = marker;
      seedBatch.set(workoutRef, workoutData);
      seedBatch.set(exerciseRef, exercisePayload('ex_1'));
      seedBatch.set(doc(db, 'users', userId, 'workouts', id, 'exercises', 'ex_1', 'sets', 'set_pending'), setPayload('set_pending', 1, 'Pending'));
      seedBatch.set(doc(db, 'users', userId, 'workouts', id, 'exercises', 'ex_1', 'sets', 'set_completed'), setPayload('set_completed', 2, 'Completed'));
      seedBatch.set(doc(db, 'users', userId, 'workouts', id, 'exercises', 'ex_1', 'sets', 'set_skipped'), setPayload('set_skipped', 3, 'Skipped'));
      await assertSucceeds(seedBatch.commit(), `Seed Planned workout ${id} with planVersion ${planVersion}`);

      if (status === 'In Progress' || status === 'Completed') {
        await assertSucceeds(updateDoc(workoutRef, {
          workoutStatus: 'In Progress',
          startedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }), `Transition seeded workout ${id} to In Progress`);
      }

      if (status === 'Completed') {
        await assertSucceeds(updateDoc(workoutRef, {
          workoutStatus: 'Completed',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }), `Transition seeded workout ${id} to Completed`);
      }

      return workoutRef;
    };

    const cancelWorkoutBatch = async (id: string, actingDb = db, mutateWorkoutFields: Record<string, unknown> = {}) => {
      const cancelBatch = writeBatch(actingDb);
      const workoutRef = doc(actingDb, 'users', userId, 'workouts', id);
      cancelBatch.update(workoutRef, {
        workoutStatus: 'Cancelled',
        completedAt: null,
        updatedAt: serverTimestamp(),
        ...mutateWorkoutFields
      });
      cancelBatch.update(doc(actingDb, 'users', userId, 'workouts', id, 'exercises', 'ex_1', 'sets', 'set_pending'), {
        completionStatus: 'Skipped',
        completedAt: null,
        updatedAt: serverTimestamp()
      });
      return cancelBatch.commit();
    };

    await seedWorkoutWithSets('cancel_planned_plan_v1', 'Planned', 1);
    await assertSucceeds(cancelWorkoutBatch('cancel_planned_plan_v1'), 'Planned workout with valid planVersion can be cancelled atomically');
    let cancelledWorkout = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_planned_plan_v1'));
    assert(cancelledWorkout.exists(), 'Cancelled workout record should remain present.');
    assert(cancelledWorkout.data()?.workoutStatus === 'Cancelled', 'Cancelled workout status should be persisted.');
    assert(cancelledWorkout.data()?.completedAt === null, 'Cancelled workout completedAt should be null.');
    let pendingSet = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_planned_plan_v1', 'exercises', 'ex_1', 'sets', 'set_pending'));
    let completedSet = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_planned_plan_v1', 'exercises', 'ex_1', 'sets', 'set_completed'));
    let skippedSet = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_planned_plan_v1', 'exercises', 'ex_1', 'sets', 'set_skipped'));
    assert(pendingSet.exists() && completedSet.exists() && skippedSet.exists(), 'Existing set records should remain present after cancellation.');
    assert(pendingSet.data()?.completionStatus === 'Skipped', 'Pending set should become Skipped.');
    assert(completedSet.data()?.completionStatus === 'Completed', 'Completed set should remain Completed.');
    assert(skippedSet.data()?.completionStatus === 'Skipped', 'Already Skipped set should remain Skipped.');

    await seedWorkoutWithSets('cancel_in_progress_plan_v1', 'In Progress', 1);
    await assertSucceeds(cancelWorkoutBatch('cancel_in_progress_plan_v1'), 'In Progress workout with valid planVersion can be cancelled atomically');

    const unauthorizedCancelDb = testEnv.authenticatedContext('other_user', {
      email: 'other@example.com',
      email_verified: true
    }).firestore();
    await seedWorkoutWithSets('cancel_unauthorized_plan_v1', 'Planned', 1);
    await assertFails(cancelWorkoutBatch('cancel_unauthorized_plan_v1', unauthorizedCancelDb), 'Unauthorized user cannot cancel another user workout');

    await seedWorkoutWithSets('cancel_completed_plan_v1', 'Completed', 1);
    await assertFails(cancelWorkoutBatch('cancel_completed_plan_v1'), 'Completed workout cannot be cancelled or reopened through cancellation');

    await seedWorkoutWithSets('cancel_unrelated_mutation_plan_v1', 'Planned', 1);
    await assertFails(cancelWorkoutBatch('cancel_unrelated_mutation_plan_v1', db, { workoutName: 'Unauthorized cancellation rename' }), 'Cancellation transition cannot alter unrelated workout fields');
    let atomicWorkout = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_unrelated_mutation_plan_v1'));
    let atomicPendingSet = await getDoc(doc(db, 'users', userId, 'workouts', 'cancel_unrelated_mutation_plan_v1', 'exercises', 'ex_1', 'sets', 'set_pending'));
    assert(atomicWorkout.data()?.workoutStatus === 'Planned', 'Denied cancellation batch leaves workout unchanged.');
    assert(atomicPendingSet.data()?.completionStatus === 'Pending', 'Denied cancellation batch leaves child set unchanged.');

    await assertSucceeds(setDoc(doc(db, 'users', userId, 'workouts', 'missing_plan_version'), baseWorkout('missing_plan_version', 'Planned', undefined)), 'Workout without planVersion remains valid for legacy records');
    for (const [suffix, invalidPlanVersion] of Object.entries({ string: '1', float: 1.5, zero: 0, negative: -1 })) {
      const invalidWorkout = baseWorkout(`invalid_plan_${suffix}`, 'Planned', invalidPlanVersion);
      await assertFails(setDoc(doc(db, 'users', userId, 'workouts', `invalid_plan_${suffix}`), invalidWorkout), `Invalid planVersion ${suffix} is rejected`);
    }

    await seedWorkoutWithSets('complete_plan_v1', 'In Progress', 1);
    await assertSucceeds(updateDoc(doc(db, 'users', userId, 'workouts', 'complete_plan_v1'), {
      workoutStatus: 'Completed',
      completedAt: serverTimestamp(),
      sessionRPE: 7,
      howFeltPainIssues: '',
      workoutNotes: '',
      updatedAt: serverTimestamp()
    }), 'Legitimate workout completion is not blocked by planVersion');

    await seedWorkoutWithSets('start_plan_v1', 'Planned', 1);
    await assertSucceeds(updateDoc(doc(db, 'users', userId, 'workouts', 'start_plan_v1'), {
      workoutStatus: 'In Progress',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Existing start workout transition remains valid with planVersion');

    // Marked workout lifecycle uses the same partial parent-write pattern as TodayView.
    const markedLifecycleRef = await seedWorkoutWithSets('marked_lifecycle', 'Planned', 1, true);
    await assertSucceeds(updateDoc(markedLifecycleRef, {
      workoutStatus: 'In Progress',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Explicitly marked test workout can start');
    const markedSetRef = doc(db, 'users', userId, 'workouts', 'marked_lifecycle', 'exercises', 'ex_1', 'sets', 'set_pending');
    await assertSucceeds(Promise.all([
      setDoc(markedSetRef, setPayload('set_pending', 1, 'Completed')),
      updateDoc(markedLifecycleRef, { updatedAt: serverTimestamp() })
    ]), 'Set logging plus the actual partial parent touch succeeds for a marked workout');
    let markedLifecycle = await getDoc(markedLifecycleRef);
    assert(markedLifecycle.data()?.isTestWorkout === true, 'Set logging must preserve explicit true marker.');
    await assertSucceeds(updateDoc(markedLifecycleRef, {
      workoutStatus: 'Completed',
      completedAt: serverTimestamp(),
      sessionRPE: 7,
      howFeltPainIssues: '',
      workoutNotes: '',
      updatedAt: serverTimestamp()
    }), 'Explicitly marked test workout can complete');
    markedLifecycle = await getDoc(markedLifecycleRef);
    assert(markedLifecycle.data()?.isTestWorkout === true, 'Completion must preserve explicit true marker.');

    await seedWorkoutWithSets('marked_cancel', 'Planned', 1, true);
    await assertSucceeds(cancelWorkoutBatch('marked_cancel'), 'Explicitly marked test workout can cancel');
    const markedCancelled = await getDoc(doc(db, 'users', userId, 'workouts', 'marked_cancel'));
    assert(markedCancelled.data()?.isTestWorkout === true, 'Cancellation must preserve explicit true marker.');

    const unmarkedLifecycleRef = await seedWorkoutWithSets('unmarked_lifecycle', 'Planned', 1);
    await assertSucceeds(updateDoc(unmarkedLifecycleRef, {
      workoutStatus: 'In Progress',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Unmarked workout can start without acquiring a marker');
    const unmarkedLifecycle = await getDoc(unmarkedLifecycleRef);
    assert(!('isTestWorkout' in (unmarkedLifecycle.data() ?? {})), 'Ordinary unmarked workout must remain unmarked.');

    const falseMarkerRef = await seedWorkoutWithSets('false_marker_lifecycle', 'Planned', 1, false);
    await assertSucceeds(updateDoc(falseMarkerRef, {
      workoutStatus: 'In Progress',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 'Explicit false marker survives an ordinary lifecycle update');
    const falseMarkerWorkout = await getDoc(falseMarkerRef);
    assert(falseMarkerWorkout.data()?.isTestWorkout === false, 'Explicit false marker must remain false.');

    const markedBeforeMutation = markedCancelled.data()!;
    await assertFails(updateDoc(doc(db, 'users', userId, 'workouts', 'marked_cancel'), {
      isTestWorkout: false,
      updatedAt: serverTimestamp()
    }), 'Lifecycle update cannot toggle a true test marker to false');
    const { isTestWorkout: _removedMarker, ...replacementWithoutMarker } = markedBeforeMutation;
    await assertFails(setDoc(doc(db, 'users', userId, 'workouts', 'marked_cancel'), {
      ...replacementWithoutMarker,
      updatedAt: serverTimestamp()
    }), 'Replacement-style parent write cannot remove a true test marker');

    await seedWorkoutWithSets('block_label_rules', 'Planned', 1);
    await assertSucceeds(setDoc(doc(db, 'users', userId, 'workouts', 'block_label_rules', 'exercises', 'label_31'), exercisePayload('label_31', 'A'.repeat(31))), 'Firestore accepts 31-character blockLabel');
    await assertSucceeds(setDoc(doc(db, 'users', userId, 'workouts', 'block_label_rules', 'exercises', 'label_32'), exercisePayload('label_32', 'B'.repeat(32))), 'Firestore accepts 32-character blockLabel');
    await assertFails(setDoc(doc(db, 'users', userId, 'workouts', 'block_label_rules', 'exercises', 'label_33'), exercisePayload('label_33', 'C'.repeat(33))), 'Firestore rejects 33-character blockLabel');

    // ----------------------------------------------------
    // TEST 18: Hash / Idempotency Unit Tests
    // ----------------------------------------------------
    console.log("\n18. Running canonical payload hashing contract tests...");

    const basePayload: ImportWorkoutPayload = {
      importRequestId: "req_123",
      workoutName: "Peak Load Day",
      workoutDate: "2026-07-01",
      workoutType: WorkoutType.Strength,
      coachSummary: "Nice peak day.",
      readinessId: "readiness_123",
      source: "Imported",
      exercises: [
        {
          exerciseId: "EX0001",
          exerciseNameSnapshot: "Barbell Squat",
          exerciseOrder: 0,
          targetSets: 3,
          targetReps: "5",
          targetDurationSec: null,
          recommendedRestSec: 180,
          restBetweenExercisesSec: 90,
          restBetweenRoundsSec: 120,
          restAfterExerciseSec: null,
          targetLoadValue: 225,
          targetLoadUnit: "lb",
          targetLoadType: "Absolute",
          targetRPE: 8.5,
          displayedTechniqueCue: "Drive knees out",
          sessionCoaching: "Strict pause",
          blockLabel: "A",
          blockType: BlockType.Straight,
          blockOrder: 1,
          exerciseOrderInBlock: 1,
          sets: [
            { setNumber: 1, completionStatus: CompletionStatus.Pending, actualLoadValue: 225, actualLoadUnit: "lb", actualLoadType: "Absolute", actualReps: 5, actualDurationSec: null, actualRPE: null }
          ]
        }
      ]
    };

    const baseHash = await computeSha256(sanitizeAndSerializePayload(basePayload));
    console.log(`   Base payload hash computed: ${baseHash}`);

    // A. Identical payload with different key sorting order produces identical hash
    const reorderedPayload = JSON.parse(JSON.stringify(basePayload));
    const reorderedPayloadWithDiffOrder = {
      exercises: reorderedPayload.exercises,
      workoutType: reorderedPayload.workoutType,
      workoutDate: reorderedPayload.workoutDate,
      workoutName: reorderedPayload.workoutName,
      coachSummary: reorderedPayload.coachSummary,
      readinessId: reorderedPayload.readinessId,
      source: reorderedPayload.source,
      importRequestId: reorderedPayload.importRequestId
    } as any;
    const reorderedHash = await computeSha256(sanitizeAndSerializePayload(reorderedPayloadWithDiffOrder));
    if (baseHash === reorderedHash) {
      console.log("   [PASS] Different JSON key property orders produce identical stable hash.");
    } else {
      console.error(`   [FAIL] Expected same hash but got: Base=${baseHash}, Reordered=${reorderedHash}`);
      throw new Error("Sorting stability test failed");
    }

    // B. Insignificant whitespace differences in fields produce identical hash due to trimming
    const whitespacePayload = JSON.parse(JSON.stringify(basePayload));
    whitespacePayload.workoutName = "  Peak Load Day  ";
    whitespacePayload.exercises[0].exerciseNameSnapshot = " Barbell Squat ";
    const whitespaceHash = await computeSha256(sanitizeAndSerializePayload(whitespacePayload));
    if (baseHash === whitespaceHash) {
      console.log("   [PASS] Insignificant whitespace differences are normalized and produce identical hash.");
    } else {
      console.error(`   [FAIL] Whitespace normalization failed. Base=${baseHash}, Whitespace=${whitespaceHash}`);
      throw new Error("Whitespace trimming test failed");
    }

    // C. Omitted optional field vs explicit null produces identical hash
    const omittedPayload = JSON.parse(JSON.stringify(basePayload));
    delete omittedPayload.exercises[0].restAfterExerciseSec; // was omitted in JSON
    const omittedHash = await computeSha256(sanitizeAndSerializePayload(omittedPayload));
    if (baseHash === omittedHash) {
      console.log("   [PASS] Omitted optional field vs explicit null produces identical hash.");
    } else {
      console.error(`   [FAIL] Optional field default fallback mismatch. Base=${baseHash}, Omitted=${omittedHash}`);
      throw new Error("Omitted optional vs null test failed");
    }

    // D. Changed readinessId produces a different hash
    const diffReadinessPayload = JSON.parse(JSON.stringify(basePayload));
    diffReadinessPayload.readinessId = "readiness_999";
    const diffReadinessHash = await computeSha256(sanitizeAndSerializePayload(diffReadinessPayload));
    if (baseHash !== diffReadinessHash) {
      console.log("   [PASS] Changed readinessId produces a different hash.");
    } else {
      console.error("   [FAIL] Changed readinessId produced identical hash!");
      throw new Error("ReadinessId hash participation test failed");
    }

    // E. Changed source produces a different hash
    const diffSourcePayload = JSON.parse(JSON.stringify(basePayload));
    diffSourcePayload.source = "Custom GPT";
    const diffSourceHash = await computeSha256(sanitizeAndSerializePayload(diffSourcePayload));
    if (baseHash !== diffSourceHash) {
      console.log("   [PASS] Changed source produces a different hash.");
    } else {
      console.error("   [FAIL] Changed source produced identical hash!");
      throw new Error("Source hash participation test failed");
    }

    // F. Changed blockType produces a different hash
    const diffBlockTypePayload = JSON.parse(JSON.stringify(basePayload));
    diffBlockTypePayload.exercises[0].blockType = BlockType.Superset;
    const diffBlockTypeHash = await computeSha256(sanitizeAndSerializePayload(diffBlockTypePayload));
    if (baseHash !== diffBlockTypeHash) {
      console.log("   [PASS] Changed blockType produces a different hash.");
    } else {
      console.error("   [FAIL] Changed blockType produced identical hash!");
      throw new Error("BlockType hash participation test failed");
    }

    // G. Changed rest value produces a different hash
    const diffRestPayload = JSON.parse(JSON.stringify(basePayload));
    diffRestPayload.exercises[0].restBetweenExercisesSec = 120;
    const diffRestHash = await computeSha256(sanitizeAndSerializePayload(diffRestPayload));
    if (baseHash !== diffRestHash) {
      console.log("   [PASS] Changed block rest value produces a different hash.");
    } else {
      console.error("   [FAIL] Changed rest value produced identical hash!");
      throw new Error("Rest value hash participation test failed");
    }

    // H. Changed exercise order produces a different hash
    const diffOrderPayload = JSON.parse(JSON.stringify(basePayload));
    diffOrderPayload.exercises[0].exerciseOrderInBlock = 5;
    const diffOrderHash = await computeSha256(sanitizeAndSerializePayload(diffOrderPayload));
    if (baseHash !== diffOrderHash) {
      console.log("   [PASS] Changed exercise order produces a different hash.");
    } else {
      console.error("   [FAIL] Changed exercise order produced identical hash!");
      throw new Error("Exercise order hash participation test failed");
    }

    // I. Generated SetLog defaults do not participate in the hash (changing set actualReps/completionStatus/notes doesn't change hash)
    const diffSetLogPayload = JSON.parse(JSON.stringify(basePayload));
    diffSetLogPayload.exercises[0].sets[0].completionStatus = CompletionStatus.Completed;
    diffSetLogPayload.exercises[0].sets[0].actualReps = 12;
    diffSetLogPayload.exercises[0].sets[0].notes = "Felt great";
    const diffSetLogHash = await computeSha256(sanitizeAndSerializePayload(diffSetLogPayload));
    if (baseHash === diffSetLogHash) {
      console.log("   [PASS] Generated SetLog performance fields do not participate in the hash.");
    } else {
      console.error(`   [FAIL] SetLog performance fields unexpectedly altered the hash. Base=${baseHash}, DiffSetLog=${diffSetLogHash}`);
      throw new Error("SetLog exclusion test failed");
    }

    // J. importRequestId does not participate in the hash
    const diffReqIdPayload = JSON.parse(JSON.stringify(basePayload));
    diffReqIdPayload.importRequestId = "manual_different_request_id_abc";
    const diffReqIdHash = await computeSha256(sanitizeAndSerializePayload(diffReqIdPayload));
    if (baseHash === diffReqIdHash) {
      console.log("   [PASS] importRequestId does not participate in the hash.");
    } else {
      console.error(`   [FAIL] importRequestId unexpectedly altered the hash. Base=${baseHash}, DiffReqId=${diffReqIdHash}`);
      throw new Error("importRequestId exclusion test failed");
    }

    console.log("\n14. Testing schema-4 read access and callable-only mutation boundary...");
    const schema4WorkoutRef = doc(db, 'users', userId, 'workouts', 'schema4_rules_workout');
    const schema4BlockRef = doc(db, 'users', userId, 'workouts', 'schema4_rules_workout', 'blocks', 'block_1');
    const schema4ExerciseRef = doc(db, 'users', userId, 'workouts', 'schema4_rules_workout', 'blocks', 'block_1', 'exercises', 'exercise_1');
    const schema4SetRef = doc(db, 'users', userId, 'workouts', 'schema4_rules_workout', 'blocks', 'block_1', 'exercises', 'exercise_1', 'sets', 'set_1');
    const schema4AttemptRef = doc(db, 'users', userId, 'workouts', 'schema4_rules_workout', 'protocolAttempts', 'attempt_1');
    await testEnv.withSecurityRulesDisabled(async context => {
      const adminDb = context.firestore();
      const adminBatch = writeBatch(adminDb);
      adminBatch.set(doc(adminDb, schema4WorkoutRef.path), {workoutId: 'schema4_rules_workout', workoutName: 'Rules Protocol', workoutDate: '2026-07-31', workoutType: 'Strength', workoutStatus: 'In Progress', source: 'Manual', schemaVersion: '4.0', activeProtocolClaim: {scope: 'Block', ownerId: 'block_1', attemptId: 'attempt_1', acquiredAtMs: 1, generation: 1}, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
      adminBatch.set(doc(adminDb, schema4BlockRef.path), {blockId: 'block_1', blockOrder: 1, blockType: 'Straight', protocol: {kind: 'AMRAP', durationSec: 60}, lifecycleState: 'Running', currentAttemptId: 'attempt_1'});
      adminBatch.set(doc(adminDb, schema4ExerciseRef.path), {workoutExerciseId: 'exercise_1', exerciseId: 'EX0001', exerciseNameSnapshot: 'Barbell Back Squat', exerciseOrderInBlock: 1, coachingCues: 'Brace', exerciseNotes: ''});
      adminBatch.set(doc(adminDb, schema4SetRef.path), {setId: 'set_1', setNumber: 1, protocol: null, unitStatus: 'Unrecorded'});
      adminBatch.set(doc(adminDb, schema4AttemptRef.path), {attemptId: 'attempt_1', scope: 'Block', ownerId: 'block_1', state: 'Running', startedAtMs: 1, accumulatedPauseMs: 0});
      await adminBatch.commit();
    });
    await assertSucceeds(getDoc(schema4WorkoutRef), 'Authorized owner can read a schema-4 workout');
    await assertSucceeds(getDoc(schema4BlockRef), 'Authorized owner can read schema-4 blocks');
    await assertSucceeds(getDoc(schema4ExerciseRef), 'Authorized owner can read schema-4 exercises');
    await assertSucceeds(getDoc(schema4SetRef), 'Authorized owner can read schema-4 sets');
    await assertSucceeds(getDoc(schema4AttemptRef), 'Authorized owner can read protocol attempts');
    await assertFails(updateDoc(schema4WorkoutRef, {activeProtocolClaim: null, updatedAt: serverTimestamp()}), 'Client cannot bypass callable validation by changing the schema-4 clock claim');
    await assertFails(updateDoc(schema4BlockRef, {lifecycleState: 'Resolved'}), 'Client cannot mutate schema-4 lifecycle state directly');
    await assertFails(updateDoc(schema4ExerciseRef, {exerciseNotes: 'direct write'}), 'Client cannot mutate schema-4 user notes directly');
    await assertFails(updateDoc(schema4SetRef, {unitStatus: 'Recorded'}), 'Client cannot mutate schema-4 set results directly');
    await assertFails(setDoc(doc(db, 'users', userId, 'workouts', 'schema4_rules_workout', 'protocolAttempts', 'attempt_2'), {attemptId: 'attempt_2', state: 'Running'}), 'Client cannot create attempt evidence directly');
    await assertFails(updateDoc(schema4AttemptRef, {state: 'Resolved'}), 'Client cannot mutate attempt evidence directly');
    await assertFails(deleteDoc(schema4AttemptRef), 'Client cannot delete attempt evidence beneath an unmarked workout');

    const schema4UnauthorizedDb = testEnv.authenticatedContext('other_user', {email: 'someone@example.com', email_verified: true}).firestore();
    await assertFails(getDoc(doc(schema4UnauthorizedDb, schema4BlockRef.path)), 'A different account cannot read schema-4 protocol data');

    console.log("\n15. Testing the narrow owner schema-4 test-loader batch exception...");
    const acceptancePayload = JSON.parse(readFileSync('tests/fixtures/issue9-production-acceptance.schema4.json', 'utf8'));
    const acceptanceValidation = validateWorkoutImportPayloadCore(acceptancePayload, [
      {exerciseId: 'EX0001', exerciseName: 'Barbell Back Squat', active: true},
    ]);
    assert(acceptanceValidation.valid && acceptanceValidation.mappedPayload?.kind === 'schema4', `Exact production acceptance payload must map as schema 4: ${JSON.stringify(acceptanceValidation.errors)}`);
    const acceptancePlan = acceptanceValidation.mappedPayload as Schema4MappedPlan;
    assert(countSchema4PersistenceOperations(acceptancePlan).total === 11, 'Exact production acceptance payload must retain 11 writes.');
    const acceptanceHash = await computeSha256(serializeSchema4Plan(acceptancePlan));
    const acceptanceWorkoutId = 'schema4_test_loader_acceptance';
    const acceptanceWorkoutRef = doc(db, 'users', userId, 'workouts', acceptanceWorkoutId);
    const acceptanceReceiptRef = doc(db, 'users', userId, 'workoutImports', acceptancePlan.importRequestId);
    const location = {
      trainingLocationId: 'rules_test_location',
      trainingLocationNameSnapshot: 'Rules Test Location',
      equipmentIdsSnapshot: [],
      loadCapabilitiesSnapshot: {
        dumbbells: {minLb: null, maxLb: null, incrementLb: null},
        kettlebells: {weightsKg: []},
        weightPlates: {maxTotalLoadLb: null},
      },
    };
    const queueSchema4TestBatch = (workoutId: string, requestId: string, invalidBlock = false, marked = true) => {
      const testBatch = writeBatch(db);
      const workoutRef = doc(db, 'users', userId, 'workouts', workoutId);
      const timestamp = () => serverTimestamp();
      testBatch.set(workoutRef, buildSchema4WorkoutDocument({plan: acceptancePlan, workoutId, readinessId: null, location, timestamp, isTestWorkout: marked}));
      for (const block of acceptancePlan.blocks) {
        const blockId = schema4BlockId(block);
        const blockRef = doc(db, 'users', userId, 'workouts', workoutId, 'blocks', blockId);
        const blockDocument = buildSchema4BlockDocument(block, timestamp);
        testBatch.set(blockRef, invalidBlock && block.blockOrder === 2 ? {...blockDocument, lifecycleState: 'Running'} : blockDocument);
        for (const exercise of block.exercises) {
          const exerciseId = schema4ExerciseId(exercise);
          const exerciseRef = doc(db, 'users', userId, 'workouts', workoutId, 'blocks', blockId, 'exercises', exerciseId);
          testBatch.set(exerciseRef, buildSchema4ExerciseDocument(exercise, timestamp));
          for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber += 1) {
            testBatch.set(doc(db, 'users', userId, 'workouts', workoutId, 'blocks', blockId, 'exercises', exerciseId, 'sets', schema4SetId(setNumber)), buildSchema4SetDocument(exercise, setNumber, timestamp));
          }
        }
      }
      testBatch.set(doc(db, 'users', userId, 'workoutImports', requestId), buildSchema4ImportReceiptDocument({importRequestId: requestId, workoutId, payloadHash: acceptanceHash, timestamp}));
      return testBatch;
    };

    await assertSucceeds(queueSchema4TestBatch(acceptanceWorkoutId, acceptancePlan.importRequestId).commit(), 'Exact 11-write schema-4 owner test workout batch succeeds');
    const acceptanceRoot = await getDoc(acceptanceWorkoutRef);
    assert(acceptanceRoot.data()?.schemaVersion === '4.0' && acceptanceRoot.data()?.isTestWorkout === true, 'Schema-4 test root is explicitly marked and versioned.');
    const acceptanceBlocks = await getDocs(collection(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'blocks'));
    assert(acceptanceBlocks.size === 3, 'All three schema-4 blocks exist at nested paths.');
    const acceptanceLegacyExercises = await getDocs(collection(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'exercises'));
    assert(acceptanceLegacyExercises.size === 0, 'Schema-4 insertion creates no legacy flat exercise documents.');
    const acceptanceClusterSet = await getDoc(doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'blocks', 'block_3', 'exercises', 'ex_EX0001_1', 'sets', 'set_1'));
    assert(acceptanceClusterSet.data()?.protocol?.kind === 'Cluster' && acceptanceClusterSet.data()?.lifecycleState === 'NotStarted', 'Cluster protocol and set lifecycle initialization survive exactly.');

    const acceptanceAttemptStates = ['Running', 'Paused', 'Cancelled', 'Resolved', 'AwaitingResolution'];
    const acceptanceAttemptRefs = acceptanceAttemptStates.map((state, index) =>
      doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'protocolAttempts', `cleanup_${state.toLowerCase()}_${index + 1}`)
    );
    await testEnv.withSecurityRulesDisabled(async context => {
      const adminDb = context.firestore();
      const adminBatch = writeBatch(adminDb);
      acceptanceAttemptRefs.forEach((attemptRef, index) => {
        adminBatch.set(doc(adminDb, attemptRef.path), {
          attemptId: attemptRef.id,
          scope: index % 2 === 0 ? 'Block' : 'Set',
          ownerId: index % 2 === 0 ? 'block_1' : 'block_3/ex_EX0001_1/set_1',
          state: acceptanceAttemptStates[index],
        });
      });
      await adminBatch.commit();
    });
    assert((await getDocs(collection(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'protocolAttempts'))).size === acceptanceAttemptStates.length, 'All protocol-attempt runtime states are present before cleanup.');
    await assertFails(setDoc(doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'protocolAttempts', 'client_created'), {attemptId: 'client_created', state: 'Running'}), 'Marked-test cleanup permission does not allow client attempt creation');
    await assertFails(updateDoc(acceptanceAttemptRefs[0], {state: 'Resolved'}), 'Marked-test cleanup permission does not allow client attempt updates');

    const unmarkedSchema4Id = 'schema4_unmarked_client_batch';
    const unmarkedReceiptId = 'schema4_unmarked_client_receipt';
    await assertFails(queueSchema4TestBatch(unmarkedSchema4Id, unmarkedReceiptId, false, false).commit(), 'Schema-4 client batch without the loader-assigned marker is denied');
    assert(!(await getDoc(doc(db, 'users', userId, 'workouts', unmarkedSchema4Id))).exists(), 'Denied unmarked schema-4 batch leaves no workout.');

    const failedSchema4Id = 'schema4_forced_batch_failure';
    const failedSchema4ReceiptId = 'schema4_forced_batch_failure_receipt';
    await assertFails(queueSchema4TestBatch(failedSchema4Id, failedSchema4ReceiptId, true).commit(), 'One invalid schema-4 child forces full batch rejection');
    assert(!(await getDoc(doc(db, 'users', userId, 'workouts', failedSchema4Id))).exists(), 'Forced schema-4 failure leaves no workout root.');
    assert(!(await getDoc(doc(db, 'users', userId, 'workoutImports', failedSchema4ReceiptId))).exists(), 'Forced schema-4 failure leaves no import receipt.');

    const cleanupBatch = writeBatch(db);
    for (const attemptRef of acceptanceAttemptRefs) cleanupBatch.delete(attemptRef);
    for (const block of acceptancePlan.blocks) {
      const blockId = schema4BlockId(block);
      for (const exercise of block.exercises) {
        const exerciseId = schema4ExerciseId(exercise);
        for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber += 1) cleanupBatch.delete(doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'blocks', blockId, 'exercises', exerciseId, 'sets', schema4SetId(setNumber)));
        cleanupBatch.delete(doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'blocks', blockId, 'exercises', exerciseId));
      }
      cleanupBatch.delete(doc(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'blocks', blockId));
    }
    cleanupBatch.delete(acceptanceReceiptRef);
    await assertSucceeds(cleanupBatch.commit(), 'Marked schema-4 test attempts, hierarchy, and receipt can be cleaned while the parent exists');
    assert((await getDocs(collection(db, 'users', userId, 'workouts', acceptanceWorkoutId, 'protocolAttempts'))).size === 0, 'No protocol attempt remains before the marked parent is deleted.');
    await assertSucceeds(deleteDoc(acceptanceWorkoutRef), 'Marked schema-4 test parent can be deleted after verified child cleanup');

    console.log("\n=======================================================");
    console.log("ALL FIRESTORE SECURITY RULES UNIT TESTS COMPLETED SUCCESSFULLY!");
    console.log("=======================================================");

  } finally {
    await testEnv.cleanup();
  }
}

runTests().catch((err) => {
  console.error("Rules tests execution failed:", err);
  process.exit(1);
});
