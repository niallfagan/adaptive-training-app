/**
 * Regression checks for explicit test-workout eligibility and Firestore-safe
 * deletion chunk planning. Firestore behavior is covered by run-rules-tests.ts.
 */
import {
  DELETE_ALL_TEST_WORKOUTS_PHRASE,
  chunkForFirestore,
  isExplicitTestWorkout
} from '../src/utils/testWorkoutAdmin';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

console.log('=== TEST WORKOUT CLEANUP REGRESSION TESTS ===');

assert(isExplicitTestWorkout({ isTestWorkout: true }), 'Explicit true must be eligible.');
for (const record of [
  {},
  { isTestWorkout: false },
  { isTestWorkout: null },
  { isTestWorkout: 'true' },
  { source: 'Imported' },
  { source: 'Custom GPT' },
  { workoutName: 'TEST workout' },
  { workoutDate: '2026-07-25', workoutStatus: 'Planned' }
]) {
  assert(!isExplicitTestWorkout(record), `Non-true record must not be eligible: ${JSON.stringify(record)}`);
}
console.log('[PASS] Only strict isTestWorkout === true is eligible.');

const operations = Array.from({ length: 1001 }, (_, index) => index);
const chunks = chunkForFirestore(operations);
assert(chunks.length === 3, '1,001 writes must be split into three chunks.');
assert(chunks.every(chunk => chunk.length <= 450), 'Every cleanup chunk must remain under the configured safety limit.');
assert(chunks.flat().every((value, index) => value === operations[index]), 'Chunking must preserve every operation in order.');
console.log('[PASS] Large purges are split without dropping or reordering operations.');

assert(DELETE_ALL_TEST_WORKOUTS_PHRASE === 'DELETE ALL TEST WORKOUTS', 'Bulk confirmation phrase changed unexpectedly.');
console.log('[PASS] Global purge confirmation phrase is deterministic.');
console.log('=== ALL TEST WORKOUT CLEANUP REGRESSIONS PASSED ===');
