import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveProtocolView, isClockOwningProtocol, protocolTotalDurationSec, validateProtocolBlock, type BlockProtocol, type ProtocolAttempt } from '../../shared/protocols';
import { serializeSchema4Plan, validateSchema4WorkoutPayload } from '../../shared/schema4Workout';

const canonical = [
  { exerciseId: 'EX0001', exerciseName: 'Kettlebell Swing' },
  { exerciseId: 'EX0002', exerciseName: 'Push-Up' },
  { exerciseId: 'EX0003', exerciseName: 'Goblet Squat' },
];

const exercise = (exerciseId: string, exerciseName: string, order: number) => ({
  exerciseId,
  exerciseName,
  exerciseOrderInBlock: order,
  targetSets: 1,
  targetReps: '10',
  targetDurationSec: null,
  targetLoadValue: null,
  targetLoadUnit: null,
  targetLoadType: null,
  targetRPE: 7,
  recommendedRestSec: null,
  restAfterExerciseSec: null,
  coachingCues: `Cue ${order}`,
});

function payload(protocol: BlockProtocol, exercises = [exercise('EX0001', 'Kettlebell Swing', 1)]) {
  return {
    schemaVersion: '4.0',
    importRequestId: `schema4_${protocol.kind}`,
    workoutName: 'Structured protocol test',
    workoutDate: '2026-07-31',
    workoutType: 'Strength',
    coachSummary: 'Execute the prescribed protocol.',
    warmupPlan: null,
    cooldownPlan: null,
    source: 'Custom GPT',
    blocks: [{ blockOrder: 1, blockLabel: 'A', blockTitle: 'Protocol', blockDescription: null, blockType: exercises.length === 1 ? 'Straight' : 'Superset', restBetweenExercisesSec: null, restBetweenRoundsSec: null, protocol, exercises }],
  };
}

test('schema-4 validator accepts every approved block protocol family', () => {
  const protocols: BlockProtocol[] = [
    { kind: 'RepeatingInterval', preset: 'EMOM', intervalSec: 60, intervalCount: 10, sequenceMode: 'RotateExercises' },
    { kind: 'WorkRecovery', preset: 'Tabata', workSec: 20, recoverySec: 10, rounds: 8, includeFinalRecovery: true, sequenceMode: 'FullBlock' },
    { kind: 'AMRAP', durationSec: 600 },
    { kind: 'ForTime', targetRounds: 5, timeCapSec: 900 },
    { kind: 'FixedRounds', rounds: 5, timeCapSec: null },
    { kind: 'Ladder', timeCapSec: 600, steps: [{ targets: [{ exerciseOrderInBlock: 1, targetReps: 2 }] }] },
    { kind: 'Chipper', timeCapSec: null },
  ];
  for (const protocol of protocols) {
    const result = validateSchema4WorkoutPayload(payload(protocol), canonical);
    assert.equal(result.valid, true, `${protocol.kind}: ${result.errors.map(error => error.message).join('; ')}`);
    assert.equal(result.mappedPayload?.kind, 'schema4');
  }
});

test('schema-4 validator preserves canonical identity, coaching ownership, and fixed set protocols', () => {
  const candidate = payload({ kind: 'FixedRounds', rounds: 3, timeCapSec: null });
  candidate.blocks[0].protocol = null as unknown as BlockProtocol;
  candidate.blocks[0].exercises[0] = {
    ...candidate.blocks[0].exercises[0],
    targetSets: 2,
    setProtocols: [{ setNumber: 2, protocol: { kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 20 } }],
  } as any;
  const result = validateSchema4WorkoutPayload(candidate, canonical);
  assert.equal(result.valid, true, result.errors.map(error => error.message).join('; '));
  assert.equal(result.mappedPayload?.blocks[0].exercises[0].coachingCues, 'Cue 1');
  assert.equal(result.mappedPayload?.blocks[0].exercises[0].setPrescriptions[0].protocol.kind, 'Cluster');
  assert.equal(serializeSchema4Plan(result.mappedPayload!).includes('exerciseNotes'), false);
});

test('schema-4 validator rejects app-owned fields and canonical-name drift', () => {
  const candidate = payload({ kind: 'AMRAP', durationSec: 300 });
  Object.assign(candidate.blocks[0].exercises[0], { exerciseNotes: 'GPT must not own this', exerciseName: 'Swing-ish' });
  const result = validateSchema4WorkoutPayload(candidate, canonical);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.message.includes('user-owned')));
  assert.ok(result.errors.some(error => error.message.includes('exact canonical name')));
});

test('schema-4 validator rejects unknown protocols and invalid load metadata', () => {
  const candidate = payload({ kind: 'AMRAP', durationSec: 300 });
  candidate.blocks[0].protocol = { kind: 'Mystery', durationSec: 60 } as never;
  candidate.blocks[0].exercises[0].targetLoadUnit = 42 as never;
  const result = validateSchema4WorkoutPayload(candidate, canonical);
  assert.equal(result.valid, false);
  const messages = result.errors.map(error => error.message).join('\n');
  assert.match(messages, /protocol kind is not supported/i);
  assert.match(messages, /targetLoadUnit must be a non-empty string or null/i);
});

test('one-clock ownership classifies stopwatch and capped protocols correctly', () => {
  assert.equal(isClockOwningProtocol({ kind: 'ForTime', targetRounds: 3, timeCapSec: null }), true);
  assert.equal(isClockOwningProtocol({ kind: 'Chipper', timeCapSec: null }), true);
  assert.equal(isClockOwningProtocol({ kind: 'FixedRounds', rounds: 3, timeCapSec: null }), false);
  assert.equal(isClockOwningProtocol({ kind: 'Ladder', timeCapSec: 300, steps: [{ targets: [{ exerciseOrderInBlock: 1, targetReps: 1 }] }] }), true);
});

test('timestamp-derived EMOM transitions, pause freeze, and natural finish are deterministic', () => {
  const protocol: BlockProtocol = { kind: 'RepeatingInterval', preset: 'EMOM', intervalSec: 60, intervalCount: 2, sequenceMode: 'RotateExercises' };
  const attempt: ProtocolAttempt = { attemptId: 'attempt_1', scope: 'Block', ownerId: 'block_1', state: 'Running', startedAtMs: 1_000, pausedAtMs: null, accumulatedPauseMs: 0, boundaryAtMs: null, resolvedAtMs: null, cancelledAtMs: null, manualPosition: null };
  const middle = deriveProtocolView(protocol, attempt, 2, 62_000);
  assert.equal(middle.position, 2);
  assert.equal(middle.exerciseOrderInBlock, 2);
  assert.equal(middle.nextExerciseOrderInBlock, 1);
  const paused = deriveProtocolView(protocol, { ...attempt, state: 'Paused', pausedAtMs: 62_000 }, 2, 90_000);
  assert.equal(paused.elapsedSec, 61);
  const finished = deriveProtocolView(protocol, attempt, 2, 121_000);
  assert.equal(finished.state, 'AwaitingResolution');
  assert.equal(finished.phase, 'Finished');
  assert.equal(finished.remainingSec, 0);
});

test('Tabata includes the prescribed final Rest phase', () => {
  const protocol: BlockProtocol = { kind: 'WorkRecovery', preset: 'Tabata', workSec: 20, recoverySec: 10, rounds: 8, includeFinalRecovery: true, sequenceMode: 'FullBlock' };
  assert.equal(protocolTotalDurationSec(protocol), 240);
  const attempt: ProtocolAttempt = { attemptId: 'attempt_2', scope: 'Block', ownerId: 'block_1', state: 'Running', startedAtMs: 0, pausedAtMs: null, accumulatedPauseMs: 0, boundaryAtMs: null, resolvedAtMs: null, cancelledAtMs: null, manualPosition: null };
  assert.equal(deriveProtocolView(protocol, attempt, 1, 235_000).phase, 'Rest');
  assert.equal(deriveProtocolView(protocol, attempt, 1, 240_000).state, 'AwaitingResolution');
});

test('protocol validation rejects timed set nesting and malformed Tabata', () => {
  const errors = validateProtocolBlock({
    blockOrder: 1,
    blockType: 'Straight',
    protocol: { kind: 'WorkRecovery', preset: 'Tabata', workSec: 30, recoverySec: 10, rounds: 8, includeFinalRecovery: true, sequenceMode: 'FullBlock' },
    exercises: [{ exerciseOrderInBlock: 1, targetSets: 1, coachingCues: 'Brace', setProtocols: [{ setNumber: 1, protocol: { kind: 'RestPause', initialReps: 8, miniSetReps: [3, 3], recoverySec: 20 } }] }],
  });
  assert.ok(errors.some(error => error.includes('Tabata')));
  assert.ok(errors.some(error => error.includes('nested')));
});
