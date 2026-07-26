import { readFileSync } from 'node:fs';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const source = readFileSync(new URL('../src/components/TestWorkoutAdmin.tsx', import.meta.url), 'utf8');

assert(source.includes('data-testid={`preview-delete-test-workout-${workout.workoutId}`}'), 'Individual deletion must begin with a stable preview action.');
assert(source.includes('data-testid={`delete-test-workout-confirmation-${workout.workoutId}`}'), 'Individual deletion must render an intervening confirmation panel.');
assert(source.includes('data-testid={`confirm-delete-test-workout-${workout.workoutId}`}'), 'Individual deletion must expose a stable second confirmation action.');
assert(source.includes('Yes, permanently delete'), 'The individual destructive label changed unexpectedly.');
assert(source.includes('data-testid={`cancel-delete-test-workout-${workout.workoutId}`} onClick={() => setDeleteTarget(null)}'), 'Individual cancellation must only close its confirmation state.');
assert(source.includes('if (!auth.currentUser || deleteTarget !== workout.workoutId || loading) return;'), 'Individual writes must be gated by selected confirmation state and loading state.');

assert(source.includes('data-testid="preview-delete-all-test-workouts"'), 'Global deletion must begin with a stable preview action.');
assert(source.includes('data-testid="delete-all-test-workouts-preview"'), 'Global deletion must render its preview before confirmation.');
assert(source.includes('data-testid="confirm-delete-all-test-workouts"'), 'Global deletion must expose a stable second confirmation action.');
assert(source.includes('Yes, delete all test workouts'), 'The global destructive label changed unexpectedly.');
assert(source.includes('data-testid="cancel-delete-all-test-workouts" onClick={() => setBulkPreview(false)}'), 'Global cancellation must only close its preview state.');
assert(source.includes('if (!auth.currentUser || !bulkPreview || loading || workouts.length === 0) return;'), 'Global writes must be gated by preview, loading, and eligible-workout state.');
assert(source.includes('disabled={loading || workouts.length === 0}'), 'Global destructive actions must remain disabled while loading or empty.');

for (const field of ['workouts.length', 'item.workoutName', 'item.workoutDate', 'item.workoutStatus']) {
  assert(source.includes(field), `Global preview must retain ${field}.`);
}

assert(!source.includes('DELETE ALL TEST WORKOUTS'), 'The global typed phrase must be removed.');
assert(!source.includes('deletePhrase') && !source.includes('bulkPhrase'), 'Typed confirmation state must be removed.');

console.log('[PASS] Individual and global deletion require explicit second actions with cancellation-only exits.');
console.log('[PASS] Global preview details, stable test IDs, and loading/empty safeguards remain present.');
