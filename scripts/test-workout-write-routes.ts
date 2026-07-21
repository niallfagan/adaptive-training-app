import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { app, setTestDb } from '../functions/src/index';

type StoredDocument = Record<string, unknown>;

class MockQuery {
  private filters: Array<{
    field: string;
    operator: string;
    value: unknown;
  }> = [];

  constructor(
    protected readonly path: string,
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
      { field, operator, value }
    ];
    return next;
  }

  orderBy() {
    return this;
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

        return this.filters.every(filter =>
          document[filter.field] === filter.value
        );
      })
      .map(([documentPath, document]) => {
        const ref = new MockDocument(
          documentPath,
          this.store
        );

        return {
          id: ref.id,
          ref,
          exists: true,
          data: () => document
        };
      });
  }

  async get() {
    const docs = this.getDocuments();

    return {
      empty: docs.length === 0,
      docs
    };
  }
}

class MockCollection extends MockQuery {
  constructor(
    path: string,
    store: Map<string, StoredDocument>
  ) {
    super(path, store);
  }

  doc(id: string) {
    return new MockDocument(
      `${this.path}/${id}`,
      this.store
    );
  }
}

class MockDocument {
  constructor(
    readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  get id() {
    return this.path.split('/').at(-1) ?? '';
  }

  collection(name: string) {
    return new MockCollection(
      `${this.path}/${name}`,
      this.store
    );
  }

  async get() {
    const document = this.store.get(this.path);

    return {
      id: this.path.split('/').at(-1),
      exists: document !== undefined,
      data: () => document
    };
  }
}

class MockTransaction {
  constructor(
    private readonly store: Map<string, StoredDocument>
  ) {}

  async get(ref: any) {
    if (
      typeof ref.getDocuments === 'function'
    ) {
      const docs = ref.getDocuments();

      return {
        empty: docs.length === 0,
        docs
      };
    }

    const data = this.store.get(ref.path);

    return {
      id: ref.id,
      exists: data !== undefined,
      data: () => data
    };
  }

  set(ref: any, data: StoredDocument) {
    this.store.set(ref.path, data);
    return this;
  }

  delete(ref: any) {
    this.store.delete(ref.path);
    return this;
  }
}

class MockFirestore {
  constructor(
    readonly store: Map<string, StoredDocument>
  ) {}

  collection(name: string) {
    return new MockCollection(name, this.store);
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

function snapshotStore(store: Map<string, StoredDocument>): string {
  return JSON.stringify(
    Array.from(store.entries()).sort(([left], [right]) =>
      left.localeCompare(right)
    )
  );
}

function assertExactOperations(
  actual: unknown,
  expected: Record<string, number>,
  message: string
): void {
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    message
  );
}

async function request(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json();

  return {
    status: response.status,
    body
  };
}

const authorizedUid = 'authorized-user';
const apiKey = 'route-test-secret';

const store = new Map<string, StoredDocument>([
  [
    `users/${authorizedUid}/exercises/EX0001`,
    {
      exerciseId: 'EX0001',
      exerciseName: 'Barbell Bench Press',
      active: true
    }
  ],
  [
    `users/${authorizedUid}/exercises/EX0002`,
    {
      exerciseId: 'EX0002',
      exerciseName: 'Cable Row',
      active: true
    }
  ],
  [
    `users/${authorizedUid}/readiness/readiness-001`,
    {
      readinessId: 'readiness-001',
      trainingLocationId: 'location-shellbourne'
    }
  ],
  [
    `users/${authorizedUid}/settings/training`,
    {
      defaultTrainingLocationId: 'location-default'
    }
  ],
  [
    `users/${authorizedUid}/trainingLocations/location-shellbourne`,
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
    `users/${authorizedUid}/trainingLocations/location-default`,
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

const validWorkout = {
  importRequestId: 'route_create_001',
  workoutName: 'Route Test Workout',
  workoutDate: '2026-07-04',
  workoutType: 'Strength',
  coachSummary: 'Route-level integration test.',
  warmupPlan: 'General movement plus progressive ramp-up sets.',
  cooldownPlan: 'Easy breathing and light mobility.',
  readinessId: 'readiness-001',
  source: 'Custom GPT',
  blocks: [
    {
      blockType: 'Straight',
      blockOrder: 1,
      blockLabel: 'A',
      exercises: [
        {
          exerciseId: 'EX0001',
          exerciseName: 'Barbell Bench Press',
          exerciseOrderInBlock: 1,
          targetSets: 3,
          targetReps: 5,
          targetDurationSec: 0,
          targetLoadValue: 135,
          targetLoadUnit: 'lb',
          targetLoadType: 'Total Load',
          targetRPE: 7,
          recommendedRestSec: 150
        }
      ]
    }
  ]
};

const validSchema4Workout = {
  ...validWorkout,
  importRequestId: 'route_schema4_create_001',
  workoutDate: '2026-07-03',
  blocks: [{
    blockType: 'Straight', blockOrder: 1, protocol: { kind: 'FixedRounds', rounds: 3, timeCapSec: null },
    exercises: [{
      exerciseId: 'EX0001', exerciseName: 'Barbell Bench Press', exerciseOrderInBlock: 1,
      targetSets: 1, targetReps: '5', targetDurationSec: 0, targetLoadValue: 135,
      targetLoadUnit: 'lb', targetLoadType: 'Total Load', targetRPE: 7,
      coachingCues: 'Keep your upper back tight.',
      setProtocols: [{ setNumber: 1, protocol: { kind: 'Cluster', segmentReps: [3, 2], recoverySec: 15 } }]
    }]
  }]
};

async function run() {
  console.log('=== WORKOUT WRITE ROUTE INTEGRATION TESTS ===');

  process.env.COACH_API_KEY = apiKey;
  process.env.AUTHORIZED_USER_UID = authorizedUid;
  const db = new MockFirestore(store);
  setTestDb(db);

  const server: Server = app.listen(0);
  await new Promise<void>(resolve =>
    server.once('listening', () => resolve())
  );

  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const authHeaders = {
    authorization: `Bearer ${apiKey}`,
    'content-type': 'application/json'
  };

  try {
    const missingAuth = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(validWorkout)
      }
    );

    assert(
      missingAuth.status === 401,
      'Missing bearer token should return 401.'
    );
    assert(
      missingAuth.body.error?.code === 'UNAUTHENTICATED',
      'Missing bearer token should return UNAUTHENTICATED.'
    );
    console.log('[PASS] Missing bearer token is rejected.');

    const invalidAuth = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: {
          authorization: 'Bearer wrong-secret',
          'content-type': 'application/json'
        },
        body: JSON.stringify(validWorkout)
      }
    );

    assert(
      invalidAuth.status === 401,
      'Invalid bearer token should return 401.'
    );
    console.log('[PASS] Invalid bearer token is rejected.');

    const callerUidAttempt = await request(
      baseUrl,
      '/api/v1/workouts/import?uid=attacker-user',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...validWorkout,
          userId: 'attacker-user'
        })
      }
    );

    assert(
      callerUidAttempt.status === 400,
      'Caller-supplied userId should not be accepted.'
    );
    assert(
      callerUidAttempt.body.error?.code ===
        'VALIDATION_ERROR',
      'Caller-supplied userId should be treated as an invalid payload field.'
    );
    assert(
      callerUidAttempt.body.error?.details?.some(
        (detail: { path?: string }) =>
          detail.path === 'userId'
      ),
      'Validation details should identify userId.'
    );
    console.log(
      '[PASS] Caller-supplied UID cannot redirect access.'
    );

    const malformedCreate = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          importRequestId: 'bad_create'
        })
      }
    );

    assert(
      malformedCreate.status === 400,
      'Malformed creation payload should return 400.'
    );
    assert(
      malformedCreate.body.error?.code ===
        'VALIDATION_ERROR',
      'Malformed creation payload should return VALIDATION_ERROR.'
    );
    console.log(
      '[PASS] Malformed creation payload returns validation details.'
    );

    const schema4Create = await request(baseUrl, '/api/v1/workouts/import', {
      method: 'POST', headers: authHeaders, body: JSON.stringify(validSchema4Workout)
    });
    assert(schema4Create.status === 201 && schema4Create.body.schemaVersion === '1.0' && schema4Create.body.workoutSchemaVersion === '4.0', 'Valid schema-4 create should preserve envelope and stored-workout version semantics.');
    assertExactOperations(schema4Create.body.operations, { workoutsCreated: 1, blocksCreated: 1, exercisesCreated: 1, setsCreated: 1, receiptsCreated: 1, total: 5 }, 'Schema-4 create must expose exactly every required operation field and its independent value.');
    const schema4WorkoutId = schema4Create.body.workoutId;
    const schema4WorkoutPath = `users/${authorizedUid}/workouts/${schema4WorkoutId}`;
    assert(store.get(schema4WorkoutPath)?.activeProtocolOwner === null && (store.get(`${schema4WorkoutPath}/blocks/block_1`)?.protocol as { kind?: string } | undefined)?.kind === 'FixedRounds', 'Schema-4 workout and block protocol should persist.');
    const schema4Exercise = store.get(`${schema4WorkoutPath}/exercises/ex_1_1_EX0001`);
    assert(schema4Exercise?.coachingCues === 'Keep your upper back tight.' && schema4Exercise?.exerciseNotes === '' && !('displayedTechniqueCue' in schema4Exercise), 'Schema-4 exercise should preserve prescription-only fields.');
    assert((store.get(`${schema4WorkoutPath}/exercises/ex_1_1_EX0001/sets/set_1`)?.intraSetProtocol as { kind?: string } | undefined)?.kind === 'Cluster' && !Array.from(store.keys()).some(path => path.includes('protocolUnits') || path.includes('segments')), 'Schema-4 sets should preserve fixed prescriptions without lazy runtime documents.');
    const schema4RetrySize = store.size;
    const schema4RetrySnapshot = snapshotStore(store);
    const schema4Retry = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(validSchema4Workout) });
    assert(schema4Retry.status === 200 && schema4Retry.body.status === 'already_created' && store.size === schema4RetrySize && snapshotStore(store) === schema4RetrySnapshot, 'Identical schema-4 retry should be idempotent.');
    assert(schema4Retry.body.schemaVersion === '1.0' && schema4Retry.body.workoutSchemaVersion === '4.0', 'Idempotent schema-4 create response must preserve envelope semantics.');
    assertExactOperations(schema4Retry.body.operations, { workoutsCreated: 0, blocksCreated: 0, exercisesCreated: 0, setsCreated: 0, receiptsCreated: 0, total: 0 }, 'Idempotent schema-4 create must expose exactly every required zero operation field.');
    console.log('[PASS] Schema-4 create persists nested prescriptions idempotently.');

    const multiBlockSchema4 = {
      ...validSchema4Workout,
      importRequestId: 'route_schema4_multiblock_001',
      workoutDate: '2026-07-11',
      blocks: [
        validSchema4Workout.blocks[0],
        { blockType: 'Straight', blockOrder: 2, blockLabel: 'B', exercises: [{
          exerciseId: 'EX0002', exerciseName: 'Cable Row', exerciseOrderInBlock: 1,
          targetSets: 2, targetReps: '8', targetDurationSec: 0, targetLoadValue: 80,
          targetLoadUnit: 'lb', targetLoadType: 'Cable Stack', targetRPE: 7,
          coachingCues: 'Drive elbows back.',
          setProtocols: [{ setNumber: 2, protocol: { kind: 'RestPause', initialReps: 5, miniSetReps: [2, 1], recoverySec: 15 } }]
        }]
        }
      ]
    };
    const multiBlockCreate = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(multiBlockSchema4) });
    assert(multiBlockCreate.status === 201 && multiBlockCreate.body.operations.total === 9, 'Multi-block schema-4 create should count workout, blocks, exercises, sets, and receipt.');
    const multiPath = `users/${authorizedUid}/workouts/${multiBlockCreate.body.workoutId}`;
    const multiFirst = store.get(`${multiPath}/exercises/ex_1_1_EX0001`), multiSecond = store.get(`${multiPath}/exercises/ex_2_1_EX0002`);
    assert(multiFirst?.exerciseOrder === 1 && multiSecond?.exerciseOrder === 2 && multiSecond?.exerciseOrderInBlock === 1, 'Schema-4 global exerciseOrder should be sequential across blocks.');
    const execution = store.get(`${multiPath}/blocks/block_1`)?.execution as Record<string, unknown>;
    assert(JSON.stringify(execution) === JSON.stringify({status:'NotStarted',startedAt:null,pausedAt:null,accumulatedPausedMs:0,reviewRequiredAt:null,endedAt:null,stopReason:null}), 'Protocol block should use the exact initial execution shape.');
    assert(store.get(`${multiPath}/blocks/block_2`)?.execution === undefined && JSON.stringify(multiSecond?.lifecycle) === JSON.stringify({status:'NotStarted'}), 'Protocol-null blocks must not receive execution and exercises use whole-exercise lifecycle.');
    const ordinarySet = store.get(`${multiPath}/exercises/ex_2_1_EX0002/sets/set_1`), fixedSet = store.get(`${multiPath}/exercises/ex_2_1_EX0002/sets/set_2`);
    const fixedExecution = fixedSet?.intraSetExecution as { status?: string } | undefined;
    assert(ordinarySet?.intraSetExecution === undefined && fixedExecution?.status === 'NotStarted', 'Only fixed sets receive restricted intra-set execution.');
    assert(!('notes' in ordinarySet!) && !('substitutionNotes' in ordinarySet!) && !('exerciseStatus' in multiSecond!) && !Array.from(store.keys()).some(path => path.includes('protocolUnits') || path.includes('segments')), 'Schema-4 documents omit legacy fields and lazy runtime documents.');
    const multiConflictStoreSize = store.size;
    const changedProtocol = structuredClone(multiBlockSchema4);
    (changedProtocol.blocks[0] as any).protocol.rounds = 4;
    const protocolConflict = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(changedProtocol) });
    assert(protocolConflict.status === 409 && protocolConflict.body.error?.code === 'IDEMPOTENCY_CONFLICT' && store.size === multiConflictStoreSize, 'Changed schema-4 block protocol must conflict without writes.');
    const changedCues = structuredClone(multiBlockSchema4);
    changedCues.blocks[1].exercises[0].coachingCues = 'Changed cue.';
    const cueConflict = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(changedCues) });
    assert(cueConflict.status === 409 && store.size === multiConflictStoreSize, 'Changed schema-4 coachingCues must conflict without writes.');
    const changedFixed = structuredClone(multiBlockSchema4);
    changedFixed.blocks[1].exercises[0].setProtocols[0].protocol.recoverySec = 20;
    const fixedConflict = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(changedFixed) });
    assert(fixedConflict.status === 409 && store.size === multiConflictStoreSize, 'Changed schema-4 fixed prescription must conflict without writes.');
    const overLimitSchema4: any = structuredClone(multiBlockSchema4);
    overLimitSchema4.importRequestId = 'route_schema4_over_limit_001';
    overLimitSchema4.workoutDate = '2026-07-12';
    overLimitSchema4.blocks = Array.from({ length: 100 }, (_, index) => ({
      blockType: 'Straight', blockOrder: index + 1, exercises: [{
        exerciseId: 'EX0001', exerciseName: 'Barbell Bench Press', exerciseOrderInBlock: 1,
        targetSets: 3, targetReps: '5', targetDurationSec: 0, targetLoadValue: 135,
        targetLoadUnit: 'lb', targetLoadType: 'Total Load', targetRPE: 7, coachingCues: 'Stay tight.'
      }]
    }));
    const overLimitSize = store.size;
    const overLimitCreate = await request(baseUrl, '/api/v1/workouts/import', { method: 'POST', headers: authHeaders, body: JSON.stringify(overLimitSchema4) });
    assert(overLimitCreate.status === 400 && overLimitCreate.body.error?.code === 'VALIDATION_ERROR' && store.size === overLimitSize, 'Over-limit schema-4 create must fail atomically before writes.');
    console.log('[PASS] Multi-block schema-4 document shapes and ordering are exact.');

    const validCreate = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(validWorkout)
      }
    );

    const beforeCreateCount = store.size;

    assert(
      validCreate.status === 201,
      'Valid creation payload should return 201.'
    );
    assert(
      validCreate.body.success === true,
      'Valid creation response should set success=true.'
    );
    assert(
      validCreate.body.status === 'created',
      'First valid request should return created.'
    );
    assert(
      validCreate.body.workoutStatus === 'Planned',
      'Created workout should be Planned.'
    );
    assert(
      validCreate.body.operations.total === 6,
      'Expected 1 workout + 1 exercise + 3 sets + 1 receipt.'
    );

    const createdWorkoutId = validCreate.body.workoutId;
    const createdWorkout = store.get(
      `users/${authorizedUid}/workouts/${createdWorkoutId}`
    );

    assert(
      createdWorkout?.planVersion === 1,
      'Created workout should have planVersion 1.'
    );
    assert(
      createdWorkout?.trainingLocationId ===
        'location-shellbourne',
      'Readiness location should be snapshotted.'
    );

    console.log(
      '[PASS] Valid creation request performs the atomic write.'
    );

    const beforeRetryCount = store.size;
    const idempotentRetry = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(validWorkout)
      }
    );

    assert(
      idempotentRetry.status === 200,
      'Identical retry should return 200.'
    );
    assert(
      idempotentRetry.body.status === 'already_created',
      'Identical retry should return already_created.'
    );
    assert(
      idempotentRetry.body.workoutId === createdWorkoutId,
      'Identical retry should return the same workout ID.'
    );
    assert(
      idempotentRetry.body.operations.total === 0,
      'Identical retry should perform no writes.'
    );
    assert(
      store.size === beforeRetryCount,
      'Identical retry should not change storage.'
    );

    console.log(
      '[PASS] Identical retry is idempotent through the route.'
    );

    const idempotencyConflict = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...validWorkout,
          workoutName: 'Different Route Test Workout'
        })
      }
    );

    assert(
      idempotencyConflict.status === 409,
      'Different payload with same ID should return 409.'
    );
    assert(
      idempotencyConflict.body.error?.code ===
        'IDEMPOTENCY_CONFLICT',
      'Different payload should return IDEMPOTENCY_CONFLICT.'
    );

    console.log(
      '[PASS] Route exposes idempotency conflicts correctly.'
    );

    store.set(
      `users/${authorizedUid}/workouts/existing-planned`,
      {
        workoutId: 'existing-planned',
        workoutDate: '2026-07-05',
        workoutStatus: 'Planned'
      }
    );

    const duplicateRisk = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...validWorkout,
          importRequestId: 'route_duplicate_001',
          workoutDate: '2026-07-05'
        })
      }
    );

    assert(
      duplicateRisk.status === 409,
      'Same-day Planned workout should return 409.'
    );
    assert(
      duplicateRisk.body.error?.code ===
        'DUPLICATE_RISK',
      'Same-day Planned workout should return DUPLICATE_RISK.'
    );
    assert(
      duplicateRisk.body.error?.details?.[0]
        ?.candidates?.includes('existing-planned'),
      'Duplicate response should identify existing workout.'
    );

    store.delete(
      `users/${authorizedUid}/workouts/existing-planned`
    );

    console.log(
      '[PASS] Route blocks same-day Planned workout duplicates.'
    );

    const beforeMalformedRevision = snapshotStore(store);
    const malformedRevision = await request(
      baseUrl,
      '/api/v1/workouts/workout-123/plan',
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          revisionRequestId: '',
          expectedPlanVersion: 0
        })
      }
    );

    assert(
      malformedRevision.status === 400,
      'Malformed revision envelope should return 400.'
    );
    assert(
      malformedRevision.body.error?.code ===
        'VALIDATION_ERROR',
      'Malformed revision envelope should return VALIDATION_ERROR.'
    );
    assert(snapshotStore(store) === beforeMalformedRevision, 'Malformed revision rejection must preserve the complete persisted state.');
    console.log(
      '[PASS] Malformed revision envelope is rejected.'
    );

    const beforeInvalidWorkoutIdRevision = snapshotStore(store);
    const invalidWorkoutIdRevision = await request(
      baseUrl,
      '/api/v1/workouts/invalid%20workout/plan',
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          revisionRequestId: 'route_revision_invalid_id',
          expectedPlanVersion: 1,
          workout: {
            ...validWorkout,
            importRequestId:
              'route_revision_invalid_id_payload'
          }
        })
      }
    );

    assert(
      invalidWorkoutIdRevision.status === 400,
      'Invalid workout ID should return 400.'
    );
    assert(
      invalidWorkoutIdRevision.body.error?.code ===
        'VALIDATION_ERROR',
      'Invalid workout ID should return VALIDATION_ERROR.'
    );
    assert(
      invalidWorkoutIdRevision.body.error?.details?.some(
        (detail: any) => detail.path === 'workoutId'
      ),
      'Invalid workout ID should return workoutId detail.'
    );
    assert(snapshotStore(store) === beforeInvalidWorkoutIdRevision, 'Invalid workout ID rejection must preserve the complete persisted state.');
    console.log(
      '[PASS] Invalid revision workout ID is rejected.'
    );

    const revisionWorkoutId = 'workout-123';
    const revisionWorkoutPath =
      `users/${authorizedUid}/workouts/${revisionWorkoutId}`;

    store.set(revisionWorkoutPath, {
      workoutId: revisionWorkoutId,
      workoutName: 'Original Route Workout',
      workoutDate: '2026-07-08',
      workoutType: 'Strength',
      workoutStatus: 'Planned',
      planVersion: 1,
      startedAt: null,
      completedAt: null,
      readinessId: 'readiness-001',
      trainingLocationId: 'location-shellbourne',
      trainingLocationNameSnapshot: 'Shellbourne',
      equipmentIdsSnapshot: ['barbell', 'bench'],
      loadCapabilitiesSnapshot: {},
      sessionRPE: null,
      howFeltPainIssues: '',
      workoutNotes: '',
      coachSummary: 'Original route plan.',
      warmupPlan: null,
      cooldownPlan: null,
      source: 'Custom GPT',
      schemaVersion: '3.0',
      createdAt: 'original-created-at',
      updatedAt: 'original-updated-at'
    });

    store.set(
      `${revisionWorkoutPath}/exercises/ex_EX0002_0`,
      {
        workoutExerciseId: 'ex_EX0002_0',
        exerciseId: 'EX0002',
        exerciseNameSnapshot: 'Cable Row'
      }
    );

    store.set(
      `${revisionWorkoutPath}/exercises/ex_EX0002_0/sets/set_1`,
      {
        setId: 'set_1',
        setNumber: 1,
        completionStatus: 'Pending'
      }
    );

    const replacementWorkout = {
      ...validWorkout,
      importRequestId: 'route_revision_payload_001',
      workoutName: 'Revised Route Workout',
      workoutDate: '2026-07-09'
    };

    const revisionBody = {
      revisionRequestId: 'route_revision_001',
      expectedPlanVersion: 1,
      workout: replacementWorkout
    };

    const schema4RevisionStoreSize = store.size;
    const schema4Revision = await request(
      baseUrl,
      `/api/v1/workouts/${schema4WorkoutId}/plan`,
      { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_revision_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_revision_payload_001', workoutDate: '2026-07-10' } }) }
    );
    assert(schema4Revision.status === 200 && schema4Revision.body.status === 'revised' && schema4Revision.body.planVersion === 2, 'Valid schema-4 revision should replace the Planned plan.');
    assert(schema4Revision.body.schemaVersion === '1.0' && schema4Revision.body.workoutSchemaVersion === '4.0', 'Schema-4 revision response must expose the compatible envelope and stored schema.');
    assertExactOperations(schema4Revision.body.operations, { workoutsUpdated: 1, blocksDeleted: 1, blocksCreated: 1, exercisesDeleted: 1, setsDeleted: 1, exercisesCreated: 1, setsCreated: 1, revisionReceiptsCreated: 1, total: 8 }, 'Schema-4 revision must expose exactly every required operation field and its independent value.');
    assert(store.size > schema4RevisionStoreSize && store.get(`${schema4WorkoutPath}/blocks/block_1`)?.protocol !== undefined, 'Schema-4 revision should persist the nested replacement hierarchy.');
    assert(!store.has(`${schema4WorkoutPath}/exercises/ex_EX0002_0`) && !store.has(`${schema4WorkoutPath}/exercises/ex_EX0002_0/sets/set_1`) && store.has(`${schema4WorkoutPath}/exercises/ex_1_1_EX0001/sets/set_1`), 'Schema-4 revision atomically replaces old exercises and sets with the nested replacement hierarchy.');
    const schema4RevisionRetrySize = store.size;
    const schema4RevisionRetrySnapshot = snapshotStore(store);
    const schema4RevisionRetry = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_revision_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_revision_payload_001', workoutDate: '2026-07-10' } }) });
    assert(schema4RevisionRetry.status === 200 && schema4RevisionRetry.body.status === 'already_revised' && schema4RevisionRetry.body.planVersion === 2 && store.size === schema4RevisionRetrySize && snapshotStore(store) === schema4RevisionRetrySnapshot, 'Identical schema-4 revision should be idempotent with no writes.');
    assert(schema4RevisionRetry.body.schemaVersion === '1.0' && schema4RevisionRetry.body.workoutSchemaVersion === '4.0', 'Idempotent schema-4 revision response must preserve envelope semantics.');
    assertExactOperations(schema4RevisionRetry.body.operations, { workoutsUpdated: 0, blocksDeleted: 0, blocksCreated: 0, exercisesDeleted: 0, setsDeleted: 0, exercisesCreated: 0, setsCreated: 0, revisionReceiptsCreated: 0, total: 0 }, 'Idempotent schema-4 revision must expose exactly every required zero operation field.');
    const beforeSchema4RevisionConflict = snapshotStore(store);
    const schema4RevisionConflict = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_revision_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_revision_payload_001', workoutDate: '2026-07-10', coachSummary: 'Changed revision prescription.' } }) });
    assert(schema4RevisionConflict.status === 409 && schema4RevisionConflict.body.error?.code === 'IDEMPOTENCY_CONFLICT' && snapshotStore(store) === beforeSchema4RevisionConflict, 'Changed schema-4 revision with reused request ID must conflict without writes.');
    const beforeStaleSchema4Revision = snapshotStore(store);
    const staleSchema4Revision = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_stale_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_stale_payload_001', workoutDate: '2026-07-10' } }) });
    assert(staleSchema4Revision.status === 409 && staleSchema4Revision.body.error?.code === 'PLAN_VERSION_CONFLICT' && snapshotStore(store) === beforeStaleSchema4Revision, 'Stale schema-4 expectedPlanVersion must reject without writes.');
    const revisedWorkout = store.get(schema4WorkoutPath)!;
    revisedWorkout.workoutStatus = 'In Progress';
    const beforeNonPlannedSchema4Revision = snapshotStore(store);
    const nonPlannedSchema4Revision = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_not_planned_001', expectedPlanVersion: 2, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_not_planned_payload_001', workoutDate: '2026-07-10' } }) });
    assert(nonPlannedSchema4Revision.status === 409 && nonPlannedSchema4Revision.body.error?.code === 'WORKOUT_NOT_PLANNED' && snapshotStore(store) === beforeNonPlannedSchema4Revision, 'Non-Planned schema-4 workout must reject without writes.');
    revisedWorkout.workoutStatus = 'Planned';
    const overLimitRevision: any = structuredClone(validSchema4Workout);
    overLimitRevision.importRequestId = 'route_schema4_revision_over_limit_payload_001';
    overLimitRevision.workoutDate = '2026-07-13';
    overLimitRevision.blocks = Array.from({ length: 100 }, (_, index) => ({ blockType: 'Straight', blockOrder: index + 1, exercises: [{ exerciseId: 'EX0001', exerciseName: 'Barbell Bench Press', exerciseOrderInBlock: 1, targetSets: 3, targetReps: '5', targetDurationSec: 0, targetLoadValue: 135, targetLoadUnit: 'lb', targetLoadType: 'Total Load', targetRPE: 7, coachingCues: 'Stay tight.' }] }));
    const beforeOverLimitRevision = snapshotStore(store);
    const overLimitRevisionResponse = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_over_limit_revision_001', expectedPlanVersion: 2, workout: overLimitRevision }) });
    assert(overLimitRevisionResponse.status === 400 && overLimitRevisionResponse.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeOverLimitRevision, 'Over-limit schema-4 revision must reject atomically without changing the hierarchy or planVersion.');
    const beforeSchema4To3 = snapshotStore(store);
    const schema4To3 = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_cross_4_to_3_001', expectedPlanVersion: 2, workout: replacementWorkout }) });
    assert(schema4To3.status === 409 && schema4To3.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeSchema4To3, 'Schema-3 replacement must not convert or mutate a stored schema-4 workout.');
    const beforeSchema3To4 = snapshotStore(store);
    const schema3To4 = await request(baseUrl, `/api/v1/workouts/${revisionWorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_cross_3_to_4_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_cross_3_to_4_payload_001', workoutDate: '2026-07-14' } }) });
    assert(schema3To4.status === 409 && schema3To4.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeSchema3To4, 'Schema-4 replacement must not convert or mutate a stored schema-3 workout.');

    const beforeMissingSchema4Revision = snapshotStore(store);
    const missingSchema4Revision = await request(baseUrl, '/api/v1/workouts/missing-schema4-workout/plan', { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_missing_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_missing_payload_001', workoutDate: '2026-07-14' } }) });
    assert(missingSchema4Revision.status === 404 && missingSchema4Revision.body.error?.code === 'WORKOUT_NOT_FOUND' && snapshotStore(store) === beforeMissingSchema4Revision, 'Missing schema-4 revision must preserve the complete persisted state.');

    const schema4DuplicatePath = `users/${authorizedUid}/workouts/schema4-duplicate-risk`;
    store.set(schema4DuplicatePath, { workoutId: 'schema4-duplicate-risk', workoutDate: '2026-07-15', workoutStatus: 'Planned', schemaVersion: '4.0' });
    const beforeSchema4DuplicateRevision = snapshotStore(store);
    const schema4DuplicateRevision = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_duplicate_001', expectedPlanVersion: 2, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_duplicate_payload_001', workoutDate: '2026-07-15' } }) });
    assert(schema4DuplicateRevision.status === 409 && schema4DuplicateRevision.body.error?.code === 'DUPLICATE_RISK' && snapshotStore(store) === beforeSchema4DuplicateRevision, 'Schema-4 duplicate-date rejection must preserve the complete persisted state.');
    store.delete(schema4DuplicatePath);

    const schema4LocationPath = `users/${authorizedUid}/trainingLocations/location-shellbourne`;
    const schema4Location = store.get(schema4LocationPath)!;
    store.delete(schema4LocationPath);
    const beforeSchema4InvalidLocationRevision = snapshotStore(store);
    const schema4InvalidLocationRevision = await request(baseUrl, `/api/v1/workouts/${schema4WorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema4_invalid_location_001', expectedPlanVersion: 2, workout: { ...validSchema4Workout, importRequestId: 'route_schema4_invalid_location_payload_001', workoutDate: '2026-07-18' } }) });
    assert(schema4InvalidLocationRevision.status === 400 && schema4InvalidLocationRevision.body.error?.code === 'LOCATION_INVALID' && snapshotStore(store) === beforeSchema4InvalidLocationRevision, 'Schema-4 location-resolution rejection must preserve the complete persisted state.');
    store.set(schema4LocationPath, schema4Location);

    const unknownSchemaWorkoutPath = `users/${authorizedUid}/workouts/unknown-schema-workout`;
    store.set(unknownSchemaWorkoutPath, { workoutId: 'unknown-schema-workout', workoutDate: '2026-07-17', workoutStatus: 'Planned', planVersion: 1 });
    const beforeUnknownLegacySchemaRevision = snapshotStore(store);
    const unknownLegacySchemaRevision = await request(baseUrl, '/api/v1/workouts/unknown-schema-workout/plan', { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_unknown_schema3_001', expectedPlanVersion: 1, workout: { ...replacementWorkout, importRequestId: 'route_unknown_schema3_payload_001' } }) });
    assert(unknownLegacySchemaRevision.status === 409 && unknownLegacySchemaRevision.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeUnknownLegacySchemaRevision, 'Legacy revision must reject a stored workout with no recognized schema identity without mutation.');
    const beforeUnknownSchema4Revision = snapshotStore(store);
    const unknownSchema4Revision = await request(baseUrl, '/api/v1/workouts/unknown-schema-workout/plan', { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_unknown_schema4_001', expectedPlanVersion: 1, workout: { ...validSchema4Workout, importRequestId: 'route_unknown_schema4_payload_001', workoutDate: '2026-07-17' } }) });
    assert(unknownSchema4Revision.status === 409 && unknownSchema4Revision.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeUnknownSchema4Revision, 'Schema-4 revision must reject a stored workout with no recognized schema identity without mutation.');
    store.set(unknownSchemaWorkoutPath, { ...store.get(unknownSchemaWorkoutPath), schemaVersion: '5.0' });
    const beforeUnsupportedLegacySchemaRevision = snapshotStore(store);
    const unsupportedLegacySchemaRevision = await request(baseUrl, '/api/v1/workouts/unknown-schema-workout/plan', { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_unsupported_schema3_001', expectedPlanVersion: 1, workout: { ...replacementWorkout, importRequestId: 'route_unsupported_schema3_payload_001' } }) });
    assert(unsupportedLegacySchemaRevision.status === 409 && unsupportedLegacySchemaRevision.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeUnsupportedLegacySchemaRevision, 'Legacy revision must reject an unsupported stored schema identity without mutation.');
    store.delete(unknownSchemaWorkoutPath);
    console.log('[PASS] Schema-4 revision atomically replaces the nested plan.');

    const validRevision = await request(
      baseUrl,
      `/api/v1/workouts/${revisionWorkoutId}/plan`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(revisionBody)
      }
    );

    assert(
      validRevision.status === 200,
      'Valid revision request should return 200.'
    );
    assert(
      validRevision.body.status === 'revised',
      'Valid revision request should return revised.'
    );
    assert(
      validRevision.body.previousPlanVersion === 1 &&
        validRevision.body.planVersion === 2,
      'Revision route should increment planVersion.'
    );
    assert(
      validRevision.body.operations.exercisesDeleted === 1 &&
        validRevision.body.operations.setsDeleted === 1 &&
        validRevision.body.operations.exercisesCreated === 1 &&
        validRevision.body.operations.setsCreated === 3 &&
        validRevision.body.operations.revisionReceiptsCreated === 1,
      'Revision route should expose exact operation counts.'
    );

    const schema3DuplicatePath = `users/${authorizedUid}/workouts/schema3-duplicate-risk`;
    store.set(schema3DuplicatePath, { workoutId: 'schema3-duplicate-risk', workoutDate: '2026-07-16', workoutStatus: 'Planned', schemaVersion: '3.0' });
    const beforeSchema3DuplicateRevision = snapshotStore(store);
    const schema3DuplicateRevision = await request(baseUrl, `/api/v1/workouts/${revisionWorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema3_duplicate_001', expectedPlanVersion: 2, workout: { ...replacementWorkout, importRequestId: 'route_schema3_duplicate_payload_001', workoutDate: '2026-07-16' } }) });
    assert(schema3DuplicateRevision.status === 409 && schema3DuplicateRevision.body.error?.code === 'DUPLICATE_RISK' && snapshotStore(store) === beforeSchema3DuplicateRevision, 'Schema-3 duplicate-date rejection must preserve the complete persisted state.');
    store.delete(schema3DuplicatePath);

    const overLimitSchema3Revision = {
      ...replacementWorkout,
      importRequestId: 'route_schema3_over_limit_payload_001',
      workoutDate: '2026-07-19',
      blocks: Array.from({ length: 167 }, (_, index) => ({
        blockType: 'Straight',
        blockOrder: index + 1,
        exercises: [{
          exerciseId: 'EX0001',
          exerciseName: 'Barbell Bench Press',
          exerciseOrderInBlock: 1,
          targetSets: 3,
          targetReps: 5,
          targetDurationSec: 0,
          targetLoadValue: 135,
          targetLoadUnit: 'lb',
          targetLoadType: 'Total Load',
          targetRPE: 7,
          recommendedRestSec: 150
        }]
      }))
    };
    const beforeOverLimitSchema3Revision = snapshotStore(store);
    const overLimitSchema3RevisionResponse = await request(baseUrl, `/api/v1/workouts/${revisionWorkoutId}/plan`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ revisionRequestId: 'route_schema3_over_limit_revision_001', expectedPlanVersion: 2, workout: overLimitSchema3Revision }) });
    assert(overLimitSchema3RevisionResponse.status === 400 && overLimitSchema3RevisionResponse.body.error?.code === 'VALIDATION_ERROR' && snapshotStore(store) === beforeOverLimitSchema3Revision, 'Over-limit schema-3 revision must preserve the complete persisted state.');

    const revisedRouteWorkout =
      store.get(revisionWorkoutPath);

    assert(
      revisedRouteWorkout?.workoutName ===
        'Revised Route Workout',
      'Revision route should replace workout metadata.'
    );
    assert(
      revisedRouteWorkout?.createdAt ===
        'original-created-at',
      'Revision route should preserve createdAt.'
    );
    assert(
      !store.has(
        `${revisionWorkoutPath}/exercises/ex_EX0002_0`
      ),
      'Revision route should delete old exercises.'
    );
    assert(
      store.has(
        `${revisionWorkoutPath}/exercises/ex_EX0001_0/sets/set_3`
      ),
      'Revision route should create replacement sets.'
    );

    console.log(
      '[PASS] Valid revision request atomically replaces the plan.'
    );

    const beforeIdempotentRevision = snapshotStore(store);
    const idempotentRevision = await request(
      baseUrl,
      `/api/v1/workouts/${revisionWorkoutId}/plan`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(revisionBody)
      }
    );

    assert(
      idempotentRevision.status === 200,
      'Identical revision retry should return 200.'
    );
    assert(
      idempotentRevision.body.status ===
        'already_revised',
      'Identical revision retry should be idempotent.'
    );
    assert(
      idempotentRevision.body.operations.total === 0,
      'Identical revision retry should perform no writes.'
    );
    assert(snapshotStore(store) === beforeIdempotentRevision, 'Idempotent schema-3 revision must preserve the complete persisted state.');

    console.log(
      '[PASS] Identical revision retry is idempotent through the route.'
    );

    const beforeRevisionIdConflict = snapshotStore(store);
    const revisionIdConflict = await request(
      baseUrl,
      `/api/v1/workouts/${revisionWorkoutId}/plan`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          ...revisionBody,
          workout: {
            ...replacementWorkout,
            workoutName: 'Different Route Revision'
          }
        })
      }
    );

    assert(
      revisionIdConflict.status === 409,
      'Changed revision payload should return 409.'
    );
    assert(
      revisionIdConflict.body.error?.code ===
        'IDEMPOTENCY_CONFLICT',
      'Changed revision payload should return IDEMPOTENCY_CONFLICT.'
    );
    assert(snapshotStore(store) === beforeRevisionIdConflict, 'Rejected schema-3 idempotency conflict must preserve the complete persisted state.');

    console.log(
      '[PASS] Route exposes revision idempotency conflicts.'
    );

    const beforeStaleRevision = snapshotStore(store);
    const staleRevision = await request(
      baseUrl,
      `/api/v1/workouts/${revisionWorkoutId}/plan`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          revisionRequestId: 'route_revision_stale',
          expectedPlanVersion: 1,
          workout: {
            ...replacementWorkout,
            importRequestId:
              'route_revision_stale_payload'
          }
        })
      }
    );

    assert(
      staleRevision.status === 409,
      'Stale revision should return 409.'
    );
    assert(
      staleRevision.body.error?.code ===
        'PLAN_VERSION_CONFLICT',
      'Stale revision should return PLAN_VERSION_CONFLICT.'
    );
    assert(snapshotStore(store) === beforeStaleRevision, 'Rejected schema-3 stale revision must preserve the complete persisted state.');

    console.log(
      '[PASS] Route rejects stale revision versions.'
    );

    store.set(revisionWorkoutPath, {
      ...store.get(revisionWorkoutPath),
      workoutStatus: 'In Progress',
      startedAt: 'started'
    });

    const beforeStartedRevision = snapshotStore(store);
    const startedRevision = await request(
      baseUrl,
      `/api/v1/workouts/${revisionWorkoutId}/plan`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          revisionRequestId: 'route_revision_started',
          expectedPlanVersion: 2,
          workout: {
            ...replacementWorkout,
            importRequestId:
              'route_revision_started_payload'
          }
        })
      }
    );

    assert(
      startedRevision.status === 409,
      'In Progress revision should return 409.'
    );
    assert(
      startedRevision.body.error?.code ===
        'WORKOUT_NOT_PLANNED',
      'In Progress revision should return WORKOUT_NOT_PLANNED.'
    );
    assert(snapshotStore(store) === beforeStartedRevision, 'Rejected non-Planned schema-3 revision must preserve the complete persisted state.');

    store.set(revisionWorkoutPath, {
      ...store.get(revisionWorkoutPath),
      workoutStatus: 'Planned',
      startedAt: null
    });

    console.log(
      '[PASS] Route blocks revision after workout start.'
    );

    const beforeMissingRevision = snapshotStore(store);
    const missingRevision = await request(
      baseUrl,
      '/api/v1/workouts/missing-workout/plan',
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          revisionRequestId: 'route_revision_missing',
          expectedPlanVersion: 1,
          workout: {
            ...replacementWorkout,
            importRequestId:
              'route_revision_missing_payload'
          }
        })
      }
    );

    assert(
      missingRevision.status === 404,
      'Missing workout revision should return 404.'
    );
    assert(
      missingRevision.body.error?.code ===
        'WORKOUT_NOT_FOUND',
      'Missing workout revision should return WORKOUT_NOT_FOUND.'
    );
    assert(snapshotStore(store) === beforeMissingRevision, 'Rejected missing schema-3 revision must preserve the complete persisted state.');

    console.log(
      '[PASS] Route returns stable missing-workout error.'
    );

    const wrongCreateMethod = await request(
      baseUrl,
      '/api/v1/workouts/import',
      {
        method: 'GET',
        headers: {
          authorization: `Bearer ${apiKey}`
        }
      }
    );

    assert(
      wrongCreateMethod.status === 405,
      'Wrong creation method should return 405.'
    );
    assert(
      wrongCreateMethod.body.error?.code ===
        'METHOD_NOT_ALLOWED',
      'Wrong creation method should return METHOD_NOT_ALLOWED.'
    );
    console.log('[PASS] Creation route enforces POST.');

    const wrongRevisionMethod = await request(
      baseUrl,
      '/api/v1/workouts/workout-123/plan',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({})
      }
    );

    assert(
      wrongRevisionMethod.status === 405,
      'Wrong revision method should return 405.'
    );
    console.log('[PASS] Revision route enforces PUT.');

    const existingGetAuth = await request(
      baseUrl,
      '/api/v1/exercise-library'
    );

    assert(
      existingGetAuth.status === 401,
      'Existing GET route should retain authentication.'
    );
    assert(
      existingGetAuth.body.error?.code ===
        'UNAUTHENTICATED',
      'Existing GET route should retain its auth error code.'
    );
    console.log(
      '[PASS] Existing GET route authentication remains unchanged.'
    );

    const existingGetWrongMethod = await request(
      baseUrl,
      '/api/v1/exercise-library',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({})
      }
    );

    assert(
      existingGetWrongMethod.status === 405,
      'Existing GET route should retain 405 behavior.'
    );
    assert(
      existingGetWrongMethod.body.error?.code ===
        'METHOD_NOT_ALLOWED',
      'Existing GET route should retain METHOD_NOT_ALLOWED.'
    );
    console.log(
      '[PASS] Existing GET route method handling remains unchanged.'
    );

    const notFound = await request(
      baseUrl,
      '/api/v1/does-not-exist',
      {
        headers: {
          authorization: `Bearer ${apiKey}`
        }
      }
    );

    assert(
      notFound.status === 404,
      'Unknown route should return 404.'
    );
    assert(
      notFound.body.error?.code === 'INVALID_REQUEST',
      'Unknown route should retain INVALID_REQUEST.'
    );
    console.log('[PASS] Fallback route remains unchanged.');

    console.log(
      'ALL WORKOUT WRITE ROUTE INTEGRATION TESTS PASSED.'
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
