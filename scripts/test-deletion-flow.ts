import { validateWorkoutImportPayloadCore } from '../shared/workoutImportValidation';
import {
  chunkForFirestore,
  executeGlobalTestWorkoutDeletion,
  executeTestWorkoutDeletion,
  isExplicitTestWorkout,
  type TestWorkoutDeletionAdapter
} from '../src/utils/testWorkoutAdmin';
import { createTestWorkoutExamplePayload } from '../src/utils/testWorkoutExample';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

class InMemoryDeletionAdapter implements TestWorkoutDeletionAdapter {
  parentPresent = true;
  marked = true;
  records = new Set<string>();
  deleteBatches: string[][] = [];
  parentDeleteCalls = 0;
  failBatchNumber: number | null = null;
  stickyRecordId: string | null = null;

  constructor(public workoutId: string, recordIds: string[]) {
    recordIds.forEach(recordId => this.records.add(recordId));
  }

  async isMarkedParent() { return this.parentPresent && this.marked; }
  async collectOwnedRecordIds() { return [...this.records]; }
  async deleteOwnedRecordBatch(recordIds: string[]) {
    assert(this.parentPresent, 'Owned records must be deleted while the marked parent still exists.');
    const batchNumber = this.deleteBatches.length + 1;
    this.deleteBatches.push([...recordIds]);
    if (this.failBatchNumber === batchNumber) {
      this.failBatchNumber = null;
      throw new Error(`Injected batch ${batchNumber} failure`);
    }
    for (const recordId of recordIds) {
      if (recordId !== this.stickyRecordId) this.records.delete(recordId);
    }
  }
  async deleteParent() { this.parentDeleteCalls += 1; this.parentPresent = false; }
  async parentExists() { return this.parentPresent; }
  async findReceiptIds() { return [...this.records].filter(recordId => recordId.startsWith('receipt/')); }
}

async function run() {
  console.log('=== TEST WORKOUT LOADER AND CLEANUP REGRESSION TESTS ===');

  const exactUiExample = JSON.parse(createTestWorkoutExamplePayload(new Date(2026, 6, 25, 12, 0, 0)));
  const exampleValidation = validateWorkoutImportPayloadCore(exactUiExample, [
    { exerciseId: 'EX0001', exerciseName: 'Barbell Back Squat', active: true }
  ]);
  assert(exampleValidation.valid, `The exact UI example must validate: ${JSON.stringify(exampleValidation.errors)}`);
  assert(exactUiExample.blocks[0].exercises[0].exerciseId === 'EX0001', 'The UI example must use canonical exercise ID EX0001.');
  assert(exactUiExample.blocks[0].exercises[0].exerciseName === 'Barbell Back Squat', 'The UI example must use the current canonical exercise name.');
  assert(!('schemaVersion' in exactUiExample), 'The UI example must not add unsupported top-level fields.');
  console.log('[PASS] The exact payload factory used by Load valid example passes the authoritative validator.');

  assert(isExplicitTestWorkout({ isTestWorkout: true }), 'Explicit true must be eligible.');
  for (const record of [
    {}, { isTestWorkout: false }, { isTestWorkout: null }, { isTestWorkout: 'true' },
    { source: 'Imported' }, { source: 'Custom GPT' }, { workoutName: 'TEST workout' },
    { workoutDate: '2026-07-25', workoutStatus: 'Planned' }
  ]) assert(!isExplicitTestWorkout(record), `Non-true record must not be eligible: ${JSON.stringify(record)}`);
  console.log('[PASS] Only strict isTestWorkout === true is eligible.');

  const receiptAdapter = new InMemoryDeletionAdapter('with-receipts', [
    'set/1', 'exercise/1', 'receipt/import-a', 'receipt/import-b'
  ]);
  const receiptResult = await executeTestWorkoutDeletion(receiptAdapter);
  assert(receiptResult.success, `Deletion with multiple receipts failed: ${receiptResult.error}`);
  assert(receiptAdapter.deleteBatches.flat().includes('receipt/import-a'), 'First matching receipt was omitted.');
  assert(receiptAdapter.deleteBatches.flat().includes('receipt/import-b'), 'Second matching receipt was omitted.');
  assert(receiptAdapter.parentDeleteCalls === 1, 'Parent should be deleted after owned records verify absent.');
  console.log('[PASS] All matching receipts and children are deleted while the parent exists.');

  const largeIds = Array.from({ length: 901 }, (_, index) => `set/${index}`);
  const largeAdapter = new InMemoryDeletionAdapter('large', largeIds);
  const largeResult = await executeTestWorkoutDeletion(largeAdapter);
  assert(largeResult.success, `Large deletion failed: ${largeResult.error}`);
  assert(largeAdapter.deleteBatches.length === 3, '901 owned records must use three bounded batches.');
  assert(largeAdapter.deleteBatches.every(batch => batch.length <= 450), 'A deletion batch exceeded the 450-write bound.');
  assert(largeResult.deletedDocuments === 902, 'Large deletion result must count owned records and parent.');
  console.log('[PASS] Deletions exceeding one batch are bounded, complete, and accurately counted.');

  const residualAdapter = new InMemoryDeletionAdapter('residual', ['set/1', 'exercise/1', 'receipt/import-a']);
  residualAdapter.stickyRecordId = 'set/1';
  const residualResult = await executeTestWorkoutDeletion(residualAdapter);
  assert(!residualResult.success, 'Residual owned records must produce failure.');
  assert(residualResult.error?.includes('owned record(s) remain'), 'Residual failure must be explicit.');
  assert(residualAdapter.parentPresent && residualAdapter.parentDeleteCalls === 0, 'Parent must remain when owned-record verification fails.');
  console.log('[PASS] Residual records prevent false success and preserve the parent.');

  const residualAttemptAdapter = new InMemoryDeletionAdapter('residual-attempt', [
    'attempt/running', 'block/1', 'receipt/import-attempt'
  ]);
  residualAttemptAdapter.stickyRecordId = 'attempt/running';
  const residualAttemptResult = await executeTestWorkoutDeletion(residualAttemptAdapter);
  assert(!residualAttemptResult.success, 'A residual protocol attempt must produce failure.');
  assert(residualAttemptResult.error?.includes('owned record(s) remain'), 'Residual attempt failure must be explicit.');
  assert(residualAttemptAdapter.parentPresent && residualAttemptAdapter.parentDeleteCalls === 0, 'Parent must remain when an attempt remains.');
  console.log('[PASS] Residual protocol attempts prevent false success and parent deletion.');

  const failedAttemptAdapter = new InMemoryDeletionAdapter('failed-attempt', ['attempt/paused']);
  failedAttemptAdapter.failBatchNumber = 1;
  const failedAttemptResult = await executeTestWorkoutDeletion(failedAttemptAdapter);
  assert(!failedAttemptResult.success, 'A failed protocol-attempt deletion batch must produce failure.');
  assert(failedAttemptResult.deletedDocuments === 0, 'A failed attempt batch must not report an uncommitted deletion.');
  assert(failedAttemptAdapter.parentPresent && failedAttemptAdapter.parentDeleteCalls === 0, 'Parent must remain after an attempt deletion failure.');
  console.log('[PASS] Failed protocol-attempt deletion never claims success or removes the parent.');

  const retryAdapter = new InMemoryDeletionAdapter('retry', Array.from({ length: 451 }, (_, index) => `set/${index}`));
  retryAdapter.failBatchNumber = 2;
  const partialResult = await executeTestWorkoutDeletion(retryAdapter);
  assert(!partialResult.success, 'Injected partial failure must be reported as failure.');
  assert(partialResult.deletedDocuments === 450, 'Partial result must report only the committed batch.');
  assert(retryAdapter.parentPresent, 'Partial failure must not delete the parent.');
  const retryResult = await executeTestWorkoutDeletion(retryAdapter);
  assert(retryResult.success, `Retry after partial cleanup must succeed: ${retryResult.error}`);
  assert(!retryAdapter.parentPresent && retryAdapter.records.size === 0, 'Retry must safely finish remaining cleanup.');
  console.log('[PASS] Partial batch failure is accurate and retry safely completes remaining cleanup.');

  const attempted: string[] = [];
  const globalResults = await executeGlobalTestWorkoutDeletion(['one', 'two', 'three'], async workoutId => {
    attempted.push(workoutId);
    if (workoutId === 'one') return { workoutId, success: false, deletedDocuments: 0, error: 'verification failed' };
    if (workoutId === 'two') throw new Error('unexpected adapter error');
    return { workoutId, success: true, deletedDocuments: 4 };
  });
  assert(attempted.join(',') === 'one,two,three', 'Global cleanup must continue through every workout.');
  assert(globalResults.length === 3 && globalResults.filter(result => !result.success).length === 2, 'Global results must retain per-workout failures.');
  assert(globalResults[2].success, 'A later workout must still succeed after earlier failures.');
  console.log('[PASS] Global cleanup continues and returns accurate per-workout outcomes.');

  const chunks = chunkForFirestore(Array.from({ length: 1001 }, (_, index) => index));
  assert(chunks.length === 3 && chunks.every(chunk => chunk.length <= 450), 'Generic chunk contract changed.');
  console.log('[PASS] The deletion chunk contract remains stable.');
  console.log('=== ALL TEST WORKOUT LOADER AND CLEANUP REGRESSIONS PASSED ===');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
