import {
  WorkoutImportValidationService
} from '../functions/src/workoutImportValidationService';

type StoredDocument = Record<string, unknown>;

class MockQuery {
  constructor(
    private readonly documents: Map<string, StoredDocument>
  ) {}

  where(
    field: string,
    operator: string,
    value: unknown
  ) {
    if (operator !== '==') {
      throw new Error(`Unsupported mock operator: ${operator}`);
    }

    const filtered = new Map<string, StoredDocument>();

    for (const [id, document] of this.documents.entries()) {
      if (document[field] === value) {
        filtered.set(id, document);
      }
    }

    return new MockQuery(filtered);
  }

  async get() {
    const docs = Array.from(this.documents.entries()).map(
      ([id, document]) => ({
        id,
        data: () => document
      })
    );

    return {
      empty: docs.length === 0,
      docs
    };
  }
}

class MockCollection {
  constructor(
    private readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  doc(id: string) {
    return new MockDocument(`${this.path}/${id}`, this.store);
  }

  where(
    field: string,
    operator: string,
    value: unknown
  ) {
    return new MockQuery(this.directDocuments()).where(
      field,
      operator,
      value
    );
  }

  private directDocuments(): Map<string, StoredDocument> {
    const result = new Map<string, StoredDocument>();
    const prefix = `${this.path}/`;

    for (const [path, document] of this.store.entries()) {
      if (!path.startsWith(prefix)) {
        continue;
      }

      const remainder = path.slice(prefix.length);
      if (!remainder.includes('/')) {
        result.set(remainder, document);
      }
    }

    return result;
  }
}

class MockDocument {
  constructor(
    private readonly path: string,
    private readonly store: Map<string, StoredDocument>
  ) {}

  collection(name: string) {
    return new MockCollection(
      `${this.path}/${name}`,
      this.store
    );
  }
}

class MockFirestore {
  constructor(
    private readonly store: Map<string, StoredDocument>
  ) {}

  collection(name: string) {
    return new MockCollection(name, this.store);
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

const userId = 'authorized-user';
const store = new Map<string, StoredDocument>([
  [
    `users/${userId}/exercises/EX0001`,
    {
      exerciseId: 'EX0001',
      exerciseName: 'Barbell Bench Press',
      active: true
    }
  ],
  [
    `users/${userId}/exercises/EX0002`,
    {
      exerciseId: 'EX0002',
      exerciseName: 'Cable Row',
      active: true
    }
  ],
  [
    `users/${userId}/exercises/EX9998`,
    {
      exerciseId: 'EX9998',
      exerciseName: 'Inactive Exercise',
      active: false
    }
  ]
]);

const validPayload = {
  importRequestId: 'server_validation_001',
  workoutName: 'Server Validation Workout',
  workoutDate: '2026-07-04',
  workoutType: 'Strength',
  coachSummary: 'Test server validation adapter.',
  warmupPlan: 'General movement plus progressive ramp-up sets.',
  cooldownPlan: 'Easy breathing and light mobility.',
  readinessId: null,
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

async function run() {
  console.log(
    '=== SERVER WORKOUT IMPORT VALIDATION SERVICE TESTS ==='
  );

  const db = new MockFirestore(store);
  const service = new WorkoutImportValidationService(db);

  const validResult = await service.validate(
    userId,
    validPayload
  );

  assert(validResult.valid, 'Valid payload should pass.');
  assert(
    validResult.mappedPlan?.kind === 'schema3' &&
      validResult.mappedPlan.payload.exercises[0].exerciseId ===
      'EX0001',
    'Active canonical exercise should resolve.'
  );
  assert(
    validResult.stats?.totalOperations === 6,
    'Expected 1 workout + 1 exercise + 3 sets + 1 receipt.'
  );

  console.log(
    '[PASS] Server adapter validates and maps a valid payload.'
  );

  const schema4Result = await service.validate(userId, {
    ...validPayload,
    importRequestId: 'server_schema4_001',
    blocks: [
      {
        blockType: 'Straight',
        blockOrder: 1,
        protocol: { kind: 'FixedRounds', rounds: 3, timeCapSec: null },
        exercises: [
          {
            exerciseId: 'EX0001',
            exerciseName: 'Barbell Bench Press',
            exerciseOrderInBlock: 1,
            targetSets: 1,
            targetReps: '5',
            targetDurationSec: 0,
            targetLoadValue: 135,
            targetLoadUnit: 'lb',
            targetLoadType: 'Total Load',
            targetRPE: 7,
            coachingCues: 'Keep your upper back tight.',
            setProtocols: [{ setNumber: 1, protocol: { kind: 'Cluster', segmentReps: [3, 2], recoverySec: 15 } }]
          }
        ]
      }
    ]
  });
  assert(schema4Result.valid && schema4Result.mappedPlan.kind === 'schema4', 'Valid schema-4 input should produce a schema-4 mapped plan.');
  assert(schema4Result.valid && schema4Result.mappedPlan.blocks[0].protocol?.kind === 'FixedRounds' && schema4Result.mappedPlan.blocks[0].exercises[0].coachingCues === 'Keep your upper back tight.' && schema4Result.mappedPlan.blocks[0].exercises[0].setPrescriptions[0].protocol.kind === 'Cluster', 'Schema-4 service validation should retain nested protocol prescriptions.');
  console.log('[PASS] Server adapter returns a nested schema-4 mapped plan.');

  const invalidSchema4Result = await service.validate(userId, {
    ...validPayload,
    importRequestId: 'server_schema4_invalid_001',
    blocks: [{ protocol: { kind: 'AMRAP', durationSec: 60 }, exercises: [{}] }]
  });
  assert(!invalidSchema4Result.valid && invalidSchema4Result.errors.length > 0, 'Invalid schema-4 input should remain a validation error rather than a persistence-boundary response.');
  console.log('[PASS] Invalid schema-4 input returns validation errors.');

  const mismatchResult = await service.validate(userId, {
    ...validPayload,
    importRequestId: 'server_validation_002',
    blocks: [
      {
        ...validPayload.blocks[0],
        exercises: [
          {
            ...validPayload.blocks[0].exercises[0],
            exerciseName: 'Cable Row'
          }
        ]
      }
    ]
  });

  assert(
    !mismatchResult.valid,
    'Canonical ID/name mismatch should fail.'
  );

  console.log(
    '[PASS] Exact canonical ID/name pairing is enforced.'
  );

  const inactiveResult = await service.validate(userId, {
    ...validPayload,
    importRequestId: 'server_validation_003',
    blocks: [
      {
        ...validPayload.blocks[0],
        exercises: [
          {
            ...validPayload.blocks[0].exercises[0],
            exerciseId: 'EX9998',
            exerciseName: 'Inactive Exercise'
          }
        ]
      }
    ]
  });

  assert(
    !inactiveResult.valid,
    'Inactive exercise should not be available.'
  );

  console.log(
    '[PASS] Inactive exercises are excluded from the server catalogue.'
  );

  const wrongUserResult = await service.validate(
    'different-user',
    validPayload
  );

  assert(
    !wrongUserResult.valid,
    'Another user should not inherit the authorized user catalogue.'
  );

  console.log(
    '[PASS] Exercise catalogue remains user-scoped.'
  );

  let missingUserRejected = false;

  try {
    await service.validate('', validPayload);
  } catch (error) {
    missingUserRejected =
      error instanceof Error &&
      error.message.includes('Authorized user ID');
  }

  assert(
    missingUserRejected,
    'Missing authorized user ID should be rejected.'
  );

  console.log(
    '[PASS] Missing authorized user ID is rejected.'
  );

  console.log(
    'ALL SERVER VALIDATION SERVICE TESTS PASSED.'
  );
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});
