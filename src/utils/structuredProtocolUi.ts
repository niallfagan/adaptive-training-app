import type {
  BlockProtocol,
  IntraSetProtocol,
  ProtocolAttempt,
  ProtocolResultCategory,
  ProtocolPhase,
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
  const label = kind === 'Item' ? 'Exercise' : kind;
  return `${label} ${position}`;
}

export function protocolPhaseLabel(phase: ProtocolPhase): string {
  switch (phase) {
    case 'Rest': return 'Recovery';
    case 'Finished': return 'Finished';
    default: return 'Work';
  }
}

export function formatProtocolDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  if (minutes === 0) return `${remainder} sec`;
  return `${minutes} min${remainder > 0 ? ` ${remainder} sec` : ''}`;
}

export function formatProtocolTimer(seconds: number | null): string {
  if (seconds === null) return '—';
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe} sec`;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function formatTargetReps(targetReps: string): string {
  const value = targetReps.trim();
  if (!value) return value;
  if (/\b(?:secs?|seconds?|minutes?|mins?)\b/i.test(value)) return value;
  if (/^\d+(?:\s*[-–]\s*\d+)?$/.test(value)) return `${value} reps`;
  return value;
}

export function protocolSummaryLabel(protocol: BlockProtocol): string {
  switch (protocol.kind) {
    case 'RepeatingInterval': return `${protocol.preset ?? 'Intervals'} · ${protocol.intervalCount} intervals of ${formatProtocolDuration(protocol.intervalSec)}`;
    case 'WorkRecovery': return `${protocol.preset ?? 'Work / Recovery'} · ${protocol.rounds} rounds · ${formatProtocolDuration(protocol.workSec)} work / ${formatProtocolDuration(protocol.recoverySec)} recovery`;
    case 'AMRAP': return `As many rounds as possible in ${formatProtocolDuration(protocol.durationSec)}`;
    case 'ForTime': return `${protocol.targetRounds} rounds for time${protocol.timeCapSec ? ` · ${formatProtocolDuration(protocol.timeCapSec)} cap` : ''}`;
    case 'FixedRounds': return `${protocol.rounds} rounds${protocol.timeCapSec ? ` · ${formatProtocolDuration(protocol.timeCapSec)} cap` : ''}`;
    case 'Ladder': return `${protocol.steps.length}-step ladder${protocol.timeCapSec ? ` · ${formatProtocolDuration(protocol.timeCapSec)} cap` : ''}`;
    case 'Chipper': return `Chipper${protocol.timeCapSec ? ` · ${formatProtocolDuration(protocol.timeCapSec)} cap` : ''}`;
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
