import assert from 'node:assert/strict';
import test from 'node:test';

import {deriveProtocolView, type BlockProtocol} from '../../shared/protocols';
import {
  isAutomaticBlockProtocol,
  formatProtocolDuration,
  formatProtocolTimer,
  formatTargetReps,
  optimisticAttemptForStart,
  protocolPhaseLabel,
  protocolResultLabel,
  protocolUnitLabel,
  protocolUnitStatusLabel,
} from '../../src/utils/structuredProtocolUi';

test('optimistic start immediately presents Work 1 while the callable is pending', () => {
  const protocol: BlockProtocol = {kind: 'WorkRecovery', workSec: 3, recoverySec: 2, rounds: 2, includeFinalRecovery: false, sequenceMode: 'FullBlock'};
  const attempt = optimisticAttemptForStart(protocol, 'block_1', 50_000, 'Block');
  const view = deriveProtocolView(protocol, attempt, 1, 50_000);
  assert.equal(attempt.state, 'Running');
  assert.equal(view.phase, 'Work');
  assert.equal(view.position, 1);
  assert.equal(view.remainingSec, 3);
});

test('runner labels keep internal result and unit enums out of athlete-facing copy', () => {
  assert.equal(protocolResultLabel('AsPrescribed'), 'Completed as planned');
  assert.equal(protocolResultLabel('EarlyPartial'), 'Finished early');
  assert.equal(protocolResultLabel('Exception'), 'Didn’t go as planned');
  assert.equal(protocolUnitStatusLabel('Recorded'), 'Done');
  assert.equal(protocolUnitLabel('Round', 1), 'Round 1');
  assert.equal(protocolUnitLabel('Item', 2), 'Exercise 2');
  assert.equal(protocolPhaseLabel('Rest'), 'Recovery');
  assert.equal(protocolPhaseLabel('Manual'), 'Work');
});

test('protocol durations and live timers use natural athlete-facing units', () => {
  assert.equal(formatProtocolDuration(20), '20 sec');
  assert.equal(formatProtocolDuration(60), '1 min');
  assert.equal(formatProtocolDuration(90), '1 min 30 sec');
  assert.equal(formatProtocolTimer(null), '—');
  assert.equal(formatProtocolTimer(9), '9 sec');
  assert.equal(formatProtocolTimer(59), '59 sec');
  assert.equal(formatProtocolTimer(60), '1:00');
  assert.equal(formatProtocolTimer(125), '2:05');
  assert.equal(formatTargetReps('5'), '5 reps');
  assert.equal(formatTargetReps('8-12'), '8-12 reps');
  assert.equal(formatTargetReps('4 per side'), '4 per side');
  assert.equal(formatTargetReps('5 seconds'), '5 seconds');
});

test('automatic block protocols are identified for simplified active presentation', () => {
  assert.equal(isAutomaticBlockProtocol({kind: 'AMRAP', durationSec: 60}), true);
  assert.equal(isAutomaticBlockProtocol({kind: 'FixedRounds', rounds: 2, timeCapSec: null}), false);
});
