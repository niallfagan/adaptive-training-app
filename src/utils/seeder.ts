/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  WorkoutRecord,
  WorkoutType,
  WorkoutStatus,
  WorkoutExercise,
  BlockType,
  SetLog,
  CompletionStatus
} from '../types';

export interface SeederStats {
  created: number;
  updated: number;
  unchanged: number;
  failed: number;
  detailedErrors: string[];
}

/**
 * Deep equality checker for comparing Firestore snapshot objects with our fixture
 */
function isEquivalent(existing: any, fixture: any): boolean {
  if (!existing) return false;
  for (const key of Object.keys(fixture)) {
    // Skip timestamp comparing as they are server dynamic
    if (key === 'createdAt' || key === 'updatedAt' || key === 'startedAt' || key === 'completedAt') {
      continue;
    }
    const valEx = existing[key];
    const valFix = fixture[key];
    if (JSON.stringify(valEx) !== JSON.stringify(valFix)) {
      return false;
    }
  }
  return true;
}

export async function runWorkoutSeeder(
  userId: string,
  targetDateStr?: string,
  simulateFixtureChange?: boolean
): Promise<SeederStats> {
  const stats: SeederStats = {
    created: 0,
    updated: 0,
    unchanged: 0,
    failed: 0,
    detailedErrors: [],
  };

  // Get date in YYYY-MM-DD
  const today = targetDateStr || (() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })();

  const workoutId = `seeded_workout_${today}`;

  try {
    // 1. Check if readiness document exists for today's date
    const readinessDocRef = doc(db, 'users', userId, 'readiness', today);
    const readinessSnap = await getDoc(readinessDocRef);
    const readinessId = readinessSnap.exists() ? today : null;

    // 2. Define the WorkoutRecord Fixture
    const workoutFixture: Omit<WorkoutRecord, 'createdAt' | 'updatedAt'> = {
      workoutId,
      workoutName: simulateFixtureChange 
        ? 'Milestone 6 Peak Capacity Push - MODIFIED FIXTURE FIELD' 
        : 'Milestone 6 Peak Capacity Push',
      workoutDate: today,
      workoutType: WorkoutType.Strength,
      workoutStatus: WorkoutStatus.Planned,
      startedAt: null,
      completedAt: null,
      readinessId,
      sessionRPE: null,
      howFeltPainIssues: '',
      workoutNotes: '',
      coachSummary: "Today's strength block focuses on mechanical tension in the Back Squat paired with controlled accessory volume. Move with intent.",
      source: 'Manual',
      schemaVersion: '3.0',
    };

    // 3. Write WorkoutRecord (Idempotently)
    const workoutDocRef = doc(db, 'users', userId, 'workouts', workoutId);
    const workoutSnap = await getDoc(workoutDocRef);

    if (!workoutSnap.exists()) {
      await setDoc(workoutDocRef, {
        ...workoutFixture,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      stats.created++;
    } else {
      const existingData = workoutSnap.data();
      if (isEquivalent(existingData, workoutFixture)) {
        stats.unchanged++;
      } else {
        await setDoc(workoutDocRef, {
          ...workoutFixture,
          createdAt: existingData.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stats.updated++;
      }
    }

    // 4. Define WorkoutExercise Fixtures
    /**
     * FIXTURE PROVENANCE DOCUMENTATION:
     * The canonical exercise IDs, names, and library metadata MUST come from Firestore.
     * The following are INTENTIONALLY AUTHORED development-fixture values and are documented
     * as development-only authored/prescribed values and NOT canonical V7 library data:
     * - workout name;
     * - sets and reps (targetSets, targetReps);
     * - loads (targetLoadValue, targetLoadUnit, targetLoadType);
     * - RPE (targetRPE);
     * - rest (recommendedRestSec);
     * - displayedTechniqueCue;
     * - sessionCoaching;
     * - block structure (blockLabel, blockType, blockOrder, exerciseOrderInBlock).
     */
    const exercisesFixtures: Omit<WorkoutExercise, 'substitutedFromExerciseId' | 'substitutionReason'>[] = [
      {
        workoutExerciseId: 'ex_1_squat',
        exerciseId: 'EX0001',
        exerciseNameSnapshot: 'Back Squat',
        exerciseOrder: 1,
        targetSets: 3,
        targetReps: simulateFixtureChange ? '6' : '5',
        targetDurationSec: null,
        recommendedRestSec: 180,
        restAfterExerciseSec: 120,
        targetLoadValue: 225,
        targetLoadUnit: 'lb',
        targetLoadType: 'Total Load',
        targetRPE: 8,
        displayedTechniqueCue: 'Drive knees out, keep torso upright.',
        sessionCoaching: 'Focus on a controlled descent (3 seconds down), explode up. Do not lose brace at the bottom.',
        blockLabel: 'A',
        blockType: BlockType.Straight,
        blockOrder: 1,
        exerciseOrderInBlock: 1,
        nextSessionAdjustment: '',
      },
      {
        workoutExerciseId: 'ex_2_lateral',
        exerciseId: 'EX0048',
        exerciseNameSnapshot: 'Cable Lateral Raise',
        exerciseOrder: 2,
        targetSets: 3,
        targetReps: '12',
        targetDurationSec: null,
        recommendedRestSec: 60,
        restBetweenExercisesSec: 0,
        restBetweenRoundsSec: 60,
        restAfterExerciseSec: null,
        targetLoadValue: 15,
        targetLoadUnit: 'lb',
        targetLoadType: 'Total Load',
        targetRPE: 9,
        displayedTechniqueCue: 'Lead with elbows, keep chest proud.',
        sessionCoaching: 'Keep the tension constant at the bottom. Do not swing the weight.',
        blockLabel: 'B',
        blockType: BlockType.Superset,
        blockOrder: 2,
        exerciseOrderInBlock: 1,
        nextSessionAdjustment: '',
      },
      {
        workoutExerciseId: 'ex_3_facepull',
        exerciseId: 'EX0046',
        exerciseNameSnapshot: 'Face Pull',
        exerciseOrder: 3,
        targetSets: 3,
        targetReps: '15',
        targetDurationSec: null,
        recommendedRestSec: 60,
        restBetweenExercisesSec: 0,
        restBetweenRoundsSec: 60,
        restAfterExerciseSec: 120,
        targetLoadValue: 30,
        targetLoadUnit: 'lb',
        targetLoadType: 'Total Load',
        targetRPE: 8,
        displayedTechniqueCue: 'Pull to nose, squeeze shoulder blades.',
        sessionCoaching: 'Hold the peak squeeze for 1 second on each rep to maximize scapular activation.',
        blockLabel: 'B',
        blockType: BlockType.Superset,
        blockOrder: 2,
        exerciseOrderInBlock: 2,
        nextSessionAdjustment: '',
      },
      {
        workoutExerciseId: 'ex_4_plank',
        exerciseId: 'EX0087',
        exerciseNameSnapshot: 'Plank',
        exerciseOrder: 4,
        targetSets: 2,
        targetReps: '60 sec',
        targetDurationSec: 60,
        recommendedRestSec: 45,
        restAfterExerciseSec: null,
        targetLoadValue: 0,
        targetLoadUnit: 'sec',
        targetLoadType: 'Time',
        targetRPE: 7,
        displayedTechniqueCue: 'Maintain hollow body, pull elbows to toes.',
        sessionCoaching: 'Squeeze glutes and quads continuously. Focus on active tension rather than passive hanging.',
        blockLabel: 'C',
        blockType: BlockType.Straight,
        blockOrder: 3,
        exerciseOrderInBlock: 1,
        nextSessionAdjustment: '',
      }
    ];

    // Query live Firestore user exercise library for canonical exercise IDs and names
    for (let i = 0; i < exercisesFixtures.length; i++) {
      const ex = exercisesFixtures[i];
      try {
        const libRef = doc(db, 'users', userId, 'exercises', ex.exerciseId);
        const libSnap = await getDoc(libRef);
        if (libSnap.exists()) {
          const libData = libSnap.data();
          if (libData && libData.exerciseName) {
            ex.exerciseNameSnapshot = libData.exerciseName;
          }
        }
      } catch (err) {
        console.warn(`Could not resolve canonical name for ${ex.exerciseId} from live Firestore:`, err);
      }
    }

    // 5. Define Set Log Fixtures (initialized as PENDING, meaning no performed-work values)
    const setLogFixtures: Record<string, Omit<SetLog, 'updatedAt'>[]> = {
      ex_1_squat: [
        { setId: 'set_1', setNumber: 1, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_2', setNumber: 2, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_3', setNumber: 3, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
      ],
      ex_2_lateral: [
        { setId: 'set_1', setNumber: 1, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_2', setNumber: 2, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_3', setNumber: 3, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
      ],
      ex_3_facepull: [
        { setId: 'set_1', setNumber: 1, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_2', setNumber: 2, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_3', setNumber: 3, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
      ],
      ex_4_plank: [
        { setId: 'set_1', setNumber: 1, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
        { setId: 'set_2', setNumber: 2, actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, completionStatus: CompletionStatus.Pending, substitutionNotes: '', notes: '', completedAt: null },
      ]
    };

    // 6. Process Workout Exercises
    for (const exFix of exercisesFixtures) {
      try {
        const exDocRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exFix.workoutExerciseId);
        const exSnap = await getDoc(exDocRef);

        const fullExFixture = {
          ...exFix,
          substitutedFromExerciseId: null,
          substitutionReason: null,
        };

        if (!exSnap.exists()) {
          await setDoc(exDocRef, fullExFixture);
          stats.created++;
        } else {
          const existingEx = exSnap.data();
          if (isEquivalent(existingEx, fullExFixture)) {
            stats.unchanged++;
          } else {
            await setDoc(exDocRef, fullExFixture);
            stats.updated++;
          }
        }

        // 7. Process Set Logs for this Exercise
        const sets = setLogFixtures[exFix.workoutExerciseId];
        for (const setFix of sets) {
          try {
            const setDocRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exFix.workoutExerciseId, 'sets', setFix.setId);
            const setSnap = await getDoc(setDocRef);

            if (!setSnap.exists()) {
              await setDoc(setDocRef, {
                ...setFix,
                updatedAt: serverTimestamp(),
              });
              stats.created++;
            } else {
              const existingSet = setSnap.data();
              if (isEquivalent(existingSet, setFix)) {
                stats.unchanged++;
              } else {
                await setDoc(setDocRef, {
                  ...setFix,
                  updatedAt: serverTimestamp(),
                });
                stats.updated++;
              }
            }
          } catch (setErr: any) {
            stats.failed++;
            stats.detailedErrors.push(`Failed on Set ${setFix.setId} for exercise ${exFix.workoutExerciseId}: ${setErr.message || setErr}`);
          }
        }

      } catch (exErr: any) {
        stats.failed++;
        stats.detailedErrors.push(`Failed on Exercise ${exFix.workoutExerciseId}: ${exErr.message || exErr}`);
      }
    }

  } catch (err: any) {
    stats.failed++;
    stats.detailedErrors.push(`Workout document seeding failure: ${err.message || err}`);
  }

  return stats;
}
