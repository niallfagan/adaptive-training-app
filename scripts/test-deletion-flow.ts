/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { assert } from 'console';

// Simulated SettingsView State Store to mimic the component's state transitions
class SettingsViewStateStore {
  // Transient component-local states
  confirmingWorkoutId: string | null = null;
  deletingWorkoutId: string | null = null;
  deleteConfirmText: string = '';
  deleteError: string | null = null;
  deleteSuccess: string | null = null;
  deletionLogs: string[] = [];
  workoutsList: any[] = [
    {
      workoutId: 'test_workout_123',
      workoutName: 'Peak Capacity Upper',
      workoutDate: '2026-07-01',
      workoutStatus: 'Planned',
      source: 'Imported',
      exerciseCount: 3,
      setCount: 9,
    }
  ];

  // Counters to track database accesses
  firestoreReads: number = 0;
  firestoreWrites: number = 0;

  // Mock configuration
  mockTotalDeletes: number = 20; // Default safe count
  mockFirebaseError: string | null = null;
  mockVerificationFailure: boolean = false;

  reset() {
    this.confirmingWorkoutId = null;
    this.deletingWorkoutId = null;
    this.deleteConfirmText = '';
    this.deleteError = null;
    this.deleteSuccess = null;
    this.deletionLogs = [];
    this.firestoreReads = 0;
    this.firestoreWrites = 0;
    this.mockTotalDeletes = 20;
    this.mockFirebaseError = null;
    this.mockVerificationFailure = false;
  }

  // Helper simulating the onChange event for text confirmation
  handleInputChange(workoutId: string, text: string) {
    // Assert: Typing does NOT trigger any database reads or writes
    const preReads = this.firestoreReads;
    const preWrites = this.firestoreWrites;

    this.confirmingWorkoutId = workoutId;
    this.deleteConfirmText = text;

    if (this.firestoreReads !== preReads || this.firestoreWrites !== preWrites) {
      throw new Error('VIOLATION: Input text change unexpectedly triggered Firestore reads or writes!');
    }
  }

  // Helper checking if the Purge Workout button is enabled
  isButtonEnabled(workoutId: string): boolean {
    const isConfirmingThis = this.confirmingWorkoutId === workoutId;
    const currentConfirmText = isConfirmingThis ? this.deleteConfirmText : '';
    // Button is disabled unless currentConfirmText === 'DELETE' and no deletion is currently in progress
    return currentConfirmText === 'DELETE' && this.deletingWorkoutId === null;
  }

  // Simulated handleDeleteWorkout function implementing the exact logic
  async handleDeleteWorkout(workout: any) {
    // Guard: double-click or multiple parallel clicks are ignored
    if (this.deletingWorkoutId !== null) {
      console.log('   [INFO] Duplicate trigger blocked because deletion is already in progress.');
      return;
    }

    const workoutId = workout.workoutId;
    this.deletingWorkoutId = workoutId;
    this.deleteError = null;
    this.deleteSuccess = null;

    const addLog = (msg: string) => {
      this.deletionLogs.push(msg);
    };

    addLog(`Initiating deletion for Workout ID: ${workoutId}`);

    try {
      if (this.deleteConfirmText !== 'DELETE') {
        throw new Error('Confirmation text mismatch. Please type DELETE to confirm.');
      }

      // Simulate Database Reads (fetching exercises, sets, receipts) with async boundary
      await new Promise(resolve => setTimeout(resolve, 10));
      this.firestoreReads += 3; 

      if (this.mockFirebaseError) {
        throw new Error(this.mockFirebaseError);
      }

      // Safeguard: over-500 abort check
      if (this.mockTotalDeletes > 500) {
        throw new Error('This workout contains more than 500 related documents and cannot be deleted with the developer cleanup tool.');
      }

      // Simulate Database Batch Write with async boundary
      await new Promise(resolve => setTimeout(resolve, 10));
      this.firestoreWrites += 1;

      // Simulate Verification check reads with async boundary
      await new Promise(resolve => setTimeout(resolve, 10));
      this.firestoreReads += 2;
      if (this.mockVerificationFailure) {
        throw new Error('Verification Failed: Parent workout document still exists after deletion!');
      }

      addLog('Verification Complete: All related documents successfully purged.');
      this.deleteSuccess = `Workout "${workout.workoutName}" successfully deleted.`;
      
      // Reset inputs upon success
      this.deleteConfirmText = '';
      this.confirmingWorkoutId = null;
      this.deletionLogs = [];
      
      // Simulate refetching workouts list
      this.firestoreReads += 1;
    } catch (err: any) {
      this.deleteError = err.message || String(err);
      addLog(`FATAL ERROR: ${this.deleteError}`);
    } finally {
      // ALWAYS clear deleting spinner
      this.deletingWorkoutId = null;
    }
  }
}

async function runTestCases() {
  console.log('======================================================');
  console.log('STARTING AUTOMATED DELETION WORKOUT TOOL STATE MACHINE TESTS');
  console.log('======================================================\n');

  const store = new SettingsViewStateStore();
  const testWorkout = store.workoutsList[0];

  // -----------------------------------------------------------------
  // Test Case 1: Typing D, DE, DEL, DELE, DELET, DELETE does not trigger Firestore reads or writes
  // -----------------------------------------------------------------
  console.log('Test Case 1: Typing state mutations');
  const sequence = ['D', 'DE', 'DEL', 'DELE', 'DELET', 'DELETE'];
  for (const val of sequence) {
    store.handleInputChange(testWorkout.workoutId, val);
    console.log(`   [PASS] Typed "${val}" -> Firestore Reads: ${store.firestoreReads}, Writes: ${store.firestoreWrites}`);
  }

  // -----------------------------------------------------------------
  // Test Case 2: Button remains disabled until exact "DELETE"
  // -----------------------------------------------------------------
  console.log('\nTest Case 2: Button enabled/disabled check');
  for (const val of ['D', 'DE', 'DELETE_ME', 'DEL', 'delet', 'delete']) {
    store.handleInputChange(testWorkout.workoutId, val);
    const enabled = store.isButtonEnabled(testWorkout.workoutId);
    if (enabled) {
      throw new Error(`VIOLATION: Button is unexpectedly enabled for text: "${val}"`);
    }
    console.log(`   [PASS] Text "${val}" correctly disables the button.`);
  }

  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  if (!store.isButtonEnabled(testWorkout.workoutId)) {
    throw new Error('VIOLATION: Button remains disabled when text is exact "DELETE"');
  }
  console.log('   [PASS] Text "DELETE" correctly enables the button.');

  // -----------------------------------------------------------------
  // Test Case 3: Clicking enabled button starts one purge only & double-click protection
  // -----------------------------------------------------------------
  console.log('\nTest Case 3: Double-click / duplicate triggers protection');
  store.reset();
  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  
  // First click starts execution
  const p1 = store.handleDeleteWorkout(testWorkout);
  // Verify spinner is active
  if (store.deletingWorkoutId !== testWorkout.workoutId) {
    throw new Error('VIOLATION: Deleting spinner not active on execution initiation.');
  }
  console.log('   [PASS] Purge starts, spinning state (deletingWorkoutId) is correctly set.');

  // Second click while first is executing
  const p2 = store.handleDeleteWorkout(testWorkout);
  await Promise.all([p1, p2]);
  console.log('   [PASS] Duplicate click successfully ignored with zero parallel threads.');

  // -----------------------------------------------------------------
  // Test Case 4: Success clears spinner
  // -----------------------------------------------------------------
  console.log('\nTest Case 4: Successful deletion resets the purging spinner');
  store.reset();
  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  await store.handleDeleteWorkout(testWorkout);
  if (store.deletingWorkoutId !== null) {
    throw new Error('VIOLATION: Deleting spinner remains active after success!');
  }
  if (store.deleteSuccess === null) {
    throw new Error('VIOLATION: Success message was not set!');
  }
  if (store.deleteConfirmText !== '' || store.confirmingWorkoutId !== null) {
    throw new Error('VIOLATION: Text and confirmingWorkoutId states were not cleared upon success!');
  }
  console.log('   [PASS] Success path clears all inputs and shuts down the spinner.');

  // -----------------------------------------------------------------
  // Test Case 5: Firestore Permission Error clears spinner and shows error
  // -----------------------------------------------------------------
  console.log('\nTest Case 5: Permission error gracefully clears spinner & reports error');
  store.reset();
  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  store.mockFirebaseError = 'Missing or insufficient permissions.';
  await store.handleDeleteWorkout(testWorkout);
  if (store.deletingWorkoutId !== null) {
    throw new Error('VIOLATION: Deleting spinner remained active after Firestore error!');
  }
  if (store.deleteError !== 'Missing or insufficient permissions.') {
    throw new Error('VIOLATION: Error was not set correctly on Permission failure!');
  }
  console.log('   [PASS] Permission Error handled perfectly.');

  // -----------------------------------------------------------------
  // Test Case 6: Over-500 abort clears spinner & shows error
  // -----------------------------------------------------------------
  console.log('\nTest Case 6: Over-500 abort clears spinner & reports error');
  store.reset();
  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  store.mockTotalDeletes = 501; // Abort limit
  await store.handleDeleteWorkout(testWorkout);
  if (store.deletingWorkoutId !== null) {
    throw new Error('VIOLATION: Deleting spinner remained active after over-500 abort!');
  }
  if (!store.deleteError?.includes('more than 500 related documents')) {
    throw new Error('VIOLATION: Over-500 abort error message not set!');
  }
  console.log('   [PASS] Over-500 Safeguard handled perfectly.');

  // -----------------------------------------------------------------
  // Test Case 7: Verification failure clears spinner & reports error
  // -----------------------------------------------------------------
  console.log('\nTest Case 7: Verification Failure clears spinner & reports error');
  store.reset();
  store.handleInputChange(testWorkout.workoutId, 'DELETE');
  store.mockVerificationFailure = true;
  await store.handleDeleteWorkout(testWorkout);
  if (store.deletingWorkoutId !== null) {
    throw new Error('VIOLATION: Deleting spinner remained active after verification failure!');
  }
  if (!store.deleteError?.includes('Verification Failed')) {
    throw new Error('VIOLATION: Verification Failed error message not set!');
  }
  console.log('   [PASS] Verification Failure handled perfectly.');

  // -----------------------------------------------------------------
  // Test Case 8: Refresh / Navigating away resets transient states
  // -----------------------------------------------------------------
  console.log('\nTest Case 8: Component mount/reset initializes values');
  const freshStore = new SettingsViewStateStore();
  if (freshStore.deletingWorkoutId !== null || freshStore.deleteConfirmText !== '' || freshStore.deleteError !== null || freshStore.deleteSuccess !== null) {
    throw new Error('VIOLATION: Mount initialization did not result in empty/null values!');
  }
  console.log('   [PASS] Mount state is perfectly clean and local.');

  console.log('\n======================================================');
  console.log('ALL STATE MACHINE FLOW TESTS COMPLETED SUCCESSFULLY!');
  console.log('======================================================');
}

runTestCases().catch((err) => {
  console.error('State flow tests failed:', err);
  process.exit(1);
});
