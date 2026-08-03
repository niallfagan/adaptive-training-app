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
const JUMPING_JACK_IDENTITY = resolveCatalogExerciseIdentity('EX0323');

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
  batch.set(db.doc(`users/${USER_ID}/exercises/${SQUAT_IDENTITY.exerciseId}`), {
    exerciseId: SQUAT_IDENTITY.exerciseId,
    exerciseName: SQUAT_IDENTITY.exerciseNameSnapshot,
    active: true,
  });
  batch.set(db.doc(`users/${USER_ID}/exercises/${JUMPING_JACK_IDENTITY.exerciseId}`), {
    exerciseId: JUMPING_JACK_IDENTITY.exerciseId,
    exerciseName: JUMPING_JACK_IDENTITY.exerciseNameSnapshot,
    active: true,
  });
  batch.set(db.doc(`users/${USER_ID}/trainingLocations/local_test_location`), {
    locationId: 'local_test_location',
    name: 'Local Test Location',
    normalizedName: 'local test location',
    isActive: true,
    equipmentIds: [],
    loadCapabilities: {
      dumbbells: {minLb: null, maxLb: null, incrementLb: null},
      kettlebells: {weightsKg: []},
      weightPlates: {maxTotalLoadLb: null},
    },
    notes: 'Synthetic emulator-only default used by the owner test-workout loader.',
    schemaVersion: '1.0',
    createdAt: now,
    updatedAt: now,
  });
  batch.set(db.doc(`users/${USER_ID}/settings/training`), {
    defaultTrainingLocationId: 'local_test_location',
    schemaVersion: '1.0',
    updatedAt: now,
  });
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

  const seedStructuredBlock = (blockId: string, blockOrder: number, blockTitle: string, blockType: 'Straight' | 'Superset' | 'Circuit' | 'Complex', protocol: Record<string, unknown> | null, identities: Array<{exerciseId: string; exerciseNameSnapshot: string}>, recommendedRestSec: number | null = null, setProtocol: Record<string, unknown> | null = null) => {
    batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/${blockId}`), {blockId, blockOrder, blockLabel: String.fromCharCode(64 + blockOrder), blockTitle, blockDescription: null, blockType, restBetweenExercisesSec: null, restBetweenRoundsSec: null, protocol, lifecycleState: protocol ? 'NotStarted' : 'Resolved', currentAttemptId: null, result: null, createdAt: now, updatedAt: now});
    identities.forEach((identity, index) => {
      const workoutExerciseId = `${blockId}_exercise_${index + 1}`;
      batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/${blockId}/exercises/${workoutExerciseId}`), {workoutExerciseId, ...identity, exerciseOrderInBlock: index + 1, targetSets: 1, targetReps: String(index === 0 ? 10 : 8), targetDurationSec: null, targetLoadValue: null, targetLoadUnit: null, targetLoadType: null, targetRPE: 7, recommendedRestSec, restAfterExerciseSec: null, coachingCues: `Synthetic cue ${index + 1} for ${blockTitle}.`, exerciseNotes: '', createdAt: now, updatedAt: now});
      batch.set(db.doc(`users/${USER_ID}/workouts/${protocolWorkoutId}/blocks/${blockId}/exercises/${workoutExerciseId}/sets/set_1`), {setId: 'set_1', setNumber: 1, protocol: index === 0 ? setProtocol : null, ...(index === 0 && setProtocol ? {lifecycleState: 'NotStarted', currentAttemptId: null, result: null} : {}), unitStatus: 'Unrecorded', actualLoadValue: null, actualLoadUnit: null, actualReps: null, actualDurationSec: null, actualRPE: null, completedAt: null, updatedAt: now});
    });
  };

  seedStructuredBlock('block_4', 4, 'Static Strength Rest', 'Straight', null, [INCLINE_PRESS_IDENTITY], 90);
  seedStructuredBlock('block_5', 5, 'AMRAP Aggregate', 'Superset', {kind: 'AMRAP', durationSec: 2}, [KETTLEBELL_SWING_IDENTITY, PUSH_UP_IDENTITY]);
  seedStructuredBlock('block_6', 6, 'For Time Rounds', 'Superset', {kind: 'ForTime', targetRounds: 2, timeCapSec: null}, [KETTLEBELL_SWING_IDENTITY, PUSH_UP_IDENTITY]);
  seedStructuredBlock('block_7', 7, 'Fixed Rounds Manual', 'Superset', {kind: 'FixedRounds', rounds: 2, timeCapSec: null}, [KETTLEBELL_SWING_IDENTITY, PUSH_UP_IDENTITY]);
  seedStructuredBlock('block_8', 8, 'Ladder Pyramid', 'Superset', {kind: 'Ladder', timeCapSec: null, steps: [{targets: [{exerciseOrderInBlock: 1, targetReps: 2}, {exerciseOrderInBlock: 2, targetReps: 2}]}, {targets: [{exerciseOrderInBlock: 1, targetReps: 4}, {exerciseOrderInBlock: 2, targetReps: 4}]}]}, [KETTLEBELL_SWING_IDENTITY, PUSH_UP_IDENTITY]);
  seedStructuredBlock('block_9', 9, 'Chipper Items', 'Superset', {kind: 'Chipper', timeCapSec: null}, [KETTLEBELL_SWING_IDENTITY, PUSH_UP_IDENTITY]);
  seedStructuredBlock('block_10', 10, 'Complex HIIT Flow', 'Complex', {kind: 'WorkRecovery', workSec: 2, recoverySec: 1, rounds: 2, includeFinalRecovery: false, sequenceMode: 'FullBlock'}, [KETTLEBELL_SWING_IDENTITY, SQUAT_IDENTITY]);
  seedStructuredBlock('block_11', 11, 'Single E2MOM', 'Straight', {kind: 'RepeatingInterval', preset: 'E2MOM', intervalSec: 120, intervalCount: 2, sequenceMode: 'FullBlock'}, [SUPPORTED_ROW_IDENTITY]);
  seedStructuredBlock('block_12', 12, 'Rest-Pause Strength', 'Straight', null, [SQUAT_IDENTITY], null, {kind: 'RestPause', initialReps: 8, miniSetReps: [3, 3], recoverySec: 1});
  await batch.commit();
  await deleteApp(app);
  console.log(`Reset complete; seeded synthetic user ${USER_ID} and workout ${workoutId}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
