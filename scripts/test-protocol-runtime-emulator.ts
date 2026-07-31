import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { ProtocolRuntimeService, type ProtocolCommandInput, type ProtocolOwnerInput } from '../functions/src/protocolRuntimeService';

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
  const correctedLadder = await command(ladder, { command: 'record_unit', manualPosition: 2, unitStatus: 'Recorded' });
  assert.equal(correctedLadder.result?.category, 'AsPrescribed');
  assert.deepEqual(correctedLadder.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Recorded']);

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
  await assert.rejects(command(amrap, { command: 'resolve_as_prescribed' }), /completed-round/i);
  const amrapResult = await command(amrap, { command: 'resolve_as_prescribed', aggregate: { completedRounds: 4, partialRoundActuals: [{ exerciseOrderInBlock: 1, actualReps: 7, actualLoadValue: 24, actualLoadUnit: 'kg' }] } });
  assert.equal(amrapResult.result?.aggregate.completedRounds, 4);
  assert.equal(amrapResult.result?.aggregate.partialRoundActuals[0].actualReps, 7);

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

  const restPause = setOwner('set_2');
  await command(restPause, { command: 'start' });
  await command(restPause, { command: 'advance', manualPosition: 1, unitStatus: 'Recorded' });
  const restAttempt = (await ownerRef(restPause).get()).data()?.currentAttemptId;
  await workoutRef.collection('protocolAttempts').doc(restAttempt).update({ phaseStartedAtMs: Date.now() - 1_100 });
  await command(restPause, { command: 'advance', manualPosition: 2, unitStatus: 'Skipped' });
  await workoutRef.collection('protocolAttempts').doc(restAttempt).update({ phaseStartedAtMs: Date.now() - 1_100 });
  await command(restPause, { command: 'advance', manualPosition: 3, unitStatus: 'Unrecorded' });
  const restResult = await command(restPause, { command: 'record_exception' });
  assert.deepEqual(restResult.result?.unitResults.map((unit: any) => unit.status), ['Recorded', 'Skipped', 'Unrecorded']);

  // Unknown actual fields and post-close writes are rejected.
  await assert.rejects(service.command(userId, { workoutId, owner: fixed, expectedAttemptId: (await ownerRef(fixed).get()).data()?.currentAttemptId, command: 'record_unit', manualPosition: 1, unitStatus: 'Recorded', actuals: [{ exerciseOrderInBlock: 1, actualReps: 1, notes: 'forbidden' } as any] }), /unsupported field/i);
  await service.recordExerciseNotes(userId, workoutId, 'block_3', 'exercise_1', 'Adjusted stance.');
  const finish = await service.finishWorkout(userId, workoutId, true, { sessionRPE: 7, workoutNotes: 'Protocol runtime emulator test.' });
  assert.equal(finish.workoutStatus, 'Completed');
  await assert.rejects(service.recordExerciseNotes(userId, workoutId, 'block_3', 'exercise_1', 'Too late'), /immutable/i);
  await assert.rejects(command(fixed, { command: 'record_unit', manualPosition: 1, unitStatus: 'Recorded' }), /immutable/i);
  assert.equal((await workoutRef.get()).data()?.activeProtocolClaim, null);
  const attempts = await workoutRef.collection('protocolAttempts').get();
  assert.ok(attempts.size >= 10, 'attempt history must retain cancel/restart and all protocol families');

  await deleteApp(app);
  console.log('Protocol runtime emulator transaction and truthful-result tests passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
