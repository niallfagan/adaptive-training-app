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
export type ProtocolUnitKind = 'Interval' | 'Round' | 'Step' | 'Item' | 'Segment';
export type ProtocolOwnerScope = 'Block' | 'Set';

export interface ProtocolClockClaim {
  scope: ProtocolOwnerScope;
  ownerId: string;
  attemptId: string;
  acquiredAtMs: number;
  generation: number;
}

export interface ProtocolActual {
  exerciseOrderInBlock: number;
  actualReps?: number | null;
  actualLoadValue?: number | null;
  actualLoadUnit?: string | null;
  actualDurationSec?: number | null;
  actualRPE?: number | null;
}

export interface ProtocolUnitResult {
  position: number;
  kind: ProtocolUnitKind;
  status: ProtocolUnitStatus;
  exerciseOrderInBlock: number | null;
  actuals: ProtocolActual[];
  recordedAtMs: number | null;
}

export interface ProtocolAggregateResult {
  completedRounds: number | null;
  partialRoundActuals: ProtocolActual[];
  finishTimeSec: number | null;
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
  confirmedThroughPosition: number;
  phaseStartedAtMs: number;
  unitResults: ProtocolUnitResult[];
}

export interface ProtocolResult {
  category: ProtocolResultCategory;
  attemptId: string | null;
  resolvedAtMs: number;
  note?: string;
  boundary: ProtocolBoundary | null;
  actuals: ProtocolActual[];
  aggregate: ProtocolAggregateResult;
  prescribedUnitCount: number | null;
  unitResults: ProtocolUnitResult[];
}

export interface ProtocolBoundary {
  elapsedSec: number;
  phase: ProtocolPhase;
  position: number | null;
  exerciseOrderInBlock: number | null;
  withinUnitPosition: number | null;
  confirmedThroughPosition: number;
}

export type ProtocolPhase = 'Work' | 'Rest' | 'Elapsed' | 'Finished' | 'Manual';

export interface DerivedProtocolView extends ProtocolBoundary {
  state: 'NotStarted' | ProtocolAttemptState;
  remainingSec: number | null;
  nextExerciseOrderInBlock: number | null;
  clockOwning: boolean;
}

export const MAX_PROTOCOL_DURATION_SEC = 86_400;
export const MAX_PROTOCOL_UNITS = 100;
export const MAX_PROTOCOL_EXERCISES = 50;

const positiveInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= MAX_PROTOCOL_DURATION_SEC;

const nullableCap = (value: unknown): value is number | null => value === null || positiveInteger(value);
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

function rejectUnknownFields(value: unknown, allowed: string[], label: string, errors: string[]): value is Record<string, unknown> {
  if (!isRecord(value)) {
    errors.push(`${label} must be an object.`);
    return false;
  }
  for (const key of Object.keys(value)) if (!allowed.includes(key)) errors.push(`${label} contains unsupported field ${key}.`);
  return true;
}

export function isClockOwningProtocol(protocol: BlockProtocol | IntraSetProtocol | null): boolean {
  if (!protocol) return false;
  if (protocol.kind === 'FixedRounds' || protocol.kind === 'Ladder') return protocol.timeCapSec !== null;
  return true;
}

export function supportsManualProgression(protocol: BlockProtocol | IntraSetProtocol): boolean {
  return ['ForTime', 'FixedRounds', 'Ladder', 'Chipper', 'Cluster', 'RestPause'].includes(protocol.kind);
}

export function protocolUnitKind(protocol: BlockProtocol | IntraSetProtocol): ProtocolUnitKind {
  if (protocol.kind === 'RepeatingInterval') return 'Interval';
  if (protocol.kind === 'Ladder') return 'Step';
  if (protocol.kind === 'Chipper') return 'Item';
  if (protocol.kind === 'Cluster' || protocol.kind === 'RestPause') return 'Segment';
  return 'Round';
}

export function protocolUnitCount(protocol: BlockProtocol | IntraSetProtocol, exerciseCount: number): number | null {
  switch (protocol.kind) {
    case 'RepeatingInterval': return protocol.intervalCount;
    case 'WorkRecovery': return protocol.rounds;
    case 'AMRAP': return null;
    case 'ForTime': return protocol.targetRounds;
    case 'FixedRounds': return protocol.rounds;
    case 'Ladder': return protocol.steps.length;
    case 'Chipper': return exerciseCount;
    case 'Cluster': return protocol.segmentReps.length;
    case 'RestPause': return 1 + protocol.miniSetReps.length;
  }
}

export function expectedExerciseOrders(protocol: BlockProtocol | IntraSetProtocol, position: number, exerciseCount: number): number[] {
  if (protocol.kind === 'Ladder') return [...new Set((protocol.steps[position - 1]?.targets ?? []).map(target => target.exerciseOrderInBlock))];
  if (protocol.kind === 'Chipper') return position >= 1 && position <= exerciseCount ? [position] : [];
  if (protocol.kind === 'RepeatingInterval' || protocol.kind === 'WorkRecovery') {
    return protocol.sequenceMode === 'RotateExercises' ? [((position - 1) % exerciseCount) + 1] : Array.from({ length: exerciseCount }, (_, index) => index + 1);
  }
  if (protocol.kind === 'Cluster' || protocol.kind === 'RestPause') return [1];
  return Array.from({ length: exerciseCount }, (_, index) => index + 1);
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
  if (exerciseCount > MAX_PROTOCOL_EXERCISES) errors.push(`Blocks may contain at most ${MAX_PROTOCOL_EXERCISES} exercises.`);
  if (block.blockType === 'Straight' && exerciseCount !== 1) errors.push('Straight blocks must contain exactly one exercise.');
  if (block.blockType === 'Superset' && exerciseCount !== 2) errors.push('Superset blocks must contain exactly two exercises.');
  if (block.blockType === 'Circuit' && exerciseCount < 3) errors.push('Circuit blocks must contain at least three exercises.');
  if (block.blockType === 'Complex' && exerciseCount < 2) errors.push('Complex blocks must contain at least two exercises.');
  const orders = block.exercises.map(exercise => exercise.exerciseOrderInBlock);
  if (orders.some((order, index) => order !== index + 1)) errors.push('exerciseOrderInBlock values must be sequential from 1.');

  for (const exercise of block.exercises) {
    if (!positiveInteger(exercise.targetSets) || exercise.targetSets > MAX_PROTOCOL_UNITS) errors.push(`targetSets must be from 1 through ${MAX_PROTOCOL_UNITS}.`);
    if (!exercise.coachingCues?.trim()) errors.push('coachingCues is required for every schema-4 exercise.');
    const usedSetNumbers = new Set<number>();
    for (const wrapper of exercise.setProtocols ?? []) {
      if (!rejectUnknownFields(wrapper, ['setNumber', 'protocol'], 'Set protocol wrapper', errors)) continue;
      if (!positiveInteger(wrapper.setNumber) || wrapper.setNumber > exercise.targetSets || usedSetNumbers.has(wrapper.setNumber)) errors.push('set protocol setNumber must be unique and within targetSets.');
      usedSetNumbers.add(wrapper.setNumber);
      const protocol = wrapper.protocol;
      if (!isRecord(protocol) || !['Cluster', 'RestPause'].includes(String(protocol.kind))) {
        errors.push('Set protocol kind must be Cluster or RestPause.');
        continue;
      }
      const allowed = protocol.kind === 'Cluster' ? ['kind', 'segmentReps', 'recoverySec'] : ['kind', 'initialReps', 'miniSetReps', 'recoverySec'];
      rejectUnknownFields(protocol, allowed, `${protocol.kind} protocol`, errors);
      if (!positiveInteger(protocol.recoverySec)) errors.push('fixed intra-set protocol requires a positive recoverySec.');
      if (protocol.kind === 'Cluster' && (!Array.isArray(protocol.segmentReps) || !protocol.segmentReps.length || protocol.segmentReps.length > MAX_PROTOCOL_UNITS || !protocol.segmentReps.every(positiveInteger))) errors.push(`Cluster segmentReps must contain 1 through ${MAX_PROTOCOL_UNITS} positive integers.`);
      if (protocol.kind === 'RestPause' && (!positiveInteger(protocol.initialReps) || !Array.isArray(protocol.miniSetReps) || !protocol.miniSetReps.length || protocol.miniSetReps.length >= MAX_PROTOCOL_UNITS || !protocol.miniSetReps.every(positiveInteger))) errors.push(`RestPause must contain a positive initial set and 1 through ${MAX_PROTOCOL_UNITS - 1} finite mini-sets.`);
      if (isClockOwningProtocol(block.protocol)) errors.push('A timed set protocol cannot be nested under a clock-owning block protocol.');
    }
  }

  const protocol = block.protocol;
  if (protocol === null) return errors;
  if (!isRecord(protocol) || typeof protocol.kind !== 'string') return [...errors, 'Block protocol must be an object or null.'];
  const allowedByKind: Record<string, string[]> = {
    RepeatingInterval: ['kind', 'preset', 'intervalSec', 'intervalCount', 'sequenceMode'],
    WorkRecovery: ['kind', 'preset', 'workSec', 'recoverySec', 'rounds', 'includeFinalRecovery', 'sequenceMode'],
    AMRAP: ['kind', 'durationSec'],
    ForTime: ['kind', 'targetRounds', 'timeCapSec'],
    FixedRounds: ['kind', 'rounds', 'timeCapSec'],
    Ladder: ['kind', 'timeCapSec', 'steps'],
    Chipper: ['kind', 'timeCapSec'],
  };
  const allowed = allowedByKind[protocol.kind];
  if (!allowed) return [...errors, 'Block protocol kind is not supported.'];
  rejectUnknownFields(protocol, allowed, `${protocol.kind} protocol`, errors);
  switch (protocol.kind) {
    case 'RepeatingInterval': {
      if (!positiveInteger(protocol.intervalSec) || !positiveInteger(protocol.intervalCount) || protocol.intervalCount > MAX_PROTOCOL_UNITS || !['RotateExercises', 'FullBlock'].includes(protocol.sequenceMode)) errors.push('Invalid RepeatingInterval prescription.');
      const presetSeconds = protocol.preset ? { EMOM: 60, E2MOM: 120, E3MOM: 180 }[protocol.preset] : null;
      if (protocol.preset !== undefined && presetSeconds === undefined) errors.push('RepeatingInterval preset must be EMOM, E2MOM, or E3MOM.');
      if (presetSeconds !== null && presetSeconds !== undefined && presetSeconds !== protocol.intervalSec) errors.push('RepeatingInterval preset does not match intervalSec.');
      break;
    }
    case 'WorkRecovery':
      if (!positiveInteger(protocol.workSec) || !positiveInteger(protocol.recoverySec) || !positiveInteger(protocol.rounds) || protocol.rounds > MAX_PROTOCOL_UNITS || typeof protocol.includeFinalRecovery !== 'boolean' || !['RotateExercises', 'FullBlock'].includes(protocol.sequenceMode)) errors.push('Invalid WorkRecovery prescription.');
      if (protocol.preset !== undefined && protocol.preset !== 'Tabata') errors.push('WorkRecovery preset must be Tabata when supplied.');
      if (protocol.preset === 'Tabata' && (protocol.workSec !== 20 || protocol.recoverySec !== 10 || protocol.rounds !== 8 || !protocol.includeFinalRecovery)) errors.push('Tabata must be 20 seconds work, 10 seconds rest, 8 rounds, including final rest.');
      break;
    case 'AMRAP':
      if (!positiveInteger(protocol.durationSec)) errors.push('AMRAP requires a positive durationSec.');
      break;
    case 'ForTime':
      if (!positiveInteger(protocol.targetRounds) || protocol.targetRounds > MAX_PROTOCOL_UNITS || !nullableCap(protocol.timeCapSec)) errors.push('Invalid ForTime prescription.');
      break;
    case 'FixedRounds':
      if (!positiveInteger(protocol.rounds) || protocol.rounds > MAX_PROTOCOL_UNITS || !nullableCap(protocol.timeCapSec)) errors.push('Invalid FixedRounds prescription.');
      break;
    case 'Ladder':
      if (!nullableCap(protocol.timeCapSec) || !Array.isArray(protocol.steps) || !protocol.steps.length || protocol.steps.length > MAX_PROTOCOL_UNITS) errors.push(`Ladder requires 1 through ${MAX_PROTOCOL_UNITS} finite steps and a valid optional cap.`);
      for (const step of Array.isArray(protocol.steps) ? protocol.steps : []) {
        if (!rejectUnknownFields(step, ['targets'], 'Ladder step', errors) || !Array.isArray(step.targets) || !step.targets.length || step.targets.length > MAX_PROTOCOL_EXERCISES) {
          errors.push('Each ladder step must contain a finite non-empty targets list.');
          continue;
        }
        for (const target of step.targets) {
          rejectUnknownFields(target, ['exerciseOrderInBlock', 'targetReps'], 'Ladder target', errors);
          if (!orders.includes(target.exerciseOrderInBlock) || !positiveInteger(target.targetReps)) errors.push('Ladder targets must identify a block exercise and positive reps.');
        }
        if (new Set(step.targets.map(target => target.exerciseOrderInBlock)).size !== step.targets.length) errors.push('Ladder steps cannot repeat an exercise target.');
      }
      break;
    case 'Chipper':
      if (!nullableCap(protocol.timeCapSec)) errors.push('Invalid Chipper time cap.');
      break;
  }
  const totalDuration = protocolTotalDurationSec(protocol);
  if (totalDuration !== null && (!Number.isSafeInteger(totalDuration) || totalDuration > MAX_PROTOCOL_DURATION_SEC)) errors.push(`Protocol total duration must not exceed ${MAX_PROTOCOL_DURATION_SEC} seconds.`);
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
    case 'Cluster':
    case 'RestPause': return null;
  }
}

export function protocolElapsedSec(attempt: ProtocolAttempt, nowMs: number): number {
  const endMs = attempt.pausedAtMs ?? attempt.boundaryAtMs ?? attempt.resolvedAtMs ?? attempt.cancelledAtMs ?? nowMs;
  return Math.max(0, Math.floor((endMs - attempt.startedAtMs - attempt.accumulatedPauseMs) / 1000));
}

export function deriveProtocolView(protocol: BlockProtocol | IntraSetProtocol, attempt: ProtocolAttempt | null, exerciseCount: number, nowMs: number): DerivedProtocolView {
  const clockOwning = isClockOwningProtocol(protocol);
  const unitCount = protocolUnitCount(protocol, exerciseCount);
  if (!attempt) return { state: 'NotStarted', phase: 'Manual', elapsedSec: 0, remainingSec: protocolTotalDurationSec(protocol), position: null, exerciseOrderInBlock: null, nextExerciseOrderInBlock: null, withinUnitPosition: null, confirmedThroughPosition: 0, clockOwning };
  const elapsedSec = protocolElapsedSec(attempt, nowMs);
  const totalSec = protocolTotalDurationSec(protocol);
  const finishedByClock = totalSec !== null && elapsedSec >= totalSec;
  const state = attempt.state === 'Running' && finishedByClock ? 'AwaitingResolution' : attempt.state;
  const confirmedThroughPosition = Number(attempt.confirmedThroughPosition ?? 0);
  const base = { state, elapsedSec, remainingSec: totalSec === null ? null : Math.max(0, totalSec - elapsedSec), position: attempt.manualPosition, exerciseOrderInBlock: null as number | null, nextExerciseOrderInBlock: null as number | null, withinUnitPosition: null as number | null, confirmedThroughPosition, clockOwning };
  if (state === 'CancelledReset' || state === 'Resolved') return { ...base, phase: 'Manual' };
  if (finishedByClock || state === 'AwaitingResolution') return { ...base, phase: 'Finished', position: attempt.manualPosition ?? unitCount };
  if (protocol.kind === 'Cluster' || protocol.kind === 'RestPause') {
    const position = Math.min(attempt.manualPosition ?? 1, unitCount ?? 1);
    const recoveryElapsed = Math.max(0, Math.floor((nowMs - attempt.phaseStartedAtMs) / 1000));
    const isRecovery = confirmedThroughPosition > 0 && confirmedThroughPosition < (unitCount ?? 1) && recoveryElapsed < protocol.recoverySec;
    return { ...base, phase: isRecovery ? 'Rest' : 'Work', position, remainingSec: isRecovery ? Math.max(0, protocol.recoverySec - recoveryElapsed) : null, exerciseOrderInBlock: 1, withinUnitPosition: isRecovery ? recoveryElapsed : null };
  }
  if (protocol.kind === 'RepeatingInterval') {
    const intervalIndex = Math.min(protocol.intervalCount - 1, Math.floor(elapsedSec / protocol.intervalSec));
    const current = protocol.sequenceMode === 'RotateExercises' ? (intervalIndex % exerciseCount) + 1 : 1;
    const withinInterval = elapsedSec % protocol.intervalSec;
    return { ...base, phase: 'Work', position: intervalIndex + 1, remainingSec: protocol.intervalSec - withinInterval, exerciseOrderInBlock: current, nextExerciseOrderInBlock: protocol.sequenceMode === 'RotateExercises' ? ((intervalIndex + 1) % exerciseCount) + 1 : null, withinUnitPosition: withinInterval, confirmedThroughPosition: intervalIndex };
  }
  if (protocol.kind === 'WorkRecovery') {
    const cycleSec = protocol.workSec + protocol.recoverySec;
    const roundIndex = Math.min(protocol.rounds - 1, Math.floor(elapsedSec / cycleSec));
    const cyclePosition = elapsedSec % cycleSec;
    const isWork = cyclePosition < protocol.workSec;
    const current = protocol.sequenceMode === 'RotateExercises' ? (roundIndex % exerciseCount) + 1 : 1;
    const withinPhase = isWork ? cyclePosition : cyclePosition - protocol.workSec;
    const phaseDuration = isWork ? protocol.workSec : protocol.recoverySec;
    return { ...base, phase: isWork ? 'Work' : 'Rest', position: roundIndex + 1, remainingSec: phaseDuration - withinPhase, exerciseOrderInBlock: isWork ? current : null, nextExerciseOrderInBlock: isWork ? (protocol.sequenceMode === 'RotateExercises' ? ((roundIndex + 1) % exerciseCount) + 1 : 1) : current, withinUnitPosition: withinPhase, confirmedThroughPosition: roundIndex };
  }
  const manualPosition = Math.min(attempt.manualPosition ?? 1, unitCount ?? 1);
  const exerciseOrder = protocol.kind === 'Chipper' ? manualPosition : protocol.kind === 'Ladder' ? (protocol.steps[manualPosition - 1]?.targets[0]?.exerciseOrderInBlock ?? null) : 1;
  return { ...base, phase: protocol.kind === 'AMRAP' || protocol.kind === 'ForTime' ? 'Elapsed' : 'Manual', position: protocol.kind === 'AMRAP' ? null : manualPosition, exerciseOrderInBlock: exerciseOrder };
}

export function boundaryFromView(view: DerivedProtocolView): ProtocolBoundary {
  return { elapsedSec: view.elapsedSec, phase: view.phase, position: view.position, exerciseOrderInBlock: view.exerciseOrderInBlock, withinUnitPosition: view.withinUnitPosition, confirmedThroughPosition: view.confirmedThroughPosition };
}

/** Preserve the final active phase/position when a clock-derived view has moved to Finished. */
export function resolutionBoundaryFromView(protocol: BlockProtocol | IntraSetProtocol, view: DerivedProtocolView, exerciseCount: number): ProtocolBoundary {
  const boundary = boundaryFromView(view);
  if (view.phase !== 'Finished') return boundary;
  if (protocol.kind === 'RepeatingInterval') {
    const position = protocol.intervalCount;
    const orders = expectedExerciseOrders(protocol, position, exerciseCount);
    return { ...boundary, phase: 'Work', position, exerciseOrderInBlock: orders.length === 1 ? orders[0] : null, withinUnitPosition: protocol.intervalSec, confirmedThroughPosition: position };
  }
  if (protocol.kind === 'WorkRecovery') {
    const position = protocol.rounds;
    const finalRest = protocol.includeFinalRecovery;
    const orders = expectedExerciseOrders(protocol, position, exerciseCount);
    return { ...boundary, phase: finalRest ? 'Rest' : 'Work', position, exerciseOrderInBlock: finalRest ? null : orders.length === 1 ? orders[0] : null, withinUnitPosition: finalRest ? protocol.recoverySec : protocol.workSec, confirmedThroughPosition: position };
  }
  if (protocol.kind === 'AMRAP' || protocol.kind === 'ForTime') return { ...boundary, phase: 'Elapsed' };
  return boundary;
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
