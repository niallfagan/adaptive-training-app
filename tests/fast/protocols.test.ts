import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveProtocolView, isClockOwningProtocol, protocolTotalDurationSec, resolutionBoundaryFromView, validateProtocolBlock, type BlockProtocol, type IntraSetProtocol, type ProtocolAttempt } from '../../shared/protocols';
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

const attempt = (overrides: Partial<ProtocolAttempt> = {}): ProtocolAttempt => ({
  attemptId: 'attempt_1', scope: 'Block', ownerId: 'block_1', state: 'Running', startedAtMs: 0,
  pausedAtMs: null, accumulatedPauseMs: 0, boundaryAtMs: null, resolvedAtMs: null,
  cancelledAtMs: null, manualPosition: null, confirmedThroughPosition: 0, phaseStartedAtMs: 0,
  unitResults: [], ...overrides,
});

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
    assert.deepEqual(result.mappedPayload?.blocks[0].protocol, protocol);
    assert.deepEqual(JSON.parse(serializeSchema4Plan(result.mappedPayload!)).blocks[0].protocol, protocol);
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
  const running = attempt({ startedAtMs: 1_000, phaseStartedAtMs: 1_000 });
  const middle = deriveProtocolView(protocol, running, 2, 62_000);
  assert.equal(middle.position, 2);
  assert.equal(middle.exerciseOrderInBlock, 2);
  assert.equal(middle.nextExerciseOrderInBlock, 1);
  const paused = deriveProtocolView(protocol, { ...running, state: 'Paused', pausedAtMs: 62_000 }, 2, 90_000);
  assert.equal(paused.elapsedSec, 61);
  const finished = deriveProtocolView(protocol, running, 2, 121_000);
  assert.equal(finished.state, 'AwaitingResolution');
  assert.equal(finished.phase, 'Finished');
  assert.equal(finished.remainingSec, 0);
});

test('Tabata includes the prescribed final Rest phase', () => {
  const protocol: BlockProtocol = { kind: 'WorkRecovery', preset: 'Tabata', workSec: 20, recoverySec: 10, rounds: 8, includeFinalRecovery: true, sequenceMode: 'FullBlock' };
  assert.equal(protocolTotalDurationSec(protocol), 240);
  const running = attempt({ attemptId: 'attempt_2' });
  assert.equal(deriveProtocolView(protocol, running, 1, 235_000).phase, 'Rest');
  const finished = deriveProtocolView(protocol, running, 1, 240_000);
  assert.equal(finished.state, 'AwaitingResolution');
  const boundary = resolutionBoundaryFromView(protocol, finished, 1);
  assert.equal(boundary.phase, 'Rest');
  assert.equal(boundary.position, 8);
  assert.equal(boundary.confirmedThroughPosition, 8);
});

test('short Work / Recovery starts in Work 1, uses phase countdowns, and has no final recovery', () => {
  const protocol: BlockProtocol = { kind: 'WorkRecovery', workSec: 3, recoverySec: 2, rounds: 2, includeFinalRecovery: false, sequenceMode: 'FullBlock' };
  const running = attempt({ startedAtMs: 10_000, phaseStartedAtMs: 10_000 });

  assert.deepEqual(
    [10_000, 12_999, 13_000, 14_999, 15_000, 17_999].map(nowMs => {
      const view = deriveProtocolView(protocol, running, 1, nowMs);
      return [view.phase, view.position, view.remainingSec];
    }),
    [
      ['Work', 1, 3],
      ['Work', 1, 1],
      ['Rest', 1, 2],
      ['Rest', 1, 1],
      ['Work', 2, 3],
      ['Work', 2, 1],
    ],
  );
  const finished = deriveProtocolView(protocol, running, 1, 18_000);
  assert.equal(finished.state, 'AwaitingResolution');
  assert.equal(finished.phase, 'Finished');
  assert.equal(finished.position, 2);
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

test('strict unions reject cross-variant fields and unsafe finite bounds', () => {
  const crossVariant = payload({ kind: 'AMRAP', durationSec: 300 } as BlockProtocol);
  (crossVariant.blocks[0].protocol as unknown as Record<string, unknown>).rounds = 5;
  const invalidUnion = validateSchema4WorkoutPayload(crossVariant, canonical);
  assert.equal(invalidUnion.valid, false);
  assert.match(invalidUnion.errors.map(error => error.message).join('\n'), /unsupported field rounds/i);

  const unsafeDuration = payload({ kind: 'RepeatingInterval', intervalSec: 3_600, intervalCount: 100, sequenceMode: 'FullBlock' });
  const invalidDuration = validateSchema4WorkoutPayload(unsafeDuration, canonical);
  assert.equal(invalidDuration.valid, false);
  assert.match(invalidDuration.errors.map(error => error.message).join('\n'), /total duration/i);

  const variants: BlockProtocol[] = [
    { kind: 'RepeatingInterval', intervalSec: 60, intervalCount: 2, sequenceMode: 'FullBlock' },
    { kind: 'WorkRecovery', workSec: 30, recoverySec: 15, rounds: 2, includeFinalRecovery: false, sequenceMode: 'FullBlock' },
    { kind: 'ForTime', targetRounds: 2, timeCapSec: null },
    { kind: 'FixedRounds', rounds: 2, timeCapSec: null },
    { kind: 'Ladder', timeCapSec: null, steps: [{ targets: [{ exerciseOrderInBlock: 1, targetReps: 2 }] }] },
    { kind: 'Chipper', timeCapSec: null },
  ];
  for (const variant of variants) {
    const candidate = payload(variant);
    (candidate.blocks[0].protocol as unknown as Record<string, unknown>).durationSec = 30;
    assert.equal(validateSchema4WorkoutPayload(candidate, canonical).valid, false, `${variant.kind} accepted a foreign durationSec field`);
  }
});

test('schema-4 Superset requires exactly two exercises', () => {
  const candidate = payload({ kind: 'FixedRounds', rounds: 2, timeCapSec: null }, [
    exercise('EX0001', 'Kettlebell Swing', 1), exercise('EX0002', 'Push-Up', 2), exercise('EX0003', 'Goblet Squat', 3),
  ]);
  candidate.blocks[0].blockType = 'Superset';
  const result = validateSchema4WorkoutPayload(candidate, canonical);
  assert.equal(result.valid, false);
  assert.match(result.errors.map(error => error.message).join('\n'), /exactly two/i);
});

test('Cluster recovery is clock-driven and subordinate results do not imply completion', () => {
  const protocol: IntraSetProtocol = { kind: 'Cluster', segmentReps: [2, 2, 2], recoverySec: 20 };
  const recovering = attempt({ scope: 'Set', ownerId: 'block_1/exercise_1/set_1', manualPosition: 2, confirmedThroughPosition: 1, phaseStartedAtMs: 10_000, unitResults: [{ position: 1, kind: 'Segment', status: 'Missed', exerciseOrderInBlock: 1, actuals: [], recordedAtMs: 10_000 }] });
  const rest = deriveProtocolView(protocol, recovering, 1, 25_000);
  assert.equal(rest.phase, 'Rest');
  assert.equal(rest.remainingSec, 5);
  const work = deriveProtocolView(protocol, recovering, 1, 31_000);
  assert.equal(work.phase, 'Work');
  assert.equal(work.position, 2);
  assert.equal(recovering.unitResults[0].status, 'Missed');
});

test('EMOM-family, configurable HIIT, uncapped for-time, ordinary rest, and Complex shared protocols validate', () => {
  for (const protocol of [
    { kind: 'RepeatingInterval', preset: 'E2MOM', intervalSec: 120, intervalCount: 3, sequenceMode: 'FullBlock' },
    { kind: 'RepeatingInterval', preset: 'E3MOM', intervalSec: 180, intervalCount: 2, sequenceMode: 'RotateExercises' },
    { kind: 'WorkRecovery', workSec: 45, recoverySec: 15, rounds: 6, includeFinalRecovery: false, sequenceMode: 'FullBlock' },
    { kind: 'ForTime', targetRounds: 4, timeCapSec: null },
  ] as BlockProtocol[]) assert.equal(validateSchema4WorkoutPayload(payload(protocol), canonical).valid, true);

  const mismatch = validateSchema4WorkoutPayload(payload({ kind: 'RepeatingInterval', preset: 'E2MOM', intervalSec: 60, intervalCount: 3, sequenceMode: 'FullBlock' }), canonical);
  assert.equal(mismatch.valid, false);
  assert.match(mismatch.errors.map(error => error.message).join('\n'), /preset does not match/i);

  const ordinary = payload({ kind: 'FixedRounds', rounds: 2, timeCapSec: null });
  ordinary.blocks[0].protocol = null as unknown as BlockProtocol;
  ordinary.blocks[0].exercises[0].recommendedRestSec = 90;
  assert.equal(validateSchema4WorkoutPayload(ordinary, canonical).valid, true);

  const complex = payload({ kind: 'WorkRecovery', workSec: 30, recoverySec: 15, rounds: 4, includeFinalRecovery: false, sequenceMode: 'FullBlock' }, [exercise('EX0001', 'Kettlebell Swing', 1), exercise('EX0003', 'Goblet Squat', 2)]);
  complex.blocks[0].blockType = 'Complex';
  assert.equal(validateSchema4WorkoutPayload(complex, canonical).valid, true);
});
