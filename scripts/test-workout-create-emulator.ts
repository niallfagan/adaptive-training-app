import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const requireFromFunctions = createRequire(
  new URL('../functions/package.json', import.meta.url)
);

const {
  deleteApp,
  getApps,
  initializeApp
} = requireFromFunctions('firebase-admin/app') as typeof import('firebase-admin/app');

const {
  getFirestore
} = requireFromFunctions('firebase-admin/firestore') as typeof import('firebase-admin/firestore');

import {
  WorkoutCreateService
} from '../functions/src/workoutCreateService';

import {
  ApiError
} from '../functions/src/apiErrors';

import type {
  ImportWorkoutPayload
} from '../shared/workoutImportCore';
import {LOCAL_FIRESTORE_PORT, parseLocalEmulatorAuthority} from '../src/localFirebaseSafety';

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError || (
    error instanceof Error &&
    typeof (error as Partial<ApiError>).code === 'string' &&
    typeof (error as Partial<ApiError>).statusCode === 'number'
  );
}

function makePayload(
  importRequestId: string,
  workoutDate: string,
  workoutName = 'Emulator Transaction Test'
): ImportWorkoutPayload {
  return {
    importRequestId,
    workoutName,
    workoutDate,
    workoutType: 'Strength',
    coachSummary: 'Firestore emulator transaction test.',
    warmupPlan: 'Warm up.',
    cooldownPlan: 'Cool down.',
    readinessId: 'readiness-001',
    source: 'Custom GPT',
    exercises: [
      {
        exerciseId: 'EX0001',
        exerciseNameSnapshot: 'Barbell Bench Press',
        exerciseOrder: 1,
        targetSets: 2,
        targetReps: '5',
        targetLoadValue: 135,
        targetLoadUnit: 'lb',
        targetLoadType: 'Total Load',
        targetRPE: 7,
        blockLabel: 'A',
        blockType: 'Straight',
        blockOrder: 1,
        exerciseOrderInBlock: 1,
        sets: [
          {
            setNumber: 1,
            completionStatus: 'Pending',
            actualLoadValue: null,
            actualLoadUnit: null,
            actualLoadType: null,
            actualReps: null,
            actualDurationSec: null,
            actualRPE: null
          },
          {
            setNumber: 2,
            completionStatus: 'Pending',
            actualLoadValue: null,
            actualLoadUnit: null,
            actualLoadType: null,
            actualReps: null,
            actualDurationSec: null,
            actualRPE: null
          }
        ]
      }
    ]
  };
}

async function countDirectDocuments(
  db: ReturnType<typeof getFirestore>,
  path: string
) {
  const snapshot = await db.collection(path).get();
  return snapshot.size;
}

async function run() {
  console.log(
    '=== FIRESTORE EMULATOR WORKOUT CREATE TRANSACTION TESTS ==='
  );

  const firestoreRouting = parseLocalEmulatorAuthority(
    process.env.FIRESTORE_EMULATOR_HOST || '',
    'Firestore emulator',
    LOCAL_FIRESTORE_PORT
  );
  process.env.FIRESTORE_EMULATOR_HOST = firestoreRouting.authority;

  const projectId =
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    'demo-strength-ai-local';

  const appName = `workout-create-emulator-${randomUUID()}`;
  const app = initializeApp({ projectId }, appName);
  const db = getFirestore(app);

  const userId = `emulator-user-${randomUUID()}`;
  const userRef = db.collection('users').doc(userId);

  await Promise.all([
    userRef
      .collection('readiness')
      .doc('readiness-001')
      .set({
        readinessId: 'readiness-001',
        trainingLocationId: 'location-shellbourne'
      }),
    userRef
      .collection('settings')
      .doc('training')
      .set({
        defaultTrainingLocationId: 'location-default'
      }),
    userRef
      .collection('trainingLocations')
      .doc('location-shellbourne')
      .set({
        locationId: 'location-shellbourne',
        name: 'Shellbourne',
        isActive: true,
        equipmentIds: ['barbell', 'bench'],
        loadCapabilities: {
          dumbbells: {
            minLb: 5,
            maxLb: 75,
            incrementLb: 5
          },
          kettlebells: {
            weightsKg: [8, 12, 16, 20, 24]
          },
          weightPlates: {
            maxTotalLoadLb: 405
          }
        }
      }),
    userRef
      .collection('trainingLocations')
      .doc('location-default')
      .set({
        locationId: 'location-default',
        name: 'Default Gym',
        isActive: true,
        equipmentIds: ['cable'],
        loadCapabilities: {
          dumbbells: {
            minLb: null,
            maxLb: null,
            incrementLb: null
          },
          kettlebells: {
            weightsKg: []
          },
          weightPlates: {
            maxTotalLoadLb: null
          }
        }
      })
  ]);

  const service = new WorkoutCreateService(db);

  const firstPayload = makePayload(
    'emulator_create_001',
    '2026-07-10'
  );

  const first = await service.create(
    userId,
    firstPayload
  );

  assert(
    first.status === 'created',
    'First emulator request should create.'
  );

  const workoutSnapshot = await userRef
    .collection('workouts')
    .doc(first.workoutId)
    .get();

  assert(
    workoutSnapshot.exists,
    'Workout document should exist.'
  );
  assert(
    workoutSnapshot.data()?.workoutStatus === 'Planned',
    'Workout should be Planned.'
  );
  assert(
    workoutSnapshot.data()?.planVersion === 1,
    'Workout should begin at planVersion 1.'
  );
  assert(
    workoutSnapshot.data()?.trainingLocationId ===
      'location-shellbourne',
    'Readiness location should be snapshotted.'
  );

  const exerciseCount = await countDirectDocuments(
    db,
    `users/${userId}/workouts/${first.workoutId}/exercises`
  );

  const setCount = await countDirectDocuments(
    db,
    `users/${userId}/workouts/${first.workoutId}/exercises/ex_EX0001_0/sets`
  );

  assert(
    exerciseCount === 1,
    'Exactly one exercise should be created.'
  );
  assert(
    setCount === 2,
    'Exactly two sets should be created.'
  );

  console.log(
    '[PASS] Real emulator transaction writes the complete workout tree.'
  );

  const retry = await service.create(
    userId,
    firstPayload
  );

  assert(
    retry.status === 'already_created',
    'Identical retry should return already_created.'
  );
  assert(
    retry.workoutId === first.workoutId,
    'Identical retry should return the same workout ID.'
  );

  console.log(
    '[PASS] Real emulator transaction preserves idempotency.'
  );

  let conflict: unknown;

  try {
    await service.create(userId, {
      ...firstPayload,
      workoutName: 'Different Emulator Workout'
    });
  } catch (error) {
    conflict = error;
  }

  assert(
    isApiError(conflict),
    'Changed payload should throw ApiError.'
  );
  assert(
    conflict.code === 'IDEMPOTENCY_CONFLICT',
    'Changed payload should produce IDEMPOTENCY_CONFLICT.'
  );

  console.log(
    '[PASS] Real emulator transaction rejects changed payload reuse.'
  );

  const sameRequestPayload = makePayload(
    'emulator_race_same_request',
    '2026-07-11'
  );

  const sameRequestResults = await Promise.all([
    service.create(userId, sameRequestPayload),
    service.create(userId, sameRequestPayload)
  ]);

  const statuses = sameRequestResults
    .map(result => result.status)
    .sort();

  assert(
    statuses[0] === 'already_created' &&
      statuses[1] === 'created',
    'Concurrent identical requests should yield one create and one idempotent result.'
  );
  assert(
    sameRequestResults[0].workoutId ===
      sameRequestResults[1].workoutId,
    'Concurrent identical requests should converge on one workout.'
  );

  console.log(
    '[PASS] Concurrent identical requests converge on one workout.'
  );

  const raceDate = '2026-07-12';
  const raceResults = await Promise.allSettled([
    service.create(
      userId,
      makePayload('emulator_race_a', raceDate, 'Race A')
    ),
    service.create(
      userId,
      makePayload('emulator_race_b', raceDate, 'Race B')
    )
  ]);

  const fulfilled = raceResults.filter(
    result => result.status === 'fulfilled'
  );

  const rejected = raceResults.filter(
    result => result.status === 'rejected'
  ) as PromiseRejectedResult[];

  assert(
    fulfilled.length === 1,
    'Concurrent different requests for one date should create exactly one workout.'
  );
  assert(
    rejected.length === 1,
    'Concurrent different requests for one date should reject exactly one request.'
  );
  assert(
    isApiError(rejected[0].reason) &&
      rejected[0].reason.code === 'DUPLICATE_RISK',
    'The losing concurrent request should receive DUPLICATE_RISK.'
  );

  const sameDaySnapshot = await userRef
    .collection('workouts')
    .where('workoutStatus', '==', 'Planned')
    .where('workoutDate', '==', raceDate)
    .get();

  assert(
    sameDaySnapshot.size === 1,
    'Only one same-day Planned workout should exist after the race.'
  );

  console.log(
    '[PASS] Concurrent different requests cannot create duplicate same-day Planned workouts.'
  );

  console.log(
    'ALL FIRESTORE EMULATOR WORKOUT CREATE TRANSACTION TESTS PASSED.'
  );

  await deleteApp(app);
}

run().catch(async error => {
  console.error(error);

  for (const app of getApps()) {
    if (app.name.startsWith('workout-create-emulator-')) {
      await deleteApp(app);
    }
  }

  process.exit(1);
});
