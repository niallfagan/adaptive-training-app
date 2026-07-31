import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { ProtocolRuntimeService } from '../functions/src/protocolRuntimeService';

async function main() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_HOST is required.');
  const projectId = 'demo-strength-ai-protocol-runtime';
  const app = initializeApp({ projectId }, `protocol-runtime-${Date.now()}`);
  const db = getFirestore(app);
  const userId = 'protocol-runtime-user';
  const workoutId = 'protocol_runtime_workout';
  const workoutRef = db.doc(`users/${userId}/workouts/${workoutId}`);
  const batch = db.batch();
  batch.set(workoutRef, { workoutId, schemaVersion: '4.0', workoutStatus: 'Planned', activeProtocolClaim: null, protocolClaimGeneration: 0 });
  for (const blockId of ['block_1', 'block_2']) {
    const blockRef = workoutRef.collection('blocks').doc(blockId);
    batch.set(blockRef, { blockId, blockOrder: Number(blockId.slice(-1)), blockType: 'Straight', protocol: { kind: 'RepeatingInterval', intervalSec: 30, intervalCount: 1, sequenceMode: 'FullBlock' }, lifecycleState: 'NotStarted', currentAttemptId: null, result: null });
    batch.set(blockRef.collection('exercises').doc(`exercise_${blockId.slice(-1)}`), { workoutExerciseId: `exercise_${blockId.slice(-1)}`, exerciseOrderInBlock: 1 });
  }
  await batch.commit();
  const service = new ProtocolRuntimeService(db);
  await service.startWorkout(userId, workoutId);
  const owner = (blockId: string) => ({ scope: 'Block' as const, blockId });
  const starts = await Promise.allSettled([
    service.command(userId, { workoutId, owner: owner('block_1'), command: 'start' }),
    service.command(userId, { workoutId, owner: owner('block_2'), command: 'start' }),
  ]);
  assert.equal(starts.filter(result => result.status === 'fulfilled').length, 1, 'exactly one concurrent clock claim must succeed');
  const activeBlock = starts[0].status === 'fulfilled' ? 'block_1' : 'block_2';
  const waitingBlock = activeBlock === 'block_1' ? 'block_2' : 'block_1';
  await service.command(userId, { workoutId, owner: owner(activeBlock), command: 'pause' });
  const pausedSnapshot = await workoutRef.collection('blocks').doc(activeBlock).get();
  assert.equal(pausedSnapshot.data()?.lifecycleState, 'Paused');
  await service.command(userId, { workoutId, owner: owner(activeBlock), command: 'resume' });
  await service.command(userId, { workoutId, owner: owner(activeBlock), command: 'cancel' });
  const cancelledSnapshot = await workoutRef.collection('blocks').doc(activeBlock).get();
  assert.equal(cancelledSnapshot.data()?.lifecycleState, 'CancelledReset');
  assert.equal((await workoutRef.get()).data()?.activeProtocolClaim, null);
  await workoutRef.collection('blocks').doc(activeBlock).update({protocol: {kind: 'RepeatingInterval', intervalSec: 1, intervalCount: 1, sequenceMode: 'FullBlock'}});
  await service.command(userId, { workoutId, owner: owner(activeBlock), command: 'start' });
  await new Promise(resolve => setTimeout(resolve, 1100));
  const completed = await service.command(userId, { workoutId, owner: owner(activeBlock), command: 'resolve_as_prescribed' });
  assert.equal(completed.result?.category, 'AsPrescribed');
  await service.command(userId, { workoutId, owner: owner(waitingBlock), command: 'start' });
  await service.command(userId, { workoutId, owner: owner(waitingBlock), command: 'pause' });
  const partial = await service.command(userId, { workoutId, owner: owner(waitingBlock), command: 'finish_early' });
  assert.equal(partial.result?.category, 'EarlyPartial');
  assert.ok(partial.result?.boundary?.elapsedSec !== undefined);
  const attempts = await workoutRef.collection('protocolAttempts').get();
  assert.equal(attempts.size, 3, 'restart must preserve the cancelled attempt and create a new attempt');
  const finish = await service.finishWorkout(userId, workoutId, false, { sessionRPE: 7, workoutNotes: 'Protocol runtime emulator test.' });
  assert.equal(finish.workoutStatus, 'Completed');
  assert.equal((await workoutRef.get()).data()?.activeProtocolClaim, null);
  await deleteApp(app);
  console.log('Protocol runtime emulator transaction tests passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
