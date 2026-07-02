/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  sanitizeAndSerializePayload,
  computeSha256,
  ImportWorkoutPayload
} from '../src/utils/workoutImporter';
import { WorkoutType, BlockType, CompletionStatus } from '../src/types';

// Define the exact four-exercise, eleven-set workout payload with importRequestId
const testPayload: ImportWorkoutPayload = {
  importRequestId: "manual_20260701_strength_001",
  workoutName: "Milestone 6 Advanced Peak Capacity Push",
  workoutDate: "2026-07-01",
  workoutType: WorkoutType.Strength,
  coachSummary: "Focused on progressive overload in primary compound movements with controlled accessory volume.",
  exercises: [
    {
      exerciseId: "EX0001",
      exerciseNameSnapshot: "Back Squat",
      exerciseOrder: 0,
      targetSets: 3,
      targetReps: "5",
      targetLoadValue: 225,
      targetLoadUnit: "lb",
      targetLoadType: "Barbell",
      blockLabel: "A",
      blockType: BlockType.Straight,
      blockOrder: 0,
      exerciseOrderInBlock: 0,
      sets: [
        { setNumber: 1, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 2, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 3, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null }
      ]
    },
    {
      exerciseId: "EX0002",
      exerciseNameSnapshot: "Bench Press",
      exerciseOrder: 1,
      targetSets: 3,
      targetReps: "8",
      targetLoadValue: 185,
      targetLoadUnit: "lb",
      targetLoadType: "Barbell",
      blockLabel: "B",
      blockType: BlockType.Straight,
      blockOrder: 1,
      exerciseOrderInBlock: 0,
      sets: [
        { setNumber: 1, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 2, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 3, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null }
      ]
    },
    {
      exerciseId: "EX0003",
      exerciseNameSnapshot: "Weighted Pull Up",
      exerciseOrder: 2,
      targetSets: 3,
      targetReps: "6",
      targetLoadValue: 25,
      targetLoadUnit: "lb",
      targetLoadType: "Dumbbell",
      blockLabel: "C",
      blockType: BlockType.Straight,
      blockOrder: 2,
      exerciseOrderInBlock: 0,
      sets: [
        { setNumber: 1, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 2, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 3, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null }
      ]
    },
    {
      exerciseId: "EX0004",
      exerciseNameSnapshot: "Plank",
      exerciseOrder: 3,
      targetSets: 2,
      targetReps: "1",
      targetDurationSec: 60,
      blockLabel: "D",
      blockType: BlockType.Straight,
      blockOrder: 3,
      exerciseOrderInBlock: 0,
      sets: [
        { setNumber: 1, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null },
        { setNumber: 2, completionStatus: CompletionStatus.Pending, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null }
      ]
    }
  ]
};

async function run() {
  console.log("=== STAGE A: ATOMIC WORKOUT IMPORT SERVICE TESTING ===");

  // 1. Sanitize & Serialize Payload
  console.log("\n1. Standardizing and serializing workout payload...");
  const serialized = sanitizeAndSerializePayload(testPayload);
  
  // 2. Compute SHA-256 Hash
  console.log("2. Generating deterministic SHA-256 hash...");
  const payloadHash = await computeSha256(serialized);
  const importRequestId = testPayload.importRequestId;
  console.log(`   - Hash: ${payloadHash}`);
  console.log(`   - Is length 64? ${payloadHash.length === 64}`);
  console.log(`   - Is valid hex? ${/^[0-9a-f]{64}$/.test(payloadHash)}`);
  console.log(`   - Import Receipt ID: ${importRequestId}`);

  // 3. Count Operations
  const N = testPayload.exercises.length;
  const M = testPayload.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const totalOperations = 2 + N + M;

  console.log("\n3. Calculating structural operation-count formula:");
  console.log("   totalOperations = 1 Workout + N WorkoutExercises + M SetLogs + 1 WorkoutImportReceipt");
  console.log(`   totalOperations = 2 + N + M`);
  console.log(`   Given N = ${N} exercises, M = ${M} sets:`);
  console.log(`   totalOperations = 2 + ${N} + ${M} = ${totalOperations} writes.`);

  if (totalOperations === 17) {
    console.log("   [SUCCESS] Operation count is exactly 17 as requested!");
  } else {
    console.log(`   [WARNING] Expected 17 writes, but got ${totalOperations}.`);
  }

  // 4. Simulate the Batch Operations queue
  console.log("\n4. Simulating batch operations write queue:");
  const dummyUserId = "user_njfagan_gmail";
  const dummyWorkoutId = "imported_workout_1234567890";

  console.log(`   [Op 1] CREATE  - users/${dummyUserId}/workouts/${dummyWorkoutId}`);
  let opIndex = 2;

  testPayload.exercises.forEach((ex, exIdx) => {
    const workoutExerciseId = `ex_${ex.exerciseId}_${exIdx}`;
    console.log(`   [Op ${opIndex++}] CREATE  - users/${dummyUserId}/workouts/${dummyWorkoutId}/exercises/${workoutExerciseId}`);
    
    ex.sets.forEach((set) => {
      const setId = `set_${set.setNumber}`;
      console.log(`   [Op ${opIndex++}] CREATE  - users/${dummyUserId}/workouts/${dummyWorkoutId}/exercises/${workoutExerciseId}/sets/${setId}`);
    });
  });

  console.log(`   [Op ${opIndex}] CREATE  - users/${dummyUserId}/workoutImports/${importRequestId}`);

  console.log("\n=== DESIGN EXPECTATIONS: FIREBASE RULES SECURITY CRITERIA ===");
  console.log("- Document existence checks before/after the batch are modeled as rules assertions.");
  console.log("- A newly created parent Workout must evaluate to status 'Planned' post-batch.");
  console.log("- Child items (exercises, sets) may be written only if the parent is Planned post-batch (for new parents) or not Completed pre-batch (for existing parents).");
  console.log("- The WorkoutImportReceipt requires that the parent Workout was created in the SAME batch transaction.");
  console.log("- Access-call statement correction: Batched writes do NOT guarantee exactly 1 document-access call.");
  console.log("  Firebase guarantees a maximum of 20 document-access calls per batch, and 10 per individual operation. Caching may apply for duplicate lookups.");
  console.log("  Therefore, a real emulator deployment and unit test run is required before deployment to production.");
}

run().catch((err) => {
  console.error("Test failed to execute:", err);
});
