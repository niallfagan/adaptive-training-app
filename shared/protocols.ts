/** Schema-4 structured protocol prescription and runtime primitives. */
export type ProtocolBlockType = 'Straight' | 'Superset' | 'Circuit' | 'Complex';
export type ProtocolSequenceMode = 'RotateExercises' | 'FullBlock';

export type BlockProtocol =
  | { kind: 'RepeatingInterval'; preset?: 'EMOM' | 'E2MOM' | 'E3MOM'; intervalSec: number; intervalCount: number; sequenceMode: ProtocolSequenceMode }
  | { kind: 'WorkRecovery'; preset?: 'Tabata'; workSec: number; recoverySec: number; rounds: number; includeFinalRecovery: boolean; sequenceMode: ProtocolSequenceMode }
  | { kind: 'AMRAP'; durationSec: number }
  | { kind: 'ForTime'; targetRounds: number; timeCapSec: number | null }
  | { kind: 'FixedRounds'; rounds: number; timeCapSec: number | null }
  | { kind: 'Ladder'; timeCapSec: number | null; steps: Array<{ targets: Array<{ exerciseOrderInBlock: number; targetReps: number }> }> }
  | { kind: 'Chipper'; timeCapSec: number | null };

export type IntraSetProtocol =
  | { kind: 'Cluster'; segmentReps: number[]; recoverySec: number }
  | { kind: 'RestPause'; initialReps: number; miniSetReps: number[]; recoverySec: number };

export type ProtocolAttemptState = 'Running' | 'Paused' | 'AwaitingResolution' | 'Resolved' | 'CancelledReset';
export type ProtocolResultCategory = 'AsPrescribed' | 'EarlyPartial' | 'Exception' | 'Skipped';
export type ProtocolUnitStatus = 'Recorded' | 'Missed' | 'Skipped' | 'Unrecorded';
export type ProtocolOwnerScope = 'Block' | 'Set';

export interface ProtocolClockClaim {
  scope: ProtocolOwnerScope;
  ownerId: string;
  attemptId: string;
  acquiredAtMs: number;
  generation: number;
}

export interface ProtocolAttempt {
  attemptId: string;
  scope: ProtocolOwnerScope;
  ownerId: string;
  state: ProtocolAttemptState;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  boundaryAtMs: number | null;
  resolvedAtMs: number | null;
  cancelledAtMs: number | null;
  manualPosition: number | null;
}

export interface ProtocolActual {
  exerciseOrderInBlock: number;
  actualReps?: number | null;
  actualLoadValue?: number | null;
  actualLoadUnit?: string | null;
  actualDurationSec?: number | null;
  actualRPE?: number | null;
  notes?: string;
}

export interface ProtocolResult {
  category: ProtocolResultCategory;
  attemptId: string | null;
  resolvedAtMs: number;
  boundary: ProtocolBoundary | null;
  actuals: ProtocolActual[];
  unitStatuses: ProtocolUnitStatus[];
}

export interface ProtocolBoundary {
  elapsedSec: number;
  phase: ProtocolPhase;
  position: number | null;
  exerciseOrderInBlock: number | null;
}

export type ProtocolPhase = 'Work' | 'Rest' | 'Elapsed' | 'Finished' | 'Manual';

export interface DerivedProtocolView extends ProtocolBoundary {
  state: 'NotStarted' | ProtocolAttemptState;
  remainingSec: number | null;
  nextExerciseOrderInBlock: number | null;
  clockOwning: boolean;
}

const positiveInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= 86400;

const nullableCap = (value: unknown): value is number | null => value === null || positiveInteger(value);

export function isClockOwningProtocol(protocol: BlockProtocol | IntraSetProtocol | null): boolean {
  if (!protocol) return false;
  if (protocol.kind === 'FixedRounds' || protocol.kind === 'Ladder') {
    return protocol.timeCapSec !== null;
  }
  return true;
}

export interface ProtocolExercisePrescription {
  exerciseOrderInBlock: number;
  targetSets: number;
  coachingCues: string;
  setProtocols?: Array<{ setNumber: number; protocol: IntraSetProtocol }>;
}

export interface ProtocolBlockPrescription {
  blockOrder: number;
  blockType: ProtocolBlockType;
  protocol: BlockProtocol | null;
  exercises: ProtocolExercisePrescription[];
}

export function validateProtocolBlock(block: ProtocolBlockPrescription): string[] {
  const errors: string[] = [];
  const exerciseCount = block.exercises.length;
  if (!positiveInteger(block.blockOrder)) errors.push('blockOrder must be a positive integer.');
  if (block.blockType === 'Straight' && exerciseCount !== 1) errors.push('Straight blocks must contain exactly one exercise.');
  if (block.blockType === 'Superset' && exerciseCount < 2) errors.push('Superset blocks must contain at least two exercises.');
  if (block.blockType === 'Circuit' && exerciseCount < 3) errors.push('Circuit blocks must contain at least three exercises.');
  if (block.blockType === 'Complex' && exerciseCount < 2) errors.push('Complex blocks must contain at least two exercises.');
  const orders = block.exercises.map(exercise => exercise.exerciseOrderInBlock);
  if (orders.some((order, index) => order !== index + 1)) errors.push('exerciseOrderInBlock values must be sequential from 1.');

  for (const exercise of block.exercises) {
    if (!positiveInteger(exercise.targetSets)) errors.push('targetSets must be a positive integer.');
    if (!exercise.coachingCues?.trim()) errors.push('coachingCues is required for every schema-4 exercise.');
    const usedSetNumbers = new Set<number>();
    for (const wrapper of exercise.setProtocols ?? []) {
      if (!positiveInteger(wrapper.setNumber) || wrapper.setNumber > exercise.targetSets || usedSetNumbers.has(wrapper.setNumber)) {
        errors.push('set protocol setNumber must be unique and within targetSets.');
      }
      usedSetNumbers.add(wrapper.setNumber);
      const protocol = wrapper.protocol;
      if (!protocol || !positiveInteger(protocol.recoverySec)) {
        errors.push('fixed intra-set protocol requires a positive recoverySec.');
        continue;
      }
      if (protocol.kind === 'Cluster' && (!protocol.segmentReps.length || !protocol.segmentReps.every(positiveInteger))) {
        errors.push('Cluster segmentReps must contain positive integers.');
      }
      if (protocol.kind === 'RestPause' && (!positiveInteger(protocol.initialReps) || !protocol.miniSetReps.length || !protocol.miniSetReps.every(positiveInteger))) {
        errors.push('RestPause prescription must contain positive initial and mini-set reps.');
      }
      if (protocol.kind !== 'Cluster' && protocol.kind !== 'RestPause') {
        errors.push('Set protocol kind must be Cluster or RestPause.');
      }
      if (isClockOwningProtocol(block.protocol)) errors.push('A timed set protocol cannot be nested under a clock-owning block protocol.');
    }
  }

  const protocol = block.protocol;
  if (!protocol) return errors;
  switch (protocol.kind) {
    case 'RepeatingInterval': {
      if (!positiveInteger(protocol.intervalSec) || !positiveInteger(protocol.intervalCount) || !['RotateExercises', 'FullBlock'].includes(protocol.sequenceMode)) errors.push('Invalid RepeatingInterval prescription.');
      const presetSeconds = protocol.preset ? { EMOM: 60, E2MOM: 120, E3MOM: 180 }[protocol.preset] : null;
      if (presetSeconds !== null && presetSeconds !== protocol.intervalSec) errors.push('RepeatingInterval preset does not match intervalSec.');
      break;
    }
    case 'WorkRecovery':
      if (!positiveInteger(protocol.workSec) || !positiveInteger(protocol.recoverySec) || !positiveInteger(protocol.rounds) || typeof protocol.includeFinalRecovery !== 'boolean' || !['RotateExercises', 'FullBlock'].includes(protocol.sequenceMode)) errors.push('Invalid WorkRecovery prescription.');
      if (protocol.preset === 'Tabata' && (protocol.workSec !== 20 || protocol.recoverySec !== 10 || protocol.rounds !== 8 || !protocol.includeFinalRecovery)) errors.push('Tabata must be 20 seconds work, 10 seconds rest, 8 rounds, including final rest.');
      break;
    case 'AMRAP':
      if (!positiveInteger(protocol.durationSec)) errors.push('AMRAP requires a positive durationSec.');
      break;
    case 'ForTime':
      if (!positiveInteger(protocol.targetRounds) || !nullableCap(protocol.timeCapSec)) errors.push('Invalid ForTime prescription.');
      break;
    case 'FixedRounds':
      if (!positiveInteger(protocol.rounds) || !nullableCap(protocol.timeCapSec)) errors.push('Invalid FixedRounds prescription.');
      break;
    case 'Ladder':
      if (!nullableCap(protocol.timeCapSec) || !protocol.steps.length) errors.push('Ladder requires at least one step and a valid optional cap.');
      for (const step of protocol.steps) {
        if (!step.targets.length || step.targets.some(target => !orders.includes(target.exerciseOrderInBlock) || !positiveInteger(target.targetReps))) errors.push('Ladder targets must identify a block exercise and positive reps.');
      }
      break;
    case 'Chipper':
      if (!nullableCap(protocol.timeCapSec)) errors.push('Invalid Chipper time cap.');
      break;
    default:
      errors.push('Block protocol kind is not supported.');
  }
  return errors;
}

export function protocolTotalDurationSec(protocol: BlockProtocol | IntraSetProtocol): number | null {
  switch (protocol.kind) {
    case 'RepeatingInterval': return protocol.intervalSec * protocol.intervalCount;
    case 'WorkRecovery': return protocol.rounds * protocol.workSec + (protocol.includeFinalRecovery ? protocol.rounds : protocol.rounds - 1) * protocol.recoverySec;
    case 'AMRAP': return protocol.durationSec;
    case 'ForTime':
    case 'FixedRounds':
    case 'Ladder':
    case 'Chipper': return protocol.timeCapSec;
    case 'Cluster': return protocol.recoverySec * Math.max(0, protocol.segmentReps.length - 1);
    case 'RestPause': return protocol.recoverySec * protocol.miniSetReps.length;
  }
}

export function protocolElapsedSec(attempt: ProtocolAttempt, nowMs: number): number {
  const endMs = attempt.pausedAtMs ?? attempt.boundaryAtMs ?? attempt.resolvedAtMs ?? attempt.cancelledAtMs ?? nowMs;
  return Math.max(0, Math.floor((endMs - attempt.startedAtMs - attempt.accumulatedPauseMs) / 1000));
}

export function deriveProtocolView(protocol: BlockProtocol, attempt: ProtocolAttempt | null, exerciseCount: number, nowMs: number): DerivedProtocolView {
  const clockOwning = isClockOwningProtocol(protocol);
  if (!attempt) return { state: 'NotStarted', phase: 'Manual', elapsedSec: 0, remainingSec: protocolTotalDurationSec(protocol), position: null, exerciseOrderInBlock: null, nextExerciseOrderInBlock: null, clockOwning };
  const elapsedSec = protocolElapsedSec(attempt, nowMs);
  const totalSec = protocolTotalDurationSec(protocol);
  const finishedByClock = totalSec !== null && elapsedSec >= totalSec;
  const state = attempt.state === 'Running' && finishedByClock ? 'AwaitingResolution' : attempt.state;
  const base = { state, elapsedSec, remainingSec: totalSec === null ? null : Math.max(0, totalSec - elapsedSec), position: attempt.manualPosition, exerciseOrderInBlock: null as number | null, nextExerciseOrderInBlock: null as number | null, clockOwning };
  if (state === 'CancelledReset' || state === 'Resolved') return { ...base, phase: 'Manual' };
  if (finishedByClock || state === 'AwaitingResolution') return { ...base, phase: 'Finished' };
  if ((protocol as BlockProtocol | IntraSetProtocol).kind === 'Cluster' || (protocol as BlockProtocol | IntraSetProtocol).kind === 'RestPause') {
    return { ...base, phase: 'Rest', position: attempt.manualPosition ?? 1 };
  }
  if (protocol.kind === 'RepeatingInterval') {
    const intervalIndex = Math.floor(elapsedSec / protocol.intervalSec);
    const current = protocol.sequenceMode === 'RotateExercises' ? (intervalIndex % exerciseCount) + 1 : 1;
    return { ...base, phase: 'Work', position: intervalIndex + 1, exerciseOrderInBlock: current, nextExerciseOrderInBlock: protocol.sequenceMode === 'RotateExercises' ? ((intervalIndex + 1) % exerciseCount) + 1 : null };
  }
  if (protocol.kind === 'WorkRecovery') {
    const cycleSec = protocol.workSec + protocol.recoverySec;
    const roundIndex = Math.floor(elapsedSec / cycleSec);
    const isWork = elapsedSec % cycleSec < protocol.workSec;
    const current = protocol.sequenceMode === 'RotateExercises' ? (roundIndex % exerciseCount) + 1 : 1;
    return { ...base, phase: isWork ? 'Work' : 'Rest', position: roundIndex + 1, exerciseOrderInBlock: isWork ? current : null, nextExerciseOrderInBlock: isWork ? (protocol.sequenceMode === 'RotateExercises' ? ((roundIndex + 1) % exerciseCount) + 1 : 1) : current };
  }
  return { ...base, phase: protocol.kind === 'FixedRounds' || protocol.kind === 'Ladder' || protocol.kind === 'Chipper' ? 'Manual' : 'Elapsed' };
}

export function boundaryFromView(view: DerivedProtocolView): ProtocolBoundary {
  return { elapsedSec: view.elapsedSec, phase: view.phase, position: view.position, exerciseOrderInBlock: view.exerciseOrderInBlock };
}

export function validateSchema4PrescriptionOwnership(input: unknown): string[] {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['Schema-4 input must be an object.'];
  const forbidden = new Set(['exerciseNotes', 'displayedTechniqueCue', 'sessionCoaching', 'legacyCoachNotes', 'runtime', 'execution', 'attempts', 'actuals', 'result', 'resultSummary', 'activeProtocolClaim', 'createdAt', 'updatedAt', 'completedAt', 'startedAt', 'payloadHash', 'planVersion', 'notes', 'substitutionNotes']);
  const errors: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach((item, index) => walk(item, `${path}[${index}]`));
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (forbidden.has(key)) errors.push(`${path}.${key} is app-, backend-, or user-owned and forbidden in prescription input.`);
      walk(child, `${path}.${key}`);
    }
  };
  walk(input, 'payload');
  return errors;
}
