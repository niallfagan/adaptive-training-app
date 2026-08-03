import type {
  BlockProtocol,
  IntraSetProtocol,
  ProtocolAttempt,
  ProtocolResultCategory,
  ProtocolUnitKind,
  ProtocolUnitStatus,
} from '../../shared/protocols';

export function isAutomaticBlockProtocol(protocol: BlockProtocol): boolean {
  return ['RepeatingInterval', 'WorkRecovery', 'AMRAP'].includes(protocol.kind);
}

export function protocolResultLabel(category: ProtocolResultCategory | undefined): string {
  switch (category) {
    case 'AsPrescribed': return 'Completed as planned';
    case 'EarlyPartial': return 'Finished early';
    case 'Exception': return 'Didn’t go as planned';
    case 'Skipped': return 'Skipped';
    default: return 'Result saved';
  }
}

export function setProtocolResultLabel(category: ProtocolResultCategory | undefined): string {
  return category === 'AsPrescribed' ? 'Recorded as planned' : protocolResultLabel(category);
}

export function protocolUnitStatusLabel(status: ProtocolUnitStatus): string {
  switch (status) {
    case 'Recorded': return 'Done';
    case 'Missed': return 'Didn’t go as planned';
    case 'Skipped': return 'Skipped';
    case 'Unrecorded': return 'Not recorded';
  }
}

export function protocolUnitLabel(kind: ProtocolUnitKind, position: number): string {
  const label = kind === 'Item' ? 'Chipper item' : kind;
  return `${label} ${position}`;
}

export function protocolSummaryLabel(protocol: BlockProtocol): string {
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  switch (protocol.kind) {
    case 'RepeatingInterval': return `${protocol.preset ?? 'Intervals'} · ${protocol.intervalCount} intervals of ${protocol.intervalSec}s`;
    case 'WorkRecovery': return `${protocol.preset ?? 'Work / Recovery'} · ${protocol.rounds} rounds · ${protocol.workSec}s work / ${protocol.recoverySec}s recovery`;
    case 'AMRAP': return `As many rounds as possible in ${clock(protocol.durationSec)}`;
    case 'ForTime': return `${protocol.targetRounds} rounds for time${protocol.timeCapSec ? ` · ${clock(protocol.timeCapSec)} cap` : ''}`;
    case 'FixedRounds': return `${protocol.rounds} rounds${protocol.timeCapSec ? ` · ${clock(protocol.timeCapSec)} cap` : ''}`;
    case 'Ladder': return `${protocol.steps.length}-step ladder${protocol.timeCapSec ? ` · ${clock(protocol.timeCapSec)} cap` : ''}`;
    case 'Chipper': return `Chipper${protocol.timeCapSec ? ` · ${clock(protocol.timeCapSec)} cap` : ''}`;
  }
}

export function optimisticAttemptForStart(
  protocol: BlockProtocol | IntraSetProtocol,
  ownerId: string,
  nowMs: number,
  scope: 'Block' | 'Set',
): ProtocolAttempt {
  const manual = ['ForTime', 'FixedRounds', 'Ladder', 'Chipper', 'Cluster', 'RestPause'].includes(protocol.kind);
  return {
    attemptId: `pending_${nowMs}`,
    scope,
    ownerId,
    state: 'Running',
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    boundaryAtMs: null,
    resolvedAtMs: null,
    cancelledAtMs: null,
    manualPosition: manual ? 1 : null,
    confirmedThroughPosition: 0,
    phaseStartedAtMs: nowMs,
    unitResults: [],
  };
}
