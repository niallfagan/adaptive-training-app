import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { ProtocolRuntimeService, type ProtocolCommandInput, type ProtocolOwnerInput } from '../functions/src/protocolRuntimeService';
import { CoachingContextService } from '../functions/src/coachingContextService';

async function main() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_HOST is required.');
  const app = initializeApp({ projectId: 'demo-strength-ai-protocol-runtime' }, `protocol-runtime-${Date.now()}`);
  const db = getFirestore(app);
  const userId = 'protocol-runtime-user';
  const workoutId = 'protocol_runtime_workout';
  const workoutRef = db.doc(`users/${userId}/workouts/${workoutId}`);
  const batch = db.batch();
  batch.set(workoutRef, { workoutId, schemaVersion: '4.0', workoutStatus: 'Planned', activeProtocolClaim: null, protocolClaimGeneration: 0 });

  const addBlock = (blockId: string, protocol: Record<string, unknown> | null, exerciseCount = 1) => {
    const blockRef = workoutRef.collection('blocks').doc(blockId);
    batch.set(blockRef, { blockId, blockOrder: Number(blockId.replace(/\D/g, '')) || 1, blockType: exerciseCount === 1 ? 'Straight' : 'Superset', protocol, lifecycleState: protocol ? 'NotStarted' : 'Resolved', currentAttemptId: null, result: null });
    for (let order = 1; order <= exerciseCount; order++) batch.set(blockRef.collection('exercises').doc(`exercise_${order}`), { workoutExerciseId: `exercise_${order}`, exerciseOrderInBlock: order, targetLoadUnit: order === 1 ? 'kg' : null, exerciseNotes: '' });
    return blockRef;
  };

  addBlock('block_1', { kind: 'RepeatingInterval', intervalSec: 30, intervalCount: 1, sequenceMode: 'FullBlock' });
  addBlock('block_2', { kind: 'RepeatingInterval', intervalSec: 30, intervalCount: 1, sequenceMode: 'FullBlock' });
  addBlock('block_3', { kind: 'FixedRounds', rounds: 3, timeCapSec: null }, 2);
  addBlock('block_4', { kind: 'Ladder', timeCapSec: null, steps: [{ targets: [{ exerciseOrderInBlock: 1, targetReps: 2 }] }, { targets: [{ exerciseOrderInBlock: 2, targetReps: 4 }] }] }, 2);
  addBlock('block_5', { kind: 'Chipper', timeCapSec: null }, 2);
  addBlock('block_6', { kind: 'ForTime', targetRounds: 2, timeCapSec: 60 }, 2);
  addBlock('block_7', { kind: 'AMRAP', durationSec: 1 }, 2);
  addBlock('block_9', { kind: 'FixedRounds', rounds: 3, timeCapSec: null }, 2);
  addBlock('block_10', { kind: 'RepeatingInterval', intervalSec: 1, intervalCount: 10, sequenceMode: 'FullBlock' });
  addBlock('block_11', { kind: 'WorkRecovery', workSec: 10, recoverySec: 5, rounds: 3, includeFinalRecovery: false, sequenceMode: 'FullBlock' });
  addBlock('block_12', { kind: 'FixedRounds', rounds: 3, timeCapSec: null }, 2);
  addBlock('block_13', { kind: 'FixedRounds', rounds: 3, timeCapSec: null }, 2);
  addBlock('block_14', { kind: 'FixedRounds', rounds: 2, timeCapSec: null }, 2);
  addBlock('block_15', { kind: 'AMRAP', durationSec: 60 }, 2);
  const setBlock = addBlock('block_8', null);
  batch.set(setBlock.collection('exercises').doc('exercise_1').collection('sets').doc('set_1'), { setId: 'set_1', setNumber: 1, protocol: { kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 1 }, lifecycleState: 'NotStarted', currentAttemptId: null, result: null, unitStatus: 'Unrecorded' });
  batch.set(setBlock.collection('exercises').doc('exercise_1').collection('sets').doc('set_2'), { setId: 'set_2', setNumber: 2, protocol: { kind: 'RestPause', initialReps: 8, miniSetReps: [3, 3], recoverySec: 1 }, lifecycleState: 'NotStarted', currentAttemptId: null, result: null, unitStatus: 'Unrecorded' });
  await batch.commit();

  const service = new ProtocolRuntimeService(db);
  await service.startWorkout(userId, workoutId);
  const blockOwner = (blockId: string): ProtocolOwnerInput => ({ scope: 'Block', blockId });
  const setOwner = (setId: string): ProtocolOwnerInput => ({ scope: 'Set', blockId: 'block_8', exerciseId: 'exercise_1', setId });
  const ownerRef = (owner: ProtocolOwnerInput): DocumentReference => owner.scope === 'Block'
    ? workoutRef.collection('blocks').doc(owner.blockId)
    : workoutRef.collection('blocks').doc(owner.blockId).collection('exercises').doc(owner.exerciseId!).collection('sets').doc(owner.setId!);
  const command = async (owner: ProtocolOwnerInput, input: Omit<ProtocolCommandInput, 'workoutId' | 'owner' | 'expectedAttemptId'>) => {
    const snapshot = await ownerRef(owner).get();
    return service.command(userId, { workoutId, owner, expectedAttemptId: input.command === 'start' ? undefined : snapshot.data()?.currentAttemptId, ...input });
  };
  const forceElapsed = async (owner: ProtocolOwnerInput, elapsedMs: number) => {
    const snapshot = await ownerRef(owner).get();
    const attemptId = snapshot.data()?.currentAttemptId;
    await workoutRef.collection('protocolAttempts').doc(attemptId).update({ startedAtMs: Date.now() - elapsedMs, phaseStartedAtMs: Date.now() - elapsedMs });
  };

  // Concurrent clock ownership and a truthful paused automatic early partial.
  const starts = await Promise.allSettled([
    command(blockOwner('block_1'), { command: 'start' }),
    command(blockOwner('block_2'), { command: 'start' }),
  ]);
  assert.equal(starts.filter(result => result.status === 'fulfilled').length, 1);
  const activeBlock = starts[0].status === 'fulfilled' ? 'block_1' : 'block_2';
  const waitingBlock = activeBlock === 'block_1' ? 'block_2' : 'block_1';
  await command(blockOwner(activeBlock), { command: 'pause' });
  await assert.rejects(command(blockOwner(activeBlock), { command: 'resolve_as_prescribed' }), /legitimate terminal condition/i);
  const automaticPartial = await command(blockOwner(activeBlock), { command: 'finish_early' });
  assert.equal(automaticPartial.result?.category, 'EarlyPartial');
  assert.equal(automaticPartial.result?.boundary?.phase, 'Work');

  // Cancel/reset/restart and natural expiry preserve the terminal phase.
  await command(blockOwner(waitingBlock), { command: 'start' });
  await command(blockOwner(waitingBlock), { command: 'cancel' });
  await workoutRef.collection('blocks').doc(waitingBlock).update({ protocol: { kind: 'RepeatingInterval', intervalSec: 1, intervalCount: 1, sequenceMode: 'FullBlock' } });
  await command(blockOwner(waitingBlock), { command: 'start' });
  await forceElapsed(blockOwner(waitingBlock), 1_100);
  const automaticComplete = await command(blockOwner(waitingBlock), { command: 'resolve_as_prescribed' });
  assert.equal(automaticComplete.result?.category, 'AsPrescribed');
  assert.equal(automaticComplete.result?.boundary?.phase, 'Work');
  assert.equal(automaticComplete.result?.boundary?.position, 1);
  assert.deepEqual(automaticComplete.result?.unitResults, []);
  const notedAutomatic = await command(blockOwner(waitingBlock), { command: 'record_note', note: 'Optional protocol note.' });
  assert.equal(notedAutomatic.result?.note, 'Optional protocol note.');

  // Fixed rounds record subordinate outcomes; paused finish is always EarlyPartial.
  const fixed = blockOwner('block_3');
  await command(fixed, { command: 'start' });
  await command(fixed, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 10, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  await command(fixed, { command: 'pause' });
  const fixedPartial = await command(fixed, { command: 'finish_early' });
  assert.equal(fixedPartial.result?.category, 'EarlyPartial');
  assert.deepEqual(fixedPartial.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Unrecorded', 'Unrecorded']);
  await command(fixed, { command: 'record_unit', manualPosition: 1, unitStatus: 'Missed' });
  assert.equal((await ownerRef(fixed).get()).data()?.result.unitResults[0].status, 'Missed');

  // Ladder and Chipper validate prescribed positions and exercise ownership.
  const ladder = blockOwner('block_4');
  await command(ladder, { command: 'start' });
  await command(ladder, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2, actualLoadValue: 20, actualLoadUnit: 'kg' }] });
  await command(ladder, { command: 'advance', manualPosition: 2, unitStatus: 'Missed', actuals: [{ exerciseOrderInBlock: 2, actualReps: 3 }] });
  const ladderResult = await command(ladder, { command: 'record_exception' });
  assert.equal(ladderResult.result?.category, 'Exception');
  assert.deepEqual(ladderResult.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Missed']);
  const correctedLadder = await command(ladder, { command: 'record_unit', manualPosition: 2, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 2, actualReps: 4 }] });
  assert.equal(correctedLadder.result?.category, 'AsPrescribed');
  assert.deepEqual(correctedLadder.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Recorded']);
  assert.equal(correctedLadder.result?.unitResults[1].actuals[0].actualReps, 4);

  const chipper = blockOwner('block_5');
  await command(chipper, { command: 'start' });
  await assert.rejects(command(chipper, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 2, actualReps: 10 }] }), /not valid for this protocol position/i);
  await assert.rejects(service.command(userId, { workoutId, owner: chipper, expectedAttemptId: 'stale_attempt', command: 'pause' }), /stale/i);
  await command(chipper, { command: 'advance', manualPosition: 1, unitStatus: 'Skipped' });
  await command(chipper, { command: 'advance', manualPosition: 2, unitStatus: 'Unrecorded' });
  const chipperResult = await command(chipper, { command: 'record_exception' });
  assert.equal(chipperResult.result?.category, 'Exception');

  // For-time records every target round and freezes server-derived finish time.
  const forTime = blockOwner('block_6');
  await command(forTime, { command: 'start' });
  await command(forTime, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded' });
  await command(forTime, { command: 'advance', manualPosition: 2, unitStatus: 'Recorded' });
  const forTimeResult = await command(forTime, { command: 'resolve_as_prescribed' });
  assert.equal(forTimeResult.result?.category, 'AsPrescribed');
  assert.equal(typeof forTimeResult.result?.aggregate.finishTimeSec, 'number');

  // AMRAP never infers rounds from elapsed time and requires aggregate results.
  const amrap = blockOwner('block_7');
  await command(amrap, { command: 'start' });
  await forceElapsed(amrap, 1_100);
  await assert.rejects(command(amrap, { command: 'resolve_as_prescribed' }), /round-count aggregate/i);
  const amrapResult = await command(amrap, { command: 'resolve_as_prescribed', aggregate: { completedRounds: 4, partialRoundActuals: [{ exerciseOrderInBlock: 1, actualReps: 7, actualLoadValue: 24, actualLoadUnit: 'kg' }] } });
  assert.equal(amrapResult.result?.aggregate.completedRounds, 4);
  assert.equal(amrapResult.result?.aggregate.partialRoundActuals[0].actualReps, 7);

  // Paused AMRAP can finish immediately without making aggregate review mandatory.
  const pausedAmrap = blockOwner('block_15');
  await command(pausedAmrap, { command: 'start' });
  await command(pausedAmrap, { command: 'pause' });
  const pausedAmrapResult = await command(pausedAmrap, { command: 'finish_early' });
  assert.equal(pausedAmrapResult.result?.category, 'EarlyPartial');
  assert.equal(pausedAmrapResult.result?.aggregate.completedRounds, null);
  assert.deepEqual(pausedAmrapResult.result?.aggregate.partialRoundActuals, []);

  // Cluster and RestPause use clock-driven recovery and subordinate status vocabulary.
  const cluster = setOwner('set_1');
  await command(cluster, { command: 'start' });
  await command(cluster, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  await assert.rejects(command(cluster, { command: 'advance', manualPosition: 2, unitStatus: 'Recorded' }), /recovery/i);
  const clusterAttempt = (await ownerRef(cluster).get()).data()?.currentAttemptId;
  await workoutRef.collection('protocolAttempts').doc(clusterAttempt).update({ phaseStartedAtMs: Date.now() - 1_100 });
  await command(cluster, { command: 'advance', manualPosition: 2, unitStatus: 'Missed' });
  await command(cluster, { command: 'pause' });
  const clusterPartial = await command(cluster, { command: 'finish_early' });
  assert.equal(clusterPartial.result?.category, 'EarlyPartial');
  assert.deepEqual(clusterPartial.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Missed', 'Unrecorded']);
  await command(cluster, { command: 'record_unit', manualPosition: 2, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  const correctedCluster = await command(cluster, { command: 'record_unit', manualPosition: 3, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  assert.equal(correctedCluster.result?.category, 'AsPrescribed');
  assert.equal((await ownerRef(cluster).get()).data()?.unitStatus, 'Recorded');
  const reversedCluster = await command(cluster, { command: 'record_unit', manualPosition: 2, unitStatus: 'Missed', actuals: [{ exerciseOrderInBlock: 1, actualReps: 1, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  assert.equal(reversedCluster.result?.category, 'Exception');
  assert.equal(reversedCluster.result?.unitResults[1].actuals[0].actualReps, 1);
  assert.equal((await ownerRef(cluster).get()).data()?.unitStatus, 'Missed');
  const createdClusterNote = await command(cluster, { command: 'record_note', note: 'Cluster setup felt stable.' });
  assert.equal(createdClusterNote.result?.note, 'Cluster setup felt stable.');
  const editedClusterNote = await command(cluster, { command: 'record_note', note: 'Cluster setup felt very stable.' });
  assert.equal(editedClusterNote.result?.note, 'Cluster setup felt very stable.');
  await assert.rejects(command(cluster, { command: 'record_note', note: 'x'.repeat(2_001) }), /at most 2000 characters/i);
  const clearedClusterNote = await command(cluster, { command: 'record_note', note: '' });
  assert.equal(clearedClusterNote.result?.note, '');

  const restPause = setOwner('set_2');
  await command(restPause, { command: 'start' });
  await command(restPause, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 8, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  const restAttempt = (await ownerRef(restPause).get()).data()?.currentAttemptId;
  await workoutRef.collection('protocolAttempts').doc(restAttempt).update({ phaseStartedAtMs: Date.now() - 1_100 });
  await command(restPause, { command: 'advance', manualPosition: 2, unitStatus: 'Skipped' });
  await workoutRef.collection('protocolAttempts').doc(restAttempt).update({ phaseStartedAtMs: Date.now() - 1_100 });
  await command(restPause, { command: 'advance', manualPosition: 3, unitStatus: 'Unrecorded' });
  const restResult = await command(restPause, { command: 'record_exception' });
  assert.deepEqual(restResult.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Skipped', 'Unrecorded']);
  const correctedRest = await command(restPause, { command: 'record_unit', manualPosition: 2, unitStatus: 'Missed', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2 }] });
  assert.equal(correctedRest.result?.unitResults[1].actuals[0].actualReps, 2);
  const notedRestPause = await command(restPause, { command: 'record_note', note: 'Rest-pause note for coaching.' });
  assert.equal(notedRestPause.result?.note, 'Rest-pause note for coaching.');

  // Unknown actual fields and post-close writes are rejected.
  await assert.rejects(service.command(userId, { workoutId, owner: fixed, expectedAttemptId: (await ownerRef(fixed).get()).data()?.currentAttemptId, command: 'record_unit', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 1, notes: 'forbidden' } as any] }), /unsupported field/i);
  await assert.rejects(command(fixed, { command: 'record_unit', manualPosition: 1, unitStatus: 'Skipped', actuals: [{ exerciseOrderInBlock: 1, actualReps: 1 }] }), /cannot contain numeric actuals/i);

  // Workout close preserves partial manual work and active automatic boundaries while skipping only the remainder.
  const finishPartial = blockOwner('block_9');
  await command(finishPartial, { command: 'start' });
  await command(finishPartial, { command: 'advance', manualPosition: 1, unitStatus: 'Missed', actuals: [{ exerciseOrderInBlock: 1, actualReps: 6, actualLoadValue: 20, actualLoadUnit: 'kg' }] });
  const finishPartialAttemptId = (await ownerRef(finishPartial).get()).data()?.currentAttemptId;
  const finishSkipped = blockOwner('block_12');
  await command(finishSkipped, { command: 'start' });
  await command(finishSkipped, { command: 'advance', manualPosition: 1, unitStatus: 'Skipped' });
  const finishUnrecorded = blockOwner('block_13');
  await command(finishUnrecorded, { command: 'start' });
  await command(finishUnrecorded, { command: 'advance', manualPosition: 1, unitStatus: 'Unrecorded' });
  const finishMixedComplete = blockOwner('block_14');
  await command(finishMixedComplete, { command: 'start' });
  await command(finishMixedComplete, { command: 'advance', manualPosition: 1, unitStatus: 'Missed' });
  await command(finishMixedComplete, { command: 'advance', manualPosition: 2, unitStatus: 'Skipped' });
  const finishAutomatic = blockOwner('block_10');
  await command(finishAutomatic, { command: 'start' });
  await forceElapsed(finishAutomatic, 2_500);
  const finishAutomaticAttemptId = (await ownerRef(finishAutomatic).get()).data()?.currentAttemptId;
  await service.recordExerciseNotes(userId, workoutId, 'block_3', 'exercise_1', 'Adjusted stance.');
  const finish = await service.finishWorkout(userId, workoutId, true, { sessionRPE: 7, workoutNotes: 'Protocol runtime emulator test.' });
  assert.equal(finish.workoutStatus, 'Completed');
  const finishedBlocks = await workoutRef.collection('blocks').get();
  const skippedBlockIds = finishedBlocks.docs.filter(document => document.data().result?.category === 'Skipped').map(document => document.id).sort();
  let skippedSetCount = 0;
  for (const block of finishedBlocks.docs) {
    const exercises = await block.ref.collection('exercises').get();
    for (const exercise of exercises.docs) {
      const sets = await exercise.ref.collection('sets').get();
      skippedSetCount += sets.docs.filter(document => document.data().result?.category === 'Skipped').length;
    }
  }
  assert.deepEqual(skippedBlockIds, ['block_11', 'block_12', 'block_13']);
  assert.equal(skippedSetCount, 0);
  assert.equal(finish.skippedProtocolCount, skippedBlockIds.length + skippedSetCount);
  const preservedPartial = (await ownerRef(finishPartial).get()).data();
  assert.equal(preservedPartial?.currentAttemptId, finishPartialAttemptId);
  assert.equal(preservedPartial?.result.category, 'EarlyPartial');
  assert.deepEqual(preservedPartial?.result.unitResults.map((unit: any) => unit.status), ['Missed', 'Skipped', 'Skipped']);
  assert.equal(preservedPartial?.result.unitResults[0].actuals[0].actualReps, 6);
  const preservedSkipped = (await ownerRef(finishSkipped).get()).data();
  assert.equal(preservedSkipped?.result.category, 'Skipped');
  assert.deepEqual(preservedSkipped?.result.unitResults.map((unit: any) => unit.status), ['Skipped', 'Skipped', 'Skipped']);
  const preservedUnrecorded = (await ownerRef(finishUnrecorded).get()).data();
  assert.equal(preservedUnrecorded?.result.category, 'Skipped');
  assert.deepEqual(preservedUnrecorded?.result.unitResults.map((unit: any) => unit.status), ['Unrecorded', 'Skipped', 'Skipped']);
  const preservedMixedComplete = (await ownerRef(finishMixedComplete).get()).data();
  assert.equal(preservedMixedComplete?.result.category, 'Exception');
  assert.deepEqual(preservedMixedComplete?.result.unitResults.map((unit: any) => unit.status), ['Missed', 'Skipped']);
  const preservedAutomatic = (await ownerRef(finishAutomatic).get()).data();
  assert.equal(preservedAutomatic?.currentAttemptId, finishAutomaticAttemptId);
  assert.equal(preservedAutomatic?.result.category, 'EarlyPartial');
  assert.equal(preservedAutomatic?.result.boundary.phase, 'Work');
  assert.ok(preservedAutomatic?.result.boundary.position >= 3);
  assert.equal(preservedAutomatic?.result.boundary.confirmedThroughPosition, preservedAutomatic?.result.boundary.position - 1);
  assert.deepEqual(preservedAutomatic?.result.unitResults, []);
  const neverStarted = (await ownerRef(blockOwner('block_11')).get()).data();
  assert.equal(neverStarted?.result.category, 'Skipped');
  assert.equal(neverStarted?.result.attemptId, null);
  const coachingWorkout = (await (new CoachingContextService(db) as any).populateWorkoutDetails(userId, [{ workoutId, schemaVersion: '4.0' }]))[0];
  const coachingPartial = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_9').result;
  assert.equal(coachingPartial.category, 'EarlyPartial');
  assert.deepEqual(coachingPartial.unitResults.map((unit: any) => unit.status), ['Missed', 'Skipped', 'Skipped']);
  assert.equal(coachingPartial.unitResults[0].actuals[0].actualReps, 6);
  const coachingSkipped = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_12').result;
  assert.equal(coachingSkipped.category, 'Skipped');
  assert.deepEqual(coachingSkipped.unitResults.map((unit: any) => unit.status), ['Skipped', 'Skipped', 'Skipped']);
  const coachingUnrecorded = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_13').result;
  assert.equal(coachingUnrecorded.category, 'Skipped');
  assert.deepEqual(coachingUnrecorded.unitResults.map((unit: any) => unit.status), ['Unrecorded', 'Skipped', 'Skipped']);
  const coachingMixedComplete = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_14').result;
  assert.equal(coachingMixedComplete.category, 'Exception');
  assert.deepEqual(coachingMixedComplete.unitResults.map((unit: any) => unit.status), ['Missed', 'Skipped']);
  const coachingAutomatic = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_10').result;
  assert.equal(coachingAutomatic.boundary.position, preservedAutomatic?.result.boundary.position);
  assert.equal(coachingAutomatic.boundary.confirmedThroughPosition, preservedAutomatic?.result.boundary.position - 1);
  assert.deepEqual(coachingAutomatic.unitResults, []);
  const coachingNoted = coachingWorkout.blocks.find((block: any) => block.blockId === waitingBlock).result;
  assert.equal(coachingNoted.note, 'Optional protocol note.');
  const coachingRestPause = coachingWorkout.blocks.find((block: any) => block.blockId === 'block_8').exercises[0].sets.find((set: any) => set.setId === 'set_2').result;
  assert.equal(coachingRestPause.note, 'Rest-pause note for coaching.');
  await assert.rejects(service.recordExerciseNotes(userId, workoutId, 'block_3', 'exercise_1', 'Too late'), /immutable/i);
  await assert.rejects(command(fixed, { command: 'record_unit', manualPosition: 1, unitStatus: 'Recorded' }), /immutable/i);
  assert.equal((await workoutRef.get()).data()?.activeProtocolClaim, null);
  const attempts = await workoutRef.collection('protocolAttempts').get();
  assert.ok(attempts.size >= 10, 'attempt history must retain cancel/restart and all protocol families');

  // A separate close transaction covers a partially recorded set protocol without competing clock owners.
  const setFinishWorkoutId = 'protocol_runtime_set_finish';
  const setFinishWorkoutRef = db.doc(`users/${userId}/workouts/${setFinishWorkoutId}`);
  const setFinishBlockRef = setFinishWorkoutRef.collection('blocks').doc('block_1');
  const setFinishExerciseRef = setFinishBlockRef.collection('exercises').doc('exercise_1');
  const setFinishRef = setFinishExerciseRef.collection('sets').doc('set_1');
  await Promise.all([
    setFinishWorkoutRef.set({ workoutId: setFinishWorkoutId, schemaVersion: '4.0', workoutStatus: 'Planned', activeProtocolClaim: null, protocolClaimGeneration: 0 }),
    setFinishBlockRef.set({ blockId: 'block_1', blockOrder: 1, blockType: 'Straight', protocol: null, lifecycleState: 'Resolved', currentAttemptId: null, result: null }),
    setFinishExerciseRef.set({ workoutExerciseId: 'exercise_1', exerciseOrderInBlock: 1, targetLoadUnit: 'kg', exerciseNotes: '' }),
    setFinishRef.set({ setId: 'set_1', setNumber: 1, protocol: { kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 1 }, lifecycleState: 'NotStarted', currentAttemptId: null, result: null, unitStatus: 'Unrecorded' }),
  ]);
  await service.startWorkout(userId, setFinishWorkoutId);
  const setFinishOwner: ProtocolOwnerInput = { scope: 'Set', blockId: 'block_1', exerciseId: 'exercise_1', setId: 'set_1' };
  const setFinishCommand = async (input: Omit<ProtocolCommandInput, 'workoutId' | 'owner' | 'expectedAttemptId'>) => service.command(userId, { workoutId: setFinishWorkoutId, owner: setFinishOwner, expectedAttemptId: input.command === 'start' ? undefined : (await setFinishRef.get()).data()?.currentAttemptId, ...input });
  await setFinishCommand({ command: 'start' });
  await setFinishCommand({ command: 'advance', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 2, actualLoadValue: 24, actualLoadUnit: 'kg' }] });
  const setFinishAttemptId = (await setFinishRef.get()).data()?.currentAttemptId;
  await service.finishWorkout(userId, setFinishWorkoutId, true, {});
  const preservedSet = (await setFinishRef.get()).data();
  assert.equal(preservedSet?.currentAttemptId, setFinishAttemptId);
  assert.equal(preservedSet?.result.category, 'EarlyPartial');
  assert.deepEqual(preservedSet?.result.unitResults.map((unit: any) => unit.status), ['Recorded', 'Skipped', 'Skipped']);
  assert.equal(preservedSet?.result.unitResults[0].actuals[0].actualLoadValue, 24);
  assert.equal((await setFinishWorkoutRef.get()).data()?.activeProtocolClaim, null);

  await deleteApp(app);
  console.log('Protocol runtime emulator transaction and truthful-result tests passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
