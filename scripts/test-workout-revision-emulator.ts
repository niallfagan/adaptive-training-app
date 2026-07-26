import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const requireFromFunctions = createRequire(
  new URL('../functions/package.json', import.meta.url)
);

const {
  deleteApp,
  getApps,
  initializeApp
} = requireFromFunctions(
  'firebase-admin/app'
) as typeof import('firebase-admin/app');

const {
  getFirestore
} = requireFromFunctions(
  'firebase-admin/firestore'
) as typeof import('firebase-admin/firestore');

import {
  WorkoutRevisionService
} from '../functions/src/workoutRevisionService';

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

function makeReplacementPayload(
  workoutName: string,
  workoutDate: string,
  requestSuffix: string
): ImportWorkoutPayload {
  return {
    importRequestId:
      `emulator_revision_payload_${requestSuffix}`,
    workoutName,
    workoutDate,
    workoutType: 'Strength',
    coachSummary:
      'Firestore emulator revision transaction test.',
    warmupPlan: 'Revised warmup.',
    cooldownPlan: 'Revised cooldown.',
    readinessId: 'readiness-revision',
    source: 'Custom GPT',
    exercises: [
      {
        exerciseId: 'EX0002',
        exerciseNameSnapshot: 'Cable Row',
        exerciseOrder: 1,
        targetSets: 2,
        targetReps: '8',
        targetLoadValue: 70,
        targetLoadUnit: 'lb',
        targetLoadType: 'Stack Load',
        targetRPE: 7,
        recommendedRestSec: 90,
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

async function seedWorkout(
  db: ReturnType<typeof getFirestore>,
  userId: string,
  workoutId: string,
  workoutDate: string
) {
  const userRef = db.collection('users').doc(userId);
  const workoutRef = userRef
    .collection('workouts')
    .doc(workoutId);

  await Promise.all([
    workoutRef.set({
      workoutId,
      workoutName: 'Original Emulator Workout',
      workoutDate,
      workoutType: 'Strength',
      workoutStatus: 'Planned',
      planVersion: 1,
      startedAt: null,
      completedAt: null,
      readinessId: 'readiness-original',
      trainingLocationId: 'location-original',
      trainingLocationNameSnapshot: 'Original Gym',
      equipmentIdsSnapshot: ['barbell'],
      loadCapabilitiesSnapshot: {},
      sessionRPE: null,
      howFeltPainIssues: '',
      workoutNotes: '',
      coachSummary: 'Original plan.',
      warmupPlan: null,
      cooldownPlan: null,
      source: 'Custom GPT',
      schemaVersion: '3.0',
      createdAt: 'original-created-at',
      updatedAt: 'original-updated-at'
    }),
    workoutRef
      .collection('exercises')
      .doc('ex_EX0001_0')
      .set({
        workoutExerciseId: 'ex_EX0001_0',
        exerciseId: 'EX0001',
        exerciseNameSnapshot: 'Barbell Bench Press',
        exerciseOrder: 1
      }),
    workoutRef
      .collection('exercises')
      .doc('ex_EX0001_0')
      .collection('sets')
      .doc('set_1')
      .set({
        setId: 'set_1',
        setNumber: 1,
        completionStatus: 'Pending'
      }),
    userRef
      .collection('readiness')
      .doc('readiness-revision')
      .set({
        readinessId: 'readiness-revision',
        trainingLocationId: 'location-revision'
      }),
    userRef
      .collection('settings')
      .doc('training')
      .set({
        defaultTrainingLocationId: 'location-default'
      }),
    userRef
      .collection('trainingLocations')
      .doc('location-revision')
      .set({
        locationId: 'location-revision',
        name: 'Revision Gym',
        isActive: true,
        equipmentIds: ['cable'],
        loadCapabilities: {
          dumbbells: {
            minLb: 5,
            maxLb: 100,
            incrementLb: 5
          },
          kettlebells: {
            weightsKg: [8, 12, 16, 20, 24]
          },
          weightPlates: {
            maxTotalLoadLb: 500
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
        equipmentIds: ['floor'],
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
}

async function run() {
  console.log(
    '=== FIRESTORE EMULATOR WORKOUT REVISION TRANSACTION TESTS ==='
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

  const app = initializeApp(
    { projectId },
    `workout-revision-emulator-${randomUUID()}`
  );

  const db = getFirestore(app);
  const service = new WorkoutRevisionService(db);

  const userId = `revision-user-${randomUUID()}`;
  const workoutId = 'revision-workout-001';
  const originalDate = '2026-07-20';
  const revisedDate = '2026-07-21';

  await seedWorkout(
    db,
    userId,
    workoutId,
    originalDate
  );

  const payload = makeReplacementPayload(
    'Revised Emulator Workout',
    revisedDate,
    'first'
  );

  const first = await service.revise(
    userId,
    workoutId,
    'emulator_revision_001',
    1,
    payload
  );

  assert(
    first.status === 'revised',
    'First emulator revision should return revised.'
  );

  assert(
    first.previousPlanVersion === 1 &&
      first.planVersion === 2,
    'Emulator revision should increment planVersion exactly once.'
  );

  const workoutRef = db
    .collection('users')
    .doc(userId)
    .collection('workouts')
    .doc(workoutId);

  const revisedWorkout = await workoutRef.get();

  assert(
    revisedWorkout.exists,
    'Revised workout should still exist.'
  );

  assert(
    revisedWorkout.data()?.workoutName ===
      'Revised Emulator Workout',
    'Workout metadata should be replaced.'
  );

  assert(
    revisedWorkout.data()?.planVersion === 2,
    'Stored planVersion should be 2.'
  );

  assert(
    revisedWorkout.data()?.createdAt ===
      'original-created-at',
    'createdAt should be preserved.'
  );

  assert(
    revisedWorkout.data()?.trainingLocationId ===
      'location-revision',
    'Training-location snapshot should be refreshed.'
  );

  const oldExercise = await workoutRef
    .collection('exercises')
    .doc('ex_EX0001_0')
    .get();

  const oldSet = await workoutRef
    .collection('exercises')
    .doc('ex_EX0001_0')
    .collection('sets')
    .doc('set_1')
    .get();

  const replacementExercise = await workoutRef
    .collection('exercises')
    .doc('ex_EX0002_0')
    .get();

  const replacementSets = await workoutRef
    .collection('exercises')
    .doc('ex_EX0002_0')
    .collection('sets')
    .get();

  assert(
    !oldExercise.exists && !oldSet.exists,
    'Old exercise and set documents should be deleted.'
  );

  assert(
    replacementExercise.exists &&
      replacementSets.size === 2,
    'Replacement exercise and sets should be created.'
  );

  const receiptRef = db
    .collection('users')
    .doc(userId)
    .collection('workoutRevisions')
    .doc('emulator_revision_001');

  const receipt = await receiptRef.get();

  assert(
    receipt.exists &&
      receipt.data()?.planVersion === 2,
    'Revision receipt should be created with planVersion 2.'
  );

  console.log(
    '[PASS] Real emulator transaction atomically replaces the complete workout plan.'
  );

  const retry = await service.revise(
    userId,
    workoutId,
    'emulator_revision_001',
    1,
    payload
  );

  assert(
    retry.status === 'already_revised',
    'Identical emulator retry should return already_revised.'
  );

  assert(
    retry.planVersion === 2 &&
      retry.operations.total === 0,
    'Identical emulator retry should perform no writes.'
  );

  console.log(
    '[PASS] Real emulator transaction preserves revision idempotency.'
  );

  let changedPayloadConflict: unknown;

  try {
    await service.revise(
      userId,
      workoutId,
      'emulator_revision_001',
      1,
      {
        ...payload,
        workoutName: 'Different Revision Payload'
      }
    );
  } catch (error) {
    changedPayloadConflict = error;
  }

  assert(
    isApiError(changedPayloadConflict),
    'Changed revision payload should throw ApiError.'
  );

  assert(
    changedPayloadConflict.code ===
      'IDEMPOTENCY_CONFLICT',
    'Changed revision payload should produce IDEMPOTENCY_CONFLICT.'
  );

  console.log(
    '[PASS] Real emulator transaction rejects revision request ID reuse with changed payload.'
  );

  const raceWorkoutId = 'revision-workout-race';
  const raceDate = '2026-07-22';

  await seedWorkout(
    db,
    userId,
    raceWorkoutId,
    raceDate
  );

  const raceResults = await Promise.allSettled([
    service.revise(
      userId,
      raceWorkoutId,
      'emulator_revision_race_a',
      1,
      makeReplacementPayload(
        'Revision Race A',
        '2026-07-23',
        'race_a'
      )
    ),
    service.revise(
      userId,
      raceWorkoutId,
      'emulator_revision_race_b',
      1,
      makeReplacementPayload(
        'Revision Race B',
        '2026-07-24',
        'race_b'
      )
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
    'Concurrent revisions should allow exactly one success.'
  );

  assert(
    rejected.length === 1,
    'Concurrent revisions should reject exactly one request.'
  );

  assert(
    isApiError(rejected[0].reason) &&
      rejected[0].reason.code ===
        'PLAN_VERSION_CONFLICT',
    'Losing concurrent revision should return PLAN_VERSION_CONFLICT.'
  );

  const raceWorkout = await db
    .collection('users')
    .doc(userId)
    .collection('workouts')
    .doc(raceWorkoutId)
    .get();

  assert(
    raceWorkout.data()?.planVersion === 2,
    'Concurrent revision race should increment planVersion only once.'
  );

  const raceReceipts = await db
    .collection('users')
    .doc(userId)
    .collection('workoutRevisions')
    .where('workoutId', '==', raceWorkoutId)
    .get();

  assert(
    raceReceipts.size === 1,
    'Concurrent revision race should create exactly one receipt.'
  );

  console.log(
    '[PASS] Concurrent revisions are protected by real Firestore transaction retries.'
  );

  console.log(
    'ALL FIRESTORE EMULATOR WORKOUT REVISION TRANSACTION TESTS PASSED.'
  );

  await deleteApp(app);
}

run().catch(async error => {
  console.error(error);

  for (const app of getApps()) {
    if (
      app.name.startsWith(
        'workout-revision-emulator-'
      )
    ) {
      await deleteApp(app);
    }
  }

  process.exit(1);
});
