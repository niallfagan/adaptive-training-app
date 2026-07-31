import {deleteApp, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp} from 'firebase-admin/firestore';
import {assertSafeAdminEmulatorEnvironment} from './assert-emulator-environment';
import {resolveCatalogExerciseIdentity} from './catalog-exercise-identity';
import {LOCAL_FIREBASE_PROJECT_ID, ValidatedLocalFirebaseEnvironment} from '../../src/localFirebaseSafety';

const USER_ID = 'local-strength-ai-user';
const EMAIL = 'njfagan@gmail.com';
const SQUAT_IDENTITY = resolveCatalogExerciseIdentity('EX0001');
const INCLINE_PRESS_IDENTITY = resolveCatalogExerciseIdentity('EX0014');
const SUPPORTED_ROW_IDENTITY = resolveCatalogExerciseIdentity('EX0017');
const KETTLEBELL_SWING_IDENTITY = resolveCatalogExerciseIdentity('EX0022');
const PUSH_UP_IDENTITY = resolveCatalogExerciseIdentity('EX0068');

function localDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function resetEmulators(routing: ValidatedLocalFirebaseEnvironment): Promise<void> {
  const firestoreResponse = await fetch(`${routing.firestore.origin}/emulator/v1/projects/${LOCAL_FIREBASE_PROJECT_ID}/databases/(default)/documents`, {method: 'DELETE'});
  if (!firestoreResponse.ok) throw new Error(`Firestore reset failed: ${firestoreResponse.status}`);
  const authResponse = await fetch(`${routing.auth.origin}/emulator/v1/projects/${LOCAL_FIREBASE_PROJECT_ID}/accounts`, {method: 'DELETE'});
  if (!authResponse.ok) throw new Error(`Auth reset failed: ${authResponse.status}`);
}

async function main(): Promise<void> {
  const routing = assertSafeAdminEmulatorEnvironment();
  process.env.FIREBASE_AUTH_EMULATOR_HOST = routing.auth.authority;
  process.env.FIRESTORE_EMULATOR_HOST = routing.firestore.authority;
  process.env.FIREBASE_FUNCTIONS_EMULATOR_HOST = routing.functions.authority;
  await resetEmulators(routing);

  const app = initializeApp({projectId: LOCAL_FIREBASE_PROJECT_ID}, 'local-fixture');
  const auth = getAuth(app);
  const db = getFirestore(app);
  await auth.createUser({uid: USER_ID, email: EMAIL, emailVerified: true, password: 'local-emulator-only', displayName: 'Synthetic Local Athlete'});

  const now = Timestamp.now();
  const date = localDate();
  const workoutId = `local_workout_${date}`;
  const protocolDateValue = new Date(`${date}T12:00:00`);
  protocolDateValue.setDate(protocolDateValue.getDate() + 1);
  const protocolDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(protocolDateValue);
  const protocolWorkoutId = `local_protocol_workout_${date}`;
  const user = db.doc(`users/${USER_ID}`);
  const batch = db.batch();
  batch.set(user, {userId: USER_ID, email: EMAIL, displayName: 'Synthetic Local Athlete', schemaVersion: '3.0', createdAt: now, updatedAt: now});
  batch.set(db.doc(`users/${USER_ID}/workouts/${workoutId}`), {
    workoutId,
    workoutName: 'Local Foundation Strength Session',
    workoutDate: date,
    workoutType: 'Strength',
    workoutStatus: 'Planned',
    source: 'Manual',
    schemaVersion: '3.0',
    planVersion: 1,
    isTestWorkout: true,
    coachSummary: 'Synthetic emulator-only session for browser inspection.',
    warmupPlan: 'Band Pull-Aparts, Band External Rotations, Scapular Push-Ups, thoracic rotations, Dumbbell Incline Bench Press, and Chest-Supported Dumbbell Row. Keep the setup controlled.',
    cooldownPlan: 'Walk until breathing settles, then finish with thoracic rotation, child’s pose, and couch stretch.',
    createdAt: now,
    updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${workoutId}/exercises/local_squat`), {
    workoutExerciseId: 'local_squat',
    ...SQUAT_IDENTITY,
    exerciseOrder: 0,
    targetSets: 2,
    targetReps: '5',
    targetLoadValue: 40,
    targetLoadUnit: 'kg',
    targetLoadType: 'Total',
    recommendedRestSec: 120,
    targetRPE: 7,
    blockLabel: 'A',
    blockType: 'Straight Sets',
    blockOrder: 0,
    exerciseOrderInBlock: 0,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${workoutId}/exercises/local_incline_press`), {
    workoutExerciseId: 'local_incline_press',
    ...INCLINE_PRESS_IDENTITY,
    exerciseOrder: 1,
    targetSets: 2,
    targetReps: '10',
    targetLoadValue: 10,
    targetLoadUnit: 'kg',
    targetLoadType: 'Per Hand',
    recommendedRestSec: 90,
    targetRPE: 7,
    blockLabel: 'B',
    blockType: 'Straight Sets',
    blockOrder: 1,
    exerciseOrderInBlock: 0,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${workoutId}/exercises/local_supported_row`), {
    workoutExerciseId: 'local_supported_row',
    ...SUPPORTED_ROW_IDENTITY,
    exerciseOrder: 2,
    targetSets: 2,
    targetReps: '10',
    targetLoadValue: 10,
    targetLoadUnit: 'kg',
    targetLoadType: 'Per Hand',
    recommendedRestSec: 90,
    targetRPE: 7,
    blockLabel: 'C',
    blockType: 'Straight Sets',
    blockOrder: 2,
    exerciseOrderInBlock: 0,
  });
  for (const setNumber of [1, 2]) {
    batch.set(db.doc(`users/${USER_ID}/workouts/${workoutId}/exercises/local_squat/sets/set_${setNumber}`), {
      setId: `set_${setNumber}`,
      setNumber,
      completionStatus: 'Planned',
      actualReps: null,
      actualLoadValue: null,
      actualLoadUnit: 'kg',
      actualRPE: null,
      notes: '',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}`), {
    workoutId: protocolWorkoutId,
    workoutName: 'Kettlebell / Push-Up Protocol Session',
    workoutDate: protocolDate,
    workoutType: 'Strength',
    workoutStatus: 'Planned',
    source: 'Manual',
    schemaVersion: '4.0',
    planVersion: 1,
    isTestWorkout: true,
    coachSummary: 'Use crisp transitions and preserve repeatable movement quality.',
    warmupPlan: 'Prepare shoulders, hips, and trunk.',
    cooldownPlan: 'Walk and breathe until settled.',
    startedAt: null,
    completedAt: null,
    activeProtocolClaim: null,
    protocolClaimGeneration: 0,
    sessionRPE: null,
    howFeltPainIssues: '',
    workoutNotes: '',
    createdAt: now,
    updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_1`), {
    blockId: 'block_1', blockOrder: 1, blockLabel: 'A', blockTitle: 'Kettlebell / Push-Up Intervals',
    blockDescription: 'Alternate 10 Kettlebell Swings, then 8 Push-Ups.', blockType: 'Superset',
    restBetweenExercisesSec: null, restBetweenRoundsSec: null,
    protocol: {kind: 'RepeatingInterval', intervalSec: 2, intervalCount: 3, sequenceMode: 'RotateExercises'},
    lifecycleState: 'NotStarted', currentAttemptId: null, result: null, createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_1/exercises/protocol_swing`), {
    workoutExerciseId: 'protocol_swing', ...KETTLEBELL_SWING_IDENTITY, exerciseOrderInBlock: 1,
    targetSets: 1, targetReps: '10', targetDurationSec: null, targetLoadValue: 16, targetLoadUnit: 'kg', targetLoadType: 'Total', targetRPE: 7,
    recommendedRestSec: null, restAfterExerciseSec: null, coachingCues: 'Snap the hips and finish tall.', exerciseNotes: '', createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_1/exercises/protocol_pushup`), {
    workoutExerciseId: 'protocol_pushup', ...PUSH_UP_IDENTITY, exerciseOrderInBlock: 2,
    targetSets: 1, targetReps: '8', targetDurationSec: null, targetLoadValue: null, targetLoadUnit: null, targetLoadType: null, targetRPE: 7,
    recommendedRestSec: null, restAfterExerciseSec: null, coachingCues: 'Keep ribs and hips moving together.', exerciseNotes: '', createdAt: now, updatedAt: now,
  });
  for (const exerciseId of ['protocol_swing', 'protocol_pushup']) {
    batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_1/exercises/${exerciseId}/sets/set_1`), {setId: 'set_1', setNumber: 1, protocol: null, unitStatus: 'Unrecorded', actualLoadValue: null, actualLoadUnit: null, actualReps: null, actualDurationSec: null, actualRPE: null, completedAt: null, updatedAt: now});
  }
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_2`), {
    blockId: 'block_2', blockOrder: 2, blockLabel: 'B', blockTitle: 'Tabata Finisher', blockDescription: null, blockType: 'Straight',
    restBetweenExercisesSec: null, restBetweenRoundsSec: null,
    protocol: {kind: 'WorkRecovery', preset: 'Tabata', workSec: 20, recoverySec: 10, rounds: 8, includeFinalRecovery: true, sequenceMode: 'FullBlock'},
    lifecycleState: 'NotStarted', currentAttemptId: null, result: null, createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_2/exercises/protocol_tabata`), {
    workoutExerciseId: 'protocol_tabata', ...SUPPORTED_ROW_IDENTITY, exerciseOrderInBlock: 1, targetSets: 1, targetReps: 'Work continuously', targetDurationSec: 20,
    targetLoadValue: null, targetLoadUnit: null, targetLoadType: null, targetRPE: 8, recommendedRestSec: null, restAfterExerciseSec: null,
    coachingCues: 'Keep cadence smooth through every work phase.', exerciseNotes: '', createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_2/exercises/protocol_tabata/sets/set_1`), {setId: 'set_1', setNumber: 1, protocol: null, unitStatus: 'Unrecorded', actualLoadValue: null, actualLoadUnit: null, actualReps: null, actualDurationSec: null, actualRPE: null, completedAt: null, updatedAt: now});
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_3`), {
    blockId: 'block_3', blockOrder: 3, blockLabel: 'C', blockTitle: 'Cluster Strength', blockDescription: null, blockType: 'Straight',
    restBetweenExercisesSec: null, restBetweenRoundsSec: null, protocol: null, lifecycleState: 'NotStarted', currentAttemptId: null, result: null, createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_3/exercises/protocol_cluster`), {
    workoutExerciseId: 'protocol_cluster', ...SQUAT_IDENTITY, exerciseOrderInBlock: 1, targetSets: 1, targetReps: '2 + 2 + 2', targetDurationSec: null,
    targetLoadValue: 40, targetLoadUnit: 'kg', targetLoadType: 'Total', targetRPE: 8, recommendedRestSec: null, restAfterExerciseSec: null,
    coachingCues: 'Reset the brace before each cluster segment.', exerciseNotes: '', createdAt: now, updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/block_3/exercises/protocol_cluster/sets/set_1`), {
    setId: 'set_1', setNumber: 1, protocol: {kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 20}, lifecycleState: 'NotStarted', currentAttemptId: null, result: null,
    unitStatus: 'Unrecorded', actualLoadValue: null, actualLoadUnit: null, actualReps: null, actualDurationSec: null, actualRPE: null, completedAt: null, updatedAt: now,
  });
  await batch.commit();
  await deleteApp(app);
  console.log(`Reset complete; seeded synthetic user ${USER_ID} and workout ${workoutId}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
