import type {
  ImportWorkoutPayload
} from '../shared/workoutImportCore';
import type { Schema4MappedPlan } from '../shared/schema4Workout';

import {
  WorkoutRevisionService
} from '../functions/src/workoutRevisionService';

import {
  ApiError
} from '../functions/src/apiErrors';

type StoredDocument = Record<string, any>;

class MockDocumentReference {
  constructor(
    public readonly path: string,
    protected readonly store: Map<string, StoredDocument>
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

class MockDocumentSnapshot {
  constructor(
    public readonly ref: MockDocumentReference,
    private readonly document: StoredDocument | undefined
  ) {}

  get id() {
    return this.ref.id;
  }

  get exists() {
    return this.document !== undefined;
  }

  data() {
    return this.document;
  }
}

class MockQuery {
  private filters: Array<{
    field: string;
    value: unknown;
  }> = [];

  constructor(
    readonly path: string,
    protected readonly store: Map<string, StoredDocument>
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
      .map(([documentPath, document]) => {
        const ref = new MockDocumentReference(
          documentPath,
          this.store
        );

        return new MockDocumentSnapshot(ref, document);
      });
  }
}

class MockCollectionReference extends MockQuery {
  constructor(
    path: string,
    store: Map<string, StoredDocument>
  ) {
    super(path, store);
  }

  doc(id: string) {
    return new MockDocumentReference(
      `${this.path}/${id}`,
      this.store
    );
  }
}

class MockTransaction {
  constructor(
    private readonly store: Map<string, StoredDocument>
  ) {}

  async get(
    ref:
      | MockDocumentReference
      | MockQuery
      | MockCollectionReference
  ) {
    if (ref instanceof MockQuery) {
      const docs = ref.getDocuments();

      return {
        empty: docs.length === 0,
        docs
      };
    }

    return new MockDocumentSnapshot(
      ref,
      this.store.get(ref.path)
    );
  }

  set(
    ref: MockDocumentReference,
    data: StoredDocument
  ) {
    this.store.set(ref.path, data);
    return this;
  }

  delete(ref: MockDocumentReference) {
    this.store.delete(ref.path);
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

function cloneStore(
  store: Map<string, StoredDocument>
) {
  return new Map(
    Array.from(store.entries()).map(
      ([path, document]) => [
        path,
        structuredClone(document)
      ]
    )
  );
}

const userId = 'authorized-user';
const workoutId = 'workout-revision-001';
const workoutPath =
  `users/${userId}/workouts/${workoutId}`;

const replacementPayload: ImportWorkoutPayload = {
  importRequestId: 'replacement_payload_001',
  workoutName: 'Revised Workout',
  workoutDate: '2026-07-08',
  workoutType: 'Strength',
  coachSummary: 'Revised coaching summary.',
  warmupPlan: 'Revised warmup.',
  cooldownPlan: 'Revised cooldown.',
  readinessId: 'readiness-002',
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

function makeBaseStore() {
  return new Map<string, StoredDocument>([
    [
      workoutPath,
      {
        workoutId,
        workoutName: 'Original Workout',
        workoutDate: '2026-07-07',
        workoutType: 'Strength',
        workoutStatus: 'Planned',
        planVersion: 1,
        startedAt: null,
        completedAt: null,
        readinessId: 'readiness-001',
        trainingLocationId: 'location-old',
        trainingLocationNameSnapshot: 'Old Gym',
        equipmentIdsSnapshot: ['barbell'],
        loadCapabilitiesSnapshot: {},
        sessionRPE: null,
        howFeltPainIssues: '',
        workoutNotes: '',
        coachSummary: 'Original.',
        warmupPlan: null,
        cooldownPlan: null,
        source: 'Custom GPT',
        schemaVersion: '3.0',
        createdAt: 'original-created-at',
        updatedAt: 'original-updated-at'
      }
    ],
    [
      `${workoutPath}/exercises/ex_EX0001_0`,
      {
        workoutExerciseId: 'ex_EX0001_0',
        exerciseId: 'EX0001',
        exerciseNameSnapshot: 'Barbell Bench Press'
      }
    ],
    [
      `${workoutPath}/exercises/ex_EX0001_0/sets/set_1`,
      {
        setId: 'set_1',
        setNumber: 1,
        completionStatus: 'Pending'
      }
    ],
    [
      `users/${userId}/readiness/readiness-002`,
      {
        trainingLocationId: 'location-new'
      }
    ],
    [
      `users/${userId}/settings/training`,
      {
        defaultTrainingLocationId: 'location-default'
      }
    ],
    [
      `users/${userId}/trainingLocations/location-new`,
      {
        locationId: 'location-new',
        name: 'New Gym',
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
      }
    ],
    [
      `users/${userId}/trainingLocations/location-default`,
      {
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
      }
    ]
  ]);
}

async function expectApiError(
  operation: () => Promise<unknown>,
  code: string
) {
  let caught: unknown;

  try {
    await operation();
  } catch (error) {
    caught = error;
  }

  assert(
    caught instanceof ApiError || (
      typeof caught === 'object' &&
      caught !== null &&
      typeof (caught as { statusCode?: unknown }).statusCode === 'number' &&
      typeof (caught as { code?: unknown }).code === 'string'
    ),
    `Expected ApiError ${code}.`
  );

  const apiError = caught as ApiError;

  assert(
    apiError.code === code,
    `Expected ${code}, received ${apiError.code}.`
  );

  return apiError;
}

async function run() {
  console.log(
    '=== TRANSACTIONAL WORKOUT REVISION SERVICE TESTS ==='
  );

  const store = makeBaseStore();
  const service = new WorkoutRevisionService(
    new MockFirestore(store) as any
  );

  const first = await service.revise(
    userId,
    workoutId,
    'revision_service_001',
    1,
    replacementPayload
  );

  assert(
    first.status === 'revised',
    'First revision should revise the workout.'
  );

  assert(
    first.previousPlanVersion === 1 &&
      first.planVersion === 2,
    'Revision should increment planVersion exactly once.'
  );

  assert(
    first.operations.exercisesDeleted === 1 &&
      first.operations.setsDeleted === 1 &&
      first.operations.exercisesCreated === 1 &&
      first.operations.setsCreated === 2 &&
      first.operations.revisionReceiptsCreated === 1,
    'Revision operation counts should be exact.'
  );

  const revisedWorkout = store.get(workoutPath);

  assert(
    revisedWorkout?.workoutName === 'Revised Workout',
    'Workout plan metadata should be replaced.'
  );

  assert(
    revisedWorkout?.createdAt === 'original-created-at',
    'createdAt must be preserved.'
  );

  assert(
    revisedWorkout?.startedAt === null &&
      revisedWorkout?.completedAt === null,
    'Lifecycle timestamps must be preserved.'
  );

  assert(
    revisedWorkout?.trainingLocationId ===
      'location-new',
    'Location snapshot should be replaced.'
  );

  assert(
    !store.has(
      `${workoutPath}/exercises/ex_EX0001_0`
    ),
    'Old exercise should be deleted.'
  );

  assert(
    !store.has(
      `${workoutPath}/exercises/ex_EX0001_0/sets/set_1`
    ),
    'Old set should be deleted.'
  );

  assert(
    store.has(
      `${workoutPath}/exercises/ex_EX0002_0`
    ),
    'Replacement exercise should be created.'
  );

  assert(
    store.has(
      `${workoutPath}/exercises/ex_EX0002_0/sets/set_2`
    ),
    'Replacement sets should be created.'
  );

  const receiptPath =
    `users/${userId}/workoutRevisions/revision_service_001`;

  assert(
    store.has(receiptPath),
    'Revision receipt should be created.'
  );

  console.log(
    '[PASS] Atomic revision deletes and replaces the complete plan.'
  );

  const beforeRetry = cloneStore(store);

  const retry = await service.revise(
    userId,
    workoutId,
    'revision_service_001',
    1,
    replacementPayload
  );

  assert(
    retry.status === 'already_revised',
    'Identical retry should be idempotent.'
  );

  assert(
    retry.operations.total === 0,
    'Identical retry should perform no writes.'
  );

  assert(
    JSON.stringify(Array.from(store.entries())) ===
      JSON.stringify(Array.from(beforeRetry.entries())),
    'Identical retry should not change storage.'
  );

  console.log(
    '[PASS] Same revision ID and payload is idempotent.'
  );

  await expectApiError(
    () =>
      service.revise(
        userId,
        workoutId,
        'revision_service_001',
        1,
        {
          ...replacementPayload,
          workoutName: 'Different Revision'
        }
      ),
    'IDEMPOTENCY_CONFLICT'
  );

  console.log(
    '[PASS] Same revision ID with different payload conflicts.'
  );

  const staleStore = makeBaseStore();
  const staleService = new WorkoutRevisionService(
    new MockFirestore(staleStore) as any
  );
  const staleBefore = cloneStore(staleStore);

  await expectApiError(
    () =>
      staleService.revise(
        userId,
        workoutId,
        'revision_stale',
        2,
        replacementPayload
      ),
    'PLAN_VERSION_CONFLICT'
  );

  assert(
    JSON.stringify(Array.from(staleStore.entries())) ===
      JSON.stringify(Array.from(staleBefore.entries())),
    'Stale revision should not write partial changes.'
  );

  console.log(
    '[PASS] Stale expected plan version is rejected without writes.'
  );

  const startedStore = makeBaseStore();
  startedStore.set(workoutPath, {
    ...startedStore.get(workoutPath),
    workoutStatus: 'In Progress',
    startedAt: 'started'
  });

  const startedService = new WorkoutRevisionService(
    new MockFirestore(startedStore) as any
  );

  await expectApiError(
    () =>
      startedService.revise(
        userId,
        workoutId,
        'revision_started',
        1,
        replacementPayload
      ),
    'WORKOUT_NOT_PLANNED'
  );

  console.log(
    '[PASS] In Progress workout cannot be revised.'
  );

  const completedStore = makeBaseStore();
  completedStore.set(workoutPath, {
    ...completedStore.get(workoutPath),
    workoutStatus: 'Completed',
    completedAt: 'completed'
  });

  const completedService = new WorkoutRevisionService(
    new MockFirestore(completedStore) as any
  );

  await expectApiError(
    () =>
      completedService.revise(
        userId,
        workoutId,
        'revision_completed',
        1,
        replacementPayload
      ),
    'WORKOUT_NOT_PLANNED'
  );

  console.log(
    '[PASS] Completed workout cannot be revised.'
  );

  const missingStore = makeBaseStore();
  missingStore.delete(workoutPath);

  const missingService = new WorkoutRevisionService(
    new MockFirestore(missingStore) as any
  );

  await expectApiError(
    () =>
      missingService.revise(
        userId,
        workoutId,
        'revision_missing',
        1,
        replacementPayload
      ),
    'WORKOUT_NOT_FOUND'
  );

  console.log(
    '[PASS] Missing workout returns stable not-found error.'
  );

  const duplicateStore = makeBaseStore();
  duplicateStore.set(
    `users/${userId}/workouts/other-planned`,
    {
      workoutId: 'other-planned',
      workoutDate: replacementPayload.workoutDate,
      workoutStatus: 'Planned'
    }
  );

  const duplicateService = new WorkoutRevisionService(
    new MockFirestore(duplicateStore) as any
  );

  await expectApiError(
    () =>
      duplicateService.revise(
        userId,
        workoutId,
        'revision_duplicate',
        1,
        replacementPayload
      ),
    'DUPLICATE_RISK'
  );

  console.log(
    '[PASS] Revision cannot create a same-day Planned duplicate.'
  );

  const structuredStore = makeBaseStore();
  structuredStore.set(workoutPath, { ...structuredStore.get(workoutPath), schemaVersion: '4.0' });
  structuredStore.delete(`${workoutPath}/exercises/ex_EX0001_0`);
  structuredStore.delete(`${workoutPath}/exercises/ex_EX0001_0/sets/set_1`);
  structuredStore.set(`${workoutPath}/blocks/block_1`, { blockId: 'block_1', blockOrder: 1 });
  structuredStore.set(`${workoutPath}/blocks/block_1/exercises/ex_EX0001_1`, { workoutExerciseId: 'ex_EX0001_1' });
  structuredStore.set(`${workoutPath}/blocks/block_1/exercises/ex_EX0001_1/sets/set_1`, { setId: 'set_1', setNumber: 1 });
  const structuredPayload: Schema4MappedPlan = {
    kind: 'schema4', schemaVersion: '4.0', importRequestId: 'structured_replacement',
    workoutName: 'Revised Structured Workout', workoutDate: '2026-07-08', workoutType: 'Strength',
    coachSummary: 'Replace the complete structured plan.', warmupPlan: 'Warm up.', cooldownPlan: 'Cool down.',
    readinessId: 'readiness-002', source: 'Custom GPT',
    blocks: [{
      blockOrder: 1, blockLabel: 'A', blockTitle: 'Cluster strength', blockDescription: null,
      blockType: 'Straight', restBetweenExercisesSec: null, restBetweenRoundsSec: null, protocol: null,
      exercises: [{
        exerciseId: 'EX0002', exerciseNameSnapshot: 'Cable Row', exerciseOrderInBlock: 1,
        targetSets: 1, targetReps: '2+2+2', targetDurationSec: null, targetLoadValue: 70,
        targetLoadUnit: 'lb', targetLoadType: 'Stack Load', targetRPE: 8,
        recommendedRestSec: null, restAfterExerciseSec: null, coachingCues: 'Hold position.',
        setPrescriptions: [{ setNumber: 1, protocol: { kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 20 } }]
      }]
    }]
  };
  const structuredService = new WorkoutRevisionService(new MockFirestore(structuredStore) as any);
  const structuredResult = await structuredService.revise(userId, workoutId, 'revision_schema4', 1, structuredPayload);
  assert(structuredResult.planVersion === 2 && structuredResult.operations.blocksCreated === 1, 'Schema-4 revision should increment the plan and recreate blocks.');
  assert(!structuredStore.has(`${workoutPath}/blocks/block_1/exercises/ex_EX0001_1`), 'Schema-4 revision should remove old nested descendants.');
  assert(structuredStore.has(`${workoutPath}/blocks/block_1/exercises/ex_EX0002_1/sets/set_1`), 'Schema-4 revision should create replacement nested descendants.');
  assert(!structuredStore.has(`${workoutPath}/exercises/ex_EX0002_0`), 'Schema-4 revision must not mix schema-3 descendants.');

  console.log('[PASS] Schema-4 revision replaces only the nested schema-4 plan.');

  console.log(
    'ALL TRANSACTIONAL WORKOUT REVISION SERVICE TESTS PASSED.'
  );
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
