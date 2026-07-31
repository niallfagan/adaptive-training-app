import type {
  ImportWorkoutPayload
} from '../shared/workoutImportCore';
import type { Schema4MappedPlan } from '../shared/schema4Workout';

import {
  WorkoutCreateService
} from '../functions/src/workoutCreateService';

import {
  ApiError
} from '../functions/src/apiErrors';

type StoredDocument = Record<string, any>;

class MockDocumentReference {
  constructor(
    public readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  get id() {
    return this.path.split('/').at(-1) ?? '';
  }

  collection(name: string) {
    return new MockCollectionReference(
      `${this.path}/${name}`,
      this.store
    );
  }
}

class MockQuery {
  private filters: Array<{
    field: string;
    value: unknown;
  }> = [];

  constructor(
    readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  where(
    field: string,
    operator: string,
    value: unknown
  ) {
    if (operator !== '==') {
      throw new Error(`Unsupported mock operator: ${operator}`);
    }

    const next = new MockQuery(this.path, this.store);
    next.filters = [
      ...this.filters,
      { field, value }
    ];
    return next;
  }

  limit() {
    return this;
  }

  getDocuments() {
    const prefix = `${this.path}/`;

    return Array.from(this.store.entries())
      .filter(([documentPath, document]) => {
        if (!documentPath.startsWith(prefix)) {
          return false;
        }

        const remainder = documentPath.slice(prefix.length);
        if (remainder.includes('/')) {
          return false;
        }

        return this.filters.every(
          filter => document[filter.field] === filter.value
        );
      })
      .map(([documentPath, document]) => ({
        id: documentPath.slice(prefix.length),
        data: () => document
      }));
  }
}

class MockCollectionReference {
  constructor(
    readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  doc(id: string) {
    return new MockDocumentReference(
      `${this.path}/${id}`,
      this.store
    );
  }

  where(
    field: string,
    operator: string,
    value: unknown
  ) {
    return new MockQuery(this.path, this.store).where(
      field,
      operator,
      value
    );
  }
}

class MockTransaction {
  constructor(
    private readonly store: Map<string, StoredDocument>
  ) {}

  async get(ref: MockDocumentReference | MockQuery) {
    if (ref instanceof MockQuery) {
      const docs = ref.getDocuments();

      return {
        empty: docs.length === 0,
        docs
      };
    }

    const data = this.store.get(ref.path);

    return {
      exists: data !== undefined,
      data: () => data
    };
  }

  set(
    ref: MockDocumentReference,
    data: StoredDocument
  ) {
    this.store.set(ref.path, data);
    return this;
  }
}

class MockFirestore {
  constructor(
    readonly store: Map<string, StoredDocument>
  ) {}

  collection(name: string) {
    return new MockCollectionReference(name, this.store);
  }

  async runTransaction<T>(
    updateFunction: (
      transaction: MockTransaction
    ) => Promise<T>
  ): Promise<T> {
    const snapshot = new Map(this.store);
    const transaction = new MockTransaction(snapshot);

    const result = await updateFunction(transaction);
    this.store.clear();

    for (const [path, document] of snapshot.entries()) {
      this.store.set(path, document);
    }

    return result;
  }
}

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function isApiErrorLike(error: unknown): error is ApiError {
  // tsx can evaluate the service and test through distinct module identities,
  // so an equivalent ApiError may not satisfy cross-instance instanceof.
  return error instanceof ApiError || (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { statusCode?: unknown }).statusCode === 'number' &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}

const userId = 'authorized-user';

const payload: ImportWorkoutPayload = {
  importRequestId: 'create_service_001',
  workoutName: 'Transactional Create Test',
  workoutDate: '2026-07-04',
  workoutType: 'Strength',
  coachSummary: 'Create service test.',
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

async function run() {
  console.log(
    '=== TRANSACTIONAL WORKOUT CREATE SERVICE TESTS ==='
  );

  const store = new Map<string, StoredDocument>([
    [
      `users/${userId}/readiness/readiness-001`,
      {
        trainingLocationId: 'location-shellbourne'
      }
    ],
    [
      `users/${userId}/settings/training`,
      {
        defaultTrainingLocationId:
          'location-default'
      }
    ],
    [
      `users/${userId}/trainingLocations/location-shellbourne`,
      {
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
      }
    ],
    [
      `users/${userId}/trainingLocations/location-default`,
      {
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
      }
    ]
  ]);

  const db = new MockFirestore(store);
  const service = new WorkoutCreateService(
    db as any
  );

  const first = await service.create(
    userId,
    payload
  );

  assert(
    first.status === 'created',
    'First request should create the workout.'
  );
  assert(
    first.operations.total === 5,
    'Expected 1 workout + 1 exercise + 2 sets + 1 receipt.'
  );
  assert(
    first.workoutStatus === 'Planned',
    'Created workout must be Planned.'
  );

  const workoutPath =
    `users/${userId}/workouts/${first.workoutId}`;
  const workout = store.get(workoutPath);

  assert(
    workout?.planVersion === 1,
    'Created workout should begin at planVersion 1.'
  );
  assert(
    workout?.trainingLocationId ===
      'location-shellbourne',
    'Readiness location should take priority.'
  );
  assert(
    workout?.trainingLocationNameSnapshot ===
      'Shellbourne',
    'Location name snapshot should be preserved.'
  );
  assert(
    Array.isArray(workout?.equipmentIdsSnapshot) &&
      workout.equipmentIdsSnapshot.includes('barbell'),
    'Equipment snapshot should be preserved.'
  );

  const exercisePath =
    `${workoutPath}/exercises/ex_EX0001_0`;
  const setOnePath =
    `${exercisePath}/sets/set_1`;
  const receiptPath =
    `users/${userId}/workoutImports/${payload.importRequestId}`;

  assert(
    store.has(exercisePath),
    'Workout exercise should be written.'
  );
  assert(
    store.has(setOnePath),
    'Workout set should be written.'
  );
  assert(
    store.has(receiptPath),
    'Import receipt should be written.'
  );

  console.log(
    '[PASS] Atomic create writes workout, exercise, sets, and receipt.'
  );

  const beforeIdempotentCount = store.size;
  const second = await service.create(
    userId,
    payload
  );

  assert(
    second.status === 'already_created',
    'Identical retry should return already_created.'
  );
  assert(
    second.workoutId === first.workoutId,
    'Identical retry should return the same workout.'
  );
  assert(
    second.operations.total === 0,
    'Identical retry should perform no writes.'
  );
  assert(
    store.size === beforeIdempotentCount,
    'Identical retry should not change storage.'
  );

  console.log(
    '[PASS] Same request ID and same hash is idempotent.'
  );

  let conflict: unknown;

  try {
    await service.create(userId, {
      ...payload,
      workoutName: 'Different Workout'
    });
  } catch (error) {
    conflict = error;
  }

  assert(
    isApiErrorLike(conflict),
    'Different payload should throw an ApiError-shaped error.'
  );
  assert(
    conflict.code === 'IDEMPOTENCY_CONFLICT',
    'Different payload should return IDEMPOTENCY_CONFLICT.'
  );
  assert(
    conflict.statusCode === 409,
    'Idempotency conflict should use HTTP 409.'
  );

  console.log(
    '[PASS] Same request ID and different hash conflicts.'
  );

  const duplicateCandidatePath =
    `users/${userId}/workouts/existing-planned`;
  store.set(duplicateCandidatePath, {
    workoutId: 'existing-planned',
    workoutDate: '2026-07-05',
    workoutStatus: 'Planned'
  });

  let duplicateRisk: unknown;

  try {
    await service.create(userId, {
      ...payload,
      importRequestId: 'create_service_duplicate',
      workoutDate: '2026-07-05'
    });
  } catch (error) {
    duplicateRisk = error;
  }

  assert(
    isApiErrorLike(duplicateRisk),
    'Same-day Planned workout should throw an ApiError-shaped error.'
  );
  assert(
    duplicateRisk.code === 'DUPLICATE_RISK',
    'Same-day Planned workout should return DUPLICATE_RISK.'
  );
  assert(
    duplicateRisk.statusCode === 409,
    'Duplicate risk should use HTTP 409.'
  );
  assert(
    duplicateRisk.details?.[0]?.candidates?.includes(
      'existing-planned'
    ),
    'Duplicate response should identify the existing workout.'
  );

  console.log(
    '[PASS] Same-day Planned workout is blocked as duplicate risk.'
  );

  store.delete(duplicateCandidatePath);

  const fallbackPayload: ImportWorkoutPayload = {
    ...payload,
    importRequestId: 'create_service_002',
    workoutDate: '2026-07-06',
    readinessId: null
  };

  const fallback = await service.create(
    userId,
    fallbackPayload
  );
  const fallbackWorkout = store.get(
    `users/${userId}/workouts/${fallback.workoutId}`
  );

  assert(
    fallbackWorkout?.trainingLocationId ===
      'location-default',
    'Default location should be used without readiness location.'
  );

  console.log(
    '[PASS] Default location fallback is preserved.'
  );

  const missingLocationStore =
    new Map<string, StoredDocument>();
  const missingLocationService =
    new WorkoutCreateService(
      new MockFirestore(
        missingLocationStore
      ) as any
    );

  let locationError: unknown;

  try {
    await missingLocationService.create(
      userId,
      {
        ...payload,
        importRequestId: 'create_service_003',
        readinessId: null
      }
    );
  } catch (error) {
    locationError = error;
  }

  assert(
    isApiErrorLike(locationError),
    'Missing location should throw an ApiError-shaped error.'
  );
  assert(
    locationError.code === 'LOCATION_REQUIRED',
    'Missing location should return LOCATION_REQUIRED.'
  );
  assert(
    missingLocationStore.size === 0,
    'Failed transaction should create no partial documents.'
  );

  console.log(
    '[PASS] Missing location fails without partial writes.'
  );

  const structuredPayload: Schema4MappedPlan = {
    kind: 'schema4',
    schemaVersion: '4.0',
    importRequestId: 'create_service_schema4',
    workoutName: 'Structured Create Test',
    workoutDate: '2026-07-09',
    workoutType: 'Strength',
    coachSummary: 'Validate nested protocol persistence.',
    warmupPlan: 'Warm up.',
    cooldownPlan: 'Cool down.',
    readinessId: null,
    source: 'Custom GPT',
    blocks: [{
      blockOrder: 1,
      blockLabel: 'A',
      blockTitle: 'EMOM',
      blockDescription: 'Alternate exercises.',
      blockType: 'Superset',
      restBetweenExercisesSec: 0,
      restBetweenRoundsSec: 0,
      protocol: { kind: 'RepeatingInterval', preset: 'EMOM', intervalSec: 60, intervalCount: 4, sequenceMode: 'RotateExercises' },
      exercises: [{
        exerciseId: 'EX0001', exerciseNameSnapshot: 'Barbell Bench Press', exerciseOrderInBlock: 1,
        targetSets: 1, targetReps: '5', targetDurationSec: null, targetLoadValue: 135,
        targetLoadUnit: 'lb', targetLoadType: 'Total Load', targetRPE: 7,
        recommendedRestSec: null, restAfterExerciseSec: null, coachingCues: 'Stay braced.', setPrescriptions: []
      }, {
        exerciseId: 'EX0002', exerciseNameSnapshot: 'Cable Row', exerciseOrderInBlock: 2,
        targetSets: 1, targetReps: '8', targetDurationSec: null, targetLoadValue: 70,
        targetLoadUnit: 'lb', targetLoadType: 'Stack Load', targetRPE: 7,
        recommendedRestSec: null, restAfterExerciseSec: null, coachingCues: 'Drive elbows back.', setPrescriptions: []
      }]
    }]
  };

  const structured = await service.create(userId, structuredPayload);
  const structuredRoot = `users/${userId}/workouts/${structured.workoutId}`;
  assert(store.get(structuredRoot)?.schemaVersion === '4.0', 'Structured create should persist schemaVersion 4.0.');
  assert(structured.operations.blocksCreated === 1 && structured.operations.total === 7, 'Structured create operation counts should include the block.');
  assert(store.has(`${structuredRoot}/blocks/block_1`), 'Structured block should be persisted.');
  assert(store.has(`${structuredRoot}/blocks/block_1/exercises/ex_EX0002_2/sets/set_1`), 'Structured nested exercise/set should be persisted.');
  assert(!store.has(`${structuredRoot}/exercises/ex_EX0001_0`), 'Structured create must not mix schema-3 descendants.');

  console.log('[PASS] Schema-4 create persists isolated block/exercise/set descendants.');

  console.log(
    'ALL TRANSACTIONAL WORKOUT CREATE SERVICE TESTS PASSED.'
  );
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
