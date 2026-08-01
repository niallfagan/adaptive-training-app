import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { AlertTriangle, Check, Pause, Play, X } from 'lucide-react';
import { db, functions } from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { BlockProtocol, IntraSetProtocol, ProtocolActual, ProtocolAttempt, ProtocolUnitResult, ProtocolUnitStatus } from '../../shared/protocols';
import { deriveProtocolView, expectedExerciseOrders, supportsManualProgression } from '../../shared/protocols';
import type { StructuredProtocolBlock, StructuredProtocolExercise, StructuredProtocolSet, WorkoutRecord } from '../types';

interface Props {
  workout: WorkoutRecord;
  eligibleWorkouts: WorkoutRecord[];
  selectedWorkoutId: string | null;
  onSelectWorkout: (workoutId: string) => void;
  onWorkoutChanged: () => Promise<void> | void;
}

type ResolutionCommand = 'resolve_as_prescribed' | 'finish_early' | 'record_exception';
type ExceptionDraft = Record<number, { selected: boolean; actualReps: string; actualLoadValue: string; actualDurationSec: string; actualRPE: string; exerciseNotes: string }>;
type ManualActualDraft = { actualReps: string; actualLoadValue: string; actualDurationSec: string; actualRPE: string };

const UNIT_STATUSES: ProtocolUnitStatus[] = ['Recorded', 'Missed', 'Skipped', 'Unrecorded'];
const controlProtocol = httpsCallable(functions, 'controlStructuredProtocol');
const startWorkout = httpsCallable(functions, 'startStructuredWorkout');
const finishWorkout = httpsCallable(functions, 'finishStructuredWorkout');
const saveExerciseNotes = httpsCallable(functions, 'saveStructuredExerciseNotes');

function formatClock(seconds: number | null): string {
  if (seconds === null) return '--:--';
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function protocolSummary(block: StructuredProtocolBlock): string {
  const protocol = block.protocol;
  if (!protocol) return block.blockType;
  switch (protocol.kind) {
    case 'RepeatingInterval': return `${protocol.preset ?? 'Interval'} · ${protocol.intervalCount} × ${protocol.intervalSec}s`;
    case 'WorkRecovery': return `${protocol.preset ?? 'Work / Recovery'} · ${protocol.rounds} rounds · ${protocol.workSec}s / ${protocol.recoverySec}s`;
    case 'AMRAP': return `AMRAP · ${formatClock(protocol.durationSec)}`;
    case 'ForTime': return `${protocol.targetRounds} rounds for time${protocol.timeCapSec ? ` · ${formatClock(protocol.timeCapSec)} cap` : ''}`;
    case 'FixedRounds': return `${protocol.rounds} fixed rounds${protocol.timeCapSec ? ` · ${formatClock(protocol.timeCapSec)} cap` : ''}`;
    case 'Ladder': return `${protocol.steps.length} ladder steps${protocol.timeCapSec ? ` · ${formatClock(protocol.timeCapSec)} cap` : ''}`;
    case 'Chipper': return `Chipper${protocol.timeCapSec ? ` · ${formatClock(protocol.timeCapSec)} cap` : ''}`;
  }
}

function findExercise(block: StructuredProtocolBlock, order: number | null): StructuredProtocolExercise | null {
  if (order === null) return null;
  return block.exercises.find(exercise => exercise.exerciseOrderInBlock === order) ?? null;
}

function ManualUnitEditor({ protocol, exercises, position, unitLabel, initial, busy, submitLabel, onSubmit }: {
  protocol: BlockProtocol | IntraSetProtocol;
  exercises: StructuredProtocolExercise[];
  position: number;
  unitLabel: string;
  initial?: ProtocolUnitResult;
  busy: boolean;
  submitLabel: string;
  onSubmit: (status: ProtocolUnitStatus, actuals: ProtocolActual[]) => Promise<void> | void;
}) {
  const [status, setStatus] = useState<ProtocolUnitStatus>(initial?.status ?? 'Recorded');
  const [drafts, setDrafts] = useState<Record<number, ManualActualDraft>>(() => Object.fromEntries(exercises.map(exercise => {
    const actual = initial?.actuals.find(item => item.exerciseOrderInBlock === exercise.exerciseOrderInBlock);
    return [exercise.exerciseOrderInBlock, {
      actualReps: actual?.actualReps?.toString() ?? '',
      actualLoadValue: actual?.actualLoadValue?.toString() ?? '',
      actualDurationSec: actual?.actualDurationSec?.toString() ?? '',
      actualRPE: actual?.actualRPE?.toString() ?? '',
    }];
  })));
  const acceptsActuals = status === 'Recorded' || status === 'Missed';
  const save = () => {
    const actuals = acceptsActuals ? exercises.map(exercise => {
      const draft = drafts[exercise.exerciseOrderInBlock];
      return {
        exerciseOrderInBlock: exercise.exerciseOrderInBlock,
        ...(draft.actualReps === '' ? {} : { actualReps: Number(draft.actualReps) }),
        ...(draft.actualLoadValue === '' ? {} : { actualLoadValue: Number(draft.actualLoadValue), actualLoadUnit: exercise.targetLoadUnit }),
        ...(draft.actualDurationSec === '' ? {} : { actualDurationSec: Number(draft.actualDurationSec) }),
        ...(draft.actualRPE === '' ? {} : { actualRPE: Number(draft.actualRPE) }),
      };
    }).filter(actual => Object.keys(actual).length > 1) : [];
    return onSubmit(status, actuals);
  };
  const update = (order: number, field: keyof ManualActualDraft, value: string) => setDrafts(current => ({ ...current, [order]: { ...current[order], [field]: value } }));
  return <div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
    <label className="block text-xs font-black">{unitLabel} outcome<select aria-label={`${unitLabel} outcome`} value={status} onChange={event => setStatus(event.target.value as ProtocolUnitStatus)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900">{UNIT_STATUSES.map(value => <option key={value}>{value}</option>)}</select></label>
    {acceptsActuals && exercises.map(exercise => {
      const draft = drafts[exercise.exerciseOrderInBlock];
      return <fieldset key={exercise.workoutExerciseId} className="space-y-2"><legend className="text-xs font-bold text-zinc-500">{exercise.exerciseNameSnapshot} actuals (optional)</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="text-xs font-bold">Reps<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual reps`} type="number" min="0" value={draft.actualReps} onChange={event => update(exercise.exerciseOrderInBlock, 'actualReps', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>
        {exercise.targetLoadUnit && <label className="text-xs font-bold">Load {exercise.targetLoadUnit}<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual load`} type="number" min="0" step="0.5" value={draft.actualLoadValue} onChange={event => update(exercise.exerciseOrderInBlock, 'actualLoadValue', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}
        {protocol.kind !== 'Cluster' && protocol.kind !== 'RestPause' && <label className="text-xs font-bold">Seconds<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual duration`} type="number" min="0" value={draft.actualDurationSec} onChange={event => update(exercise.exerciseOrderInBlock, 'actualDurationSec', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}
        <label className="text-xs font-bold">RPE<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual RPE`} type="number" min="1" max="10" step="0.5" value={draft.actualRPE} onChange={event => update(exercise.exerciseOrderInBlock, 'actualRPE', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>
      </div></fieldset>;
    })}
    {!acceptsActuals && <p className="text-xs text-zinc-500">Skipped and unrecorded outcomes do not accept actual performance values.</p>}
    <button onClick={() => void save()} disabled={busy} className="w-full rounded-lg bg-zinc-950 px-3 py-2 text-xs font-black text-white dark:bg-white dark:text-zinc-950">{submitLabel}</button>
  </div>;
}

export default function StructuredWorkoutRunner({ workout, eligibleWorkouts, selectedWorkoutId, onSelectWorkout, onWorkoutChanged }: Props) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState<StructuredProtocolBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOwner, setBusyOwner] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [resolutionBlockId, setResolutionBlockId] = useState<string | null>(null);
  const [resolutionCommand, setResolutionCommand] = useState<ResolutionCommand>('record_exception');
  const [exceptionDraft, setExceptionDraft] = useState<ExceptionDraft>({});
  const [completedRounds, setCompletedRounds] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [sessionRPE, setSessionRPE] = useState('');
  const [workoutNotes, setWorkoutNotes] = useState('');

  const loadBlocks = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const snapshots = await getDocs(query(collection(db, 'users', user.uid, 'workouts', workout.workoutId, 'blocks'), orderBy('blockOrder', 'asc')));
      const loaded: StructuredProtocolBlock[] = [];
      for (const blockSnapshot of snapshots.docs) {
        const exercises: StructuredProtocolExercise[] = [];
        const exerciseSnapshots = await getDocs(query(collection(blockSnapshot.ref, 'exercises'), orderBy('exerciseOrderInBlock', 'asc')));
        for (const exerciseSnapshot of exerciseSnapshots.docs) {
          const sets: StructuredProtocolSet[] = [];
          const setSnapshots = await getDocs(query(collection(exerciseSnapshot.ref, 'sets'), orderBy('setNumber', 'asc')));
          for (const setSnapshot of setSnapshots.docs) {
            const set = setSnapshot.data() as StructuredProtocolSet;
            let attempt: ProtocolAttempt | null = null;
            if (set.currentAttemptId) {
              const attemptSnapshot = await getDoc(doc(db, 'users', user.uid, 'workouts', workout.workoutId, 'protocolAttempts', set.currentAttemptId));
              if (attemptSnapshot.exists()) attempt = attemptSnapshot.data() as ProtocolAttempt;
            }
            sets.push({ ...set, attempt });
          }
          exercises.push({ ...(exerciseSnapshot.data() as Omit<StructuredProtocolExercise, 'sets'>), sets });
        }
        const block = blockSnapshot.data() as Omit<StructuredProtocolBlock, 'exercises' | 'attempt'>;
        let attempt: ProtocolAttempt | null = null;
        if (block.currentAttemptId) {
          const attemptSnapshot = await getDoc(doc(db, 'users', user.uid, 'workouts', workout.workoutId, 'protocolAttempts', block.currentAttemptId));
          if (attemptSnapshot.exists()) attempt = attemptSnapshot.data() as ProtocolAttempt;
        }
        loaded.push({ ...block, exercises, attempt });
      }
      setBlocks(loaded);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }, [user, workout.workoutId]);

  useEffect(() => { void loadBlocks(); }, [loadBlocks]);
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const unresolvedCount = useMemo(() => blocks.reduce((count, block) => count
    + (block.protocol && !['Resolved', 'Skipped'].includes(block.lifecycleState) ? 1 : 0)
    + block.exercises.reduce((subtotal, exercise) => subtotal + exercise.sets.filter(set => set.protocol && !['Resolved', 'Skipped'].includes(set.lifecycleState ?? 'NotStarted')).length, 0), 0), [blocks]);

  const runCommand = async (block: StructuredProtocolBlock, command: string, options?: { actuals?: ProtocolActual[]; manualPosition?: number; unitStatus?: ProtocolUnitStatus; aggregate?: { completedRounds: number; partialRoundActuals: ProtocolActual[] } }, setOwner?: { exerciseId: string; setId: string }) => {
    const ownerKey = setOwner ? `${block.blockId}/${setOwner.exerciseId}/${setOwner.setId}` : block.blockId;
    const attempt = setOwner ? block.exercises.find(exercise => exercise.workoutExerciseId === setOwner.exerciseId)?.sets.find(set => set.setId === setOwner.setId)?.attempt : block.attempt;
    setBusyOwner(ownerKey);
    setError(null);
    try {
      await controlProtocol({ workoutId: workout.workoutId, owner: setOwner ? { scope: 'Set', blockId: block.blockId, ...setOwner } : { scope: 'Block', blockId: block.blockId }, command, expectedAttemptId: command === 'start' ? undefined : attempt?.attemptId, ...options });
      setResolutionBlockId(null);
      await loadBlocks();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
    }
  };

  const openResolution = (block: StructuredProtocolBlock, command: ResolutionCommand) => {
    const draft: ExceptionDraft = {};
    for (const exercise of block.exercises) draft[exercise.exerciseOrderInBlock] = { selected: block.exercises.length === 1, actualReps: '', actualLoadValue: '', actualDurationSec: '', actualRPE: '', exerciseNotes: exercise.exerciseNotes };
    setExceptionDraft(draft);
    setResolutionCommand(command);
    setCompletedRounds('');
    setResolutionBlockId(block.blockId);
  };

  const submitResolution = async (block: StructuredProtocolBlock) => {
    const selected = Object.entries(exceptionDraft).filter(([, draft]) => draft.selected);
    if (block.exercises.length > 1 && block.protocol?.kind !== 'AMRAP' && !selected.length) {
      setError('Select at least one affected exercise.');
      return;
    }
    const actuals: ProtocolActual[] = selected.map(([order, draft]) => ({
      exerciseOrderInBlock: Number(order),
      ...(draft.actualReps === '' ? {} : { actualReps: Number(draft.actualReps) }),
      ...(draft.actualLoadValue === '' ? {} : { actualLoadValue: Number(draft.actualLoadValue), actualLoadUnit: findExercise(block, Number(order))?.targetLoadUnit ?? null }),
      ...(draft.actualDurationSec === '' ? {} : { actualDurationSec: Number(draft.actualDurationSec) }),
      ...(draft.actualRPE === '' ? {} : { actualRPE: Number(draft.actualRPE) }),
    })).filter(actual => Object.keys(actual).length > 1);
    for (const [order, draft] of selected) {
      const exercise = findExercise(block, Number(order));
      if (exercise && draft.exerciseNotes !== exercise.exerciseNotes) await saveExerciseNotes({ workoutId: workout.workoutId, blockId: block.blockId, exerciseId: exercise.workoutExerciseId, exerciseNotes: draft.exerciseNotes });
    }
    if (block.protocol?.kind === 'AMRAP' && (!Number.isInteger(Number(completedRounds)) || Number(completedRounds) < 0)) {
      setError('Enter the completed AMRAP round count.');
      return;
    }
    await runCommand(block, resolutionCommand, block.protocol?.kind === 'AMRAP'
      ? { aggregate: { completedRounds: Number(completedRounds), partialRoundActuals: actuals } }
      : { actuals });
  };

  const startCurrentWorkout = async () => {
    setBusyOwner('workout');
    try {
      await startWorkout({ workoutId: workout.workoutId });
      await onWorkoutChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
    }
  };

  const finishCurrentWorkout = async (skipUnresolved: boolean) => {
    setBusyOwner('finish');
    try {
      await finishWorkout({ workoutId: workout.workoutId, skipUnresolved, sessionRPE: sessionRPE ? Number(sessionRPE) : null, workoutNotes, howFeltPainIssues: '' });
      setFinishOpen(false);
      await onWorkoutChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
    }
  };

  const renderNoteEditor = (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise) => (
    <label className="block text-xs font-bold text-zinc-500">{exercise.exerciseNameSnapshot} notes<textarea aria-label={`${exercise.exerciseNameSnapshot} exercise notes`} defaultValue={exercise.exerciseNotes} disabled={workout.workoutStatus !== 'In Progress'} onBlur={event => { if (event.target.value !== exercise.exerciseNotes) void saveExerciseNotes({ workoutId: workout.workoutId, blockId: block.blockId, exerciseId: exercise.workoutExerciseId, exerciseNotes: event.target.value }).then(loadBlocks).catch(reason => setError(reason instanceof Error ? reason.message : String(reason))); }} className="mt-1 w-full rounded-xl border border-zinc-200 bg-white p-2 text-sm font-normal text-zinc-800 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200" /></label>
  );

  const renderSetProtocol = (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise, set: StructuredProtocolSet) => {
    if (!set.protocol) return null;
    const owner = { exerciseId: exercise.workoutExerciseId, setId: set.setId };
    const busy = busyOwner === `${block.blockId}/${owner.exerciseId}/${owner.setId}`;
    const view = deriveProtocolView(set.protocol, set.attempt ?? null, 1, nowMs);
    const state = view.state === 'AwaitingResolution' ? 'AwaitingResolution' : (set.lifecycleState ?? 'NotStarted');
    const segments = set.protocol.kind === 'Cluster' ? set.protocol.segmentReps : [set.protocol.initialReps, ...set.protocol.miniSetReps];
    const position = Math.min(view.position ?? 1, segments.length);
    const allRecorded = set.attempt?.unitResults?.length === segments.length && set.attempt.unitResults.every(unit => unit.status === 'Recorded');
    const setExercise = { ...exercise, exerciseOrderInBlock: 1 };
    return <div key={set.setId} data-testid={`set-protocol-${set.setId}`} className="mt-4 space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/15">
      <div className="flex items-center justify-between"><div><p className="font-mono text-[10px] font-black uppercase tracking-widest text-orange-600">{set.protocol.kind === 'Cluster' ? 'Cluster set' : 'Fixed rest-pause'}</p><p className="font-black">Set {set.setNumber} · {segments.join(' + ')} reps</p></div>{state === 'Resolved' && <Check className="h-5 w-5 text-emerald-600" />}</div>
      {['Running', 'Paused', 'AwaitingResolution'].includes(state) && <div aria-live="polite" className="rounded-xl bg-white p-4 text-center dark:bg-zinc-900"><p className="font-mono text-xs font-black uppercase tracking-widest text-orange-600">{view.phase === 'Finished' ? 'Finished!' : view.phase}</p><p className="mt-1 font-mono text-4xl font-black tabular-nums">{formatClock(view.remainingSec)}</p><p className="mt-1 text-xs font-bold text-zinc-500">Segment <span className="text-xl text-orange-600">{position}</span> of {segments.length} · {segments[position - 1]} reps</p></div>}
      {(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === 'In Progress' && <button onClick={() => runCommand(block, 'start', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-zinc-950 px-4 py-3 font-black text-white dark:bg-white dark:text-zinc-950">Start {set.protocol.kind}</button>}
      {state === 'Running' && view.phase === 'Work' && <div className="space-y-2"><ManualUnitEditor key={`${set.currentAttemptId}-${position}`} protocol={set.protocol} exercises={[setExercise]} position={position} unitLabel={`Segment ${position}`} busy={busy} submitLabel="Record segment" onSubmit={(unitStatus, actuals) => runCommand(block, 'advance', { manualPosition: position, unitStatus, actuals }, owner)} /><button onClick={() => runCommand(block, 'pause', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900">Pause</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-red-50 px-3 py-2 font-black text-red-700">Cancel</button></div>}
      {state === 'Running' && view.phase === 'Rest' && <div className="grid grid-cols-2 gap-2"><button onClick={() => runCommand(block, 'pause', undefined, owner)} disabled={busy} className="rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900">Pause</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={busy} className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-700">Cancel</button></div>}
      {state === 'Paused' && <div className="space-y-2"><p className="text-center text-xs font-bold text-amber-700">Paused. “I’m finished” preserves an early partial result.</p><button onClick={() => runCommand(block, 'resume', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">Resume</button><div className="grid grid-cols-2 gap-2"><button onClick={() => runCommand(block, 'finish_early', undefined, owner)} disabled={busy} className="rounded-xl bg-zinc-200 px-3 py-2 font-black">I&apos;m finished</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={busy} className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-700">Cancel</button></div></div>}
      {state === 'AwaitingResolution' && <button onClick={() => runCommand(block, allRecorded ? 'resolve_as_prescribed' : 'record_exception', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">{allRecorded ? 'Confirm as prescribed' : 'Save recorded outcomes'}</button>}
      {state === 'Resolved' && <div className="space-y-2"><p className="text-sm font-bold">{set.result?.category}</p>{set.result?.unitResults.map(unit => <ManualUnitEditor key={`${unit.position}-${unit.recordedAtMs}-${unit.status}`} protocol={set.protocol!} exercises={[setExercise]} position={unit.position} unitLabel={`Correct segment ${unit.position}`} initial={unit} busy={busy} submitLabel="Save correction" onSubmit={(unitStatus, actuals) => runCommand(block, 'record_unit', { manualPosition: unit.position, unitStatus, actuals }, owner)} />)}</div>}
      {state === 'CancelledReset' && <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-bold text-red-700">Cancelled / reset</p>}
    </div>;
  };

  return <div className="space-y-6" data-testid="structured-workout-runner">
    {eligibleWorkouts.length > 1 && <label className="block rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900"><span className="mb-2 block font-bold">Today&apos;s workout</span><select aria-label="Today's workout" value={selectedWorkoutId ?? workout.workoutId} onChange={event => onSelectWorkout(event.target.value)} className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950">{eligibleWorkouts.map(item => <option key={item.workoutId} value={item.workoutId}>{item.workoutName} ({item.workoutStatus})</option>)}</select></label>}
    <header className="space-y-2 border-b border-zinc-200 pb-5 dark:border-zinc-800"><p className="font-mono text-xs font-bold uppercase tracking-widest text-orange-600">Structured session · schema 4</p><h1 className="text-3xl font-black tracking-tight">{workout.workoutName}</h1><p className="text-sm text-zinc-500">{workout.workoutDate} · {workout.workoutType} · {workout.workoutStatus}</p>{workout.coachSummary && <p className="max-w-3xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{workout.coachSummary}</p>}</header>
    {error && <div role="alert" className="flex gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><AlertTriangle className="h-5 w-5 shrink-0" />{error}</div>}
    {workout.workoutStatus === 'Planned' && <button onClick={startCurrentWorkout} disabled={busyOwner !== null} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white dark:bg-white dark:text-zinc-950"><Play className="h-5 w-5 fill-current" />Start Workout</button>}
    {loading ? <p className="py-10 text-center text-sm text-zinc-500">Loading protocol prescription…</p> : blocks.map(block => {
      const view = block.protocol ? deriveProtocolView(block.protocol, block.attempt, Math.max(1, block.exercises.length), nowMs) : null;
      const state = view?.state === 'AwaitingResolution' ? 'AwaitingResolution' : block.lifecycleState;
      const busy = busyOwner === block.blockId;
      const manual = !!block.protocol && supportsManualProgression(block.protocol);
      const position = view?.position ?? 1;
      const unitOrders = block.protocol ? expectedExerciseOrders(block.protocol, position, Math.max(1, block.exercises.length)) : [];
      const allRecorded = !!block.attempt && !!block.protocol && block.attempt.unitResults.length > 0 && block.attempt.unitResults.length === (block.result?.prescribedUnitCount ?? (block.protocol.kind === 'ForTime' ? block.protocol.targetRounds : block.protocol.kind === 'FixedRounds' ? block.protocol.rounds : block.protocol.kind === 'Ladder' ? block.protocol.steps.length : block.protocol.kind === 'Chipper' ? block.exercises.length : 0)) && block.attempt.unitResults.every(unit => unit.status === 'Recorded');
      const activeExercise = findExercise(block, view?.exerciseOrderInBlock ?? null);
      const nextExercise = findExercise(block, view?.nextExerciseOrderInBlock ?? null);
      return <section key={block.blockId} data-testid={`protocol-block-${block.blockId}`} className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-2 border-b border-zinc-100 p-5 dark:border-zinc-800"><p className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">Block {block.blockLabel ?? block.blockOrder} · {block.blockType}</p><h2 className="text-xl font-black">{block.blockTitle || block.exercises.map(exercise => exercise.exerciseNameSnapshot).join(' / ')}</h2><p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">{protocolSummary(block)}</p>{block.blockDescription && <p className="text-sm text-zinc-500">{block.blockDescription}</p>}</div>
        <div className="space-y-5 p-5">
          {block.protocol ? <>
            {['Running', 'Paused', 'AwaitingResolution'].includes(state) && view && <div aria-live="polite" className="space-y-2 text-center"><p className="font-mono text-sm font-black uppercase tracking-widest text-orange-600">{view.phase === 'Finished' ? 'Finished!' : state === 'Paused' ? 'Paused' : view.phase}</p><p className="font-mono text-6xl font-black tabular-nums">{formatClock(view.phase === 'Elapsed' || view.phase === 'Manual' ? view.elapsedSec : view.remainingSec)}</p>{view.position !== null && <p className="text-sm font-bold text-zinc-500">{block.protocol.kind === 'Ladder' ? 'Step' : block.protocol.kind === 'Chipper' ? 'Item' : 'Round / interval'} <span className="text-3xl font-black text-orange-600">{view.position}</span></p>}</div>}
            {activeExercise && ['Running', 'Paused'].includes(state) && view?.phase !== 'Rest' && <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/60"><p className="font-mono text-[10px] font-black uppercase tracking-widest text-orange-600">Current work</p><p className="font-black">{activeExercise.exerciseNameSnapshot}</p><p className="mt-1 text-sm text-zinc-500">{activeExercise.coachingCues}</p></div>}
            {nextExercise && nextExercise.workoutExerciseId !== activeExercise?.workoutExerciseId && state === 'Running' && <p className="text-center text-xs font-bold text-zinc-500">Next: {nextExercise.exerciseNameSnapshot}</p>}
            {(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === 'In Progress' && <button onClick={() => runCommand(block, 'start')} disabled={busy} className="w-full rounded-2xl bg-zinc-950 px-5 py-4 font-black text-white dark:bg-white dark:text-zinc-950">Start Protocol</button>}
            {state === 'Running' && manual && <ManualUnitEditor key={`${block.currentAttemptId}-${position}`} protocol={block.protocol} exercises={unitOrders.map(order => findExercise(block, order)).filter((exercise): exercise is StructuredProtocolExercise => exercise !== null)} position={position} unitLabel={`${block.protocol.kind === 'Ladder' ? 'Step' : block.protocol.kind === 'Chipper' ? 'Item' : 'Round'} ${position}`} busy={busy} submitLabel="Record outcome" onSubmit={(unitStatus, actuals) => runCommand(block, 'advance', { manualPosition: position, unitStatus, actuals })} />}
            {state === 'Running' && <div className="grid grid-cols-2 gap-3"><button onClick={() => runCommand(block, 'pause')} disabled={busy} className="rounded-2xl bg-amber-100 px-5 py-3 font-black text-amber-900"><Pause className="mr-2 inline h-4 w-4" />Pause</button><button onClick={() => runCommand(block, 'cancel')} disabled={busy} className="rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700"><X className="mr-2 inline h-4 w-4" />Cancel</button></div>}
            {state === 'Paused' && resolutionBlockId !== block.blockId && <div className="space-y-3"><p className="text-center text-sm font-bold text-amber-700">Paused. “I’m finished” records EarlyPartial and preserves this boundary.</p><button onClick={() => runCommand(block, 'resume')} disabled={busy} className="w-full rounded-2xl bg-emerald-100 px-5 py-3 font-black text-emerald-800">Resume</button><div className="grid grid-cols-2 gap-3"><button onClick={() => block.protocol?.kind === 'AMRAP' ? openResolution(block, 'finish_early') : runCommand(block, 'finish_early')} disabled={busy} className="rounded-2xl bg-zinc-200 px-4 py-3 font-black">I&apos;m finished</button><button onClick={() => openResolution(block, 'record_exception')} disabled={busy} className="rounded-2xl border border-zinc-300 px-4 py-3 font-black dark:border-zinc-700">Record exception</button></div><button onClick={() => runCommand(block, 'cancel')} disabled={busy} className="w-full rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700">Cancel</button></div>}
            {state === 'AwaitingResolution' && resolutionBlockId !== block.blockId && <div className="space-y-3">{block.protocol.kind === 'AMRAP' ? <><button onClick={() => openResolution(block, 'resolve_as_prescribed')} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800">Record AMRAP result</button><button onClick={() => openResolution(block, 'record_exception')} className="w-full rounded-2xl border px-5 py-3 font-black">Record exception</button></> : manual ? <button onClick={() => allRecorded ? runCommand(block, 'resolve_as_prescribed') : runCommand(block, 'record_exception')} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800">{allRecorded ? 'Confirm as prescribed' : 'Save recorded outcomes'}</button> : <><button onClick={() => runCommand(block, 'resolve_as_prescribed')} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800">I did it!</button><button onClick={() => openResolution(block, 'record_exception')} className="w-full rounded-2xl border px-5 py-3 font-black">Did not complete as prescribed</button></>}</div>}
            {state === 'Resolved' && <div className="space-y-3 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-950/50"><p className="font-black">{block.result?.category}</p>{block.result?.aggregate?.completedRounds !== null && block.result?.aggregate?.completedRounds !== undefined && <p className="text-sm">{block.result.aggregate.completedRounds} completed rounds</p>}{block.result?.unitResults?.map(unit => <ManualUnitEditor key={`${unit.position}-${unit.recordedAtMs}-${unit.status}`} protocol={block.protocol!} exercises={expectedExerciseOrders(block.protocol!, unit.position, Math.max(1, block.exercises.length)).map(order => findExercise(block, order)).filter((exercise): exercise is StructuredProtocolExercise => exercise !== null)} position={unit.position} unitLabel={`Correct ${unit.kind.toLowerCase()} ${unit.position}`} initial={unit} busy={busy} submitLabel="Save correction" onSubmit={(unitStatus, actuals) => runCommand(block, 'record_unit', { manualPosition: unit.position, unitStatus, actuals })} />)}</div>}
            {state === 'CancelledReset' && <p className="rounded-2xl bg-red-50 p-4 text-center text-sm font-bold text-red-700">Cancelled / reset. Start again when ready.</p>}
            {resolutionBlockId === block.blockId && <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/60"><h3 className="font-black">{resolutionCommand === 'resolve_as_prescribed' ? 'Record final result' : resolutionCommand === 'finish_early' ? 'Record early partial result' : 'Record exception'}</h3>{block.protocol.kind === 'AMRAP' && <label className="block text-xs font-bold">Completed rounds<input aria-label="AMRAP completed rounds" type="number" min="0" value={completedRounds} onChange={event => setCompletedRounds(event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}{block.exercises.map(exercise => { const draft = exceptionDraft[exercise.exerciseOrderInBlock]; if (!draft) return null; const update = (field: keyof typeof draft, value: string | boolean) => setExceptionDraft(current => ({ ...current, [exercise.exerciseOrderInBlock]: { ...current[exercise.exerciseOrderInBlock], [field]: value } })); return <fieldset key={exercise.workoutExerciseId} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><legend className="px-1 text-sm font-black">{block.exercises.length > 1 && <input aria-label={`Select ${exercise.exerciseNameSnapshot}`} type="checkbox" checked={draft.selected} onChange={event => update('selected', event.target.checked)} className="mr-2" />}{exercise.exerciseNameSnapshot}</legend>{draft.selected && <><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><label className="text-xs font-bold">Reps<input aria-label={`${exercise.exerciseNameSnapshot} actual reps`} type="number" min="0" value={draft.actualReps} onChange={event => update('actualReps', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Load {exercise.targetLoadUnit ?? ''}<input aria-label={`${exercise.exerciseNameSnapshot} actual load`} type="number" min="0" step="0.5" value={draft.actualLoadValue} onChange={event => update('actualLoadValue', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Seconds<input aria-label={`${exercise.exerciseNameSnapshot} actual duration`} type="number" min="0" value={draft.actualDurationSec} onChange={event => update('actualDurationSec', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">RPE<input aria-label={`${exercise.exerciseNameSnapshot} actual RPE`} type="number" min="1" max="10" step="0.5" value={draft.actualRPE} onChange={event => update('actualRPE', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label></div><label className="block text-xs font-bold">Exercise notes<textarea aria-label={`${exercise.exerciseNameSnapshot} exercise notes`} value={draft.exerciseNotes} onChange={event => update('exerciseNotes', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label></>}</fieldset>; })}<div className="grid grid-cols-2 gap-3"><button onClick={() => setResolutionBlockId(null)} className="rounded-xl border px-4 py-3 font-bold">Back</button><button onClick={() => submitResolution(block)} disabled={busy} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white dark:bg-white dark:text-zinc-950">Save</button></div></div>}
          </> : <div className="space-y-4"><p className="rounded-xl bg-zinc-50 p-3 text-sm text-zinc-500 dark:bg-zinc-950/50">Ordinary strength work uses static rest guidance and starts no protocol timer.</p>{block.exercises.map(exercise => <div key={exercise.workoutExerciseId} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-700"><h3 className="font-black">{exercise.exerciseNameSnapshot}</h3><p className="text-sm">{exercise.targetSets} × {exercise.targetReps}</p>{exercise.recommendedRestSec !== null && <p className="text-sm text-zinc-500">Rest guidance: {exercise.recommendedRestSec}s</p>}<p className="mt-2 text-sm text-zinc-500">{exercise.coachingCues}</p>{exercise.sets.map(set => renderSetProtocol(block, exercise, set))}{renderNoteEditor(block, exercise)}</div>)}</div>}
          {block.protocol && <div className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">{block.exercises.map(exercise => <div key={exercise.workoutExerciseId}><p className="mb-1 text-sm font-black">{exercise.exerciseNameSnapshot}</p><p className="mb-2 text-sm text-zinc-500">{exercise.coachingCues}</p>{renderNoteEditor(block, exercise)}</div>)}</div>}
        </div>
      </section>;
    })}
    {workout.workoutStatus === 'In Progress' && <button onClick={() => setFinishOpen(true)} className="w-full rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white dark:bg-white dark:text-zinc-950">Finish Workout</button>}
    {finishOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div role="dialog" aria-modal="true" aria-labelledby="structured-finish-title" className="w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900"><h2 id="structured-finish-title" className="text-xl font-black">Finish your session</h2>{unresolvedCount > 0 && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><strong>{unresolvedCount} protocol owner{unresolvedCount === 1 ? '' : 's'} unresolved.</strong> Recorded progress and actuals will be preserved; only the remaining unresolved work will be marked skipped.</div>}<label className="block text-sm font-bold">Session RPE<select value={sessionRPE} onChange={event => setSessionRPE(event.target.value)} className="mt-1 w-full rounded-xl border p-3 dark:border-zinc-700 dark:bg-zinc-950"><option value="">Not recorded</option>{[1,2,3,4,5,6,7,8,9,10].map(value => <option key={value}>{value}</option>)}</select></label><label className="block text-sm font-bold">Workout notes<textarea value={workoutNotes} onChange={event => setWorkoutNotes(event.target.value)} className="mt-1 w-full rounded-xl border p-3 dark:border-zinc-700 dark:bg-zinc-950" /></label><div className="grid grid-cols-2 gap-3"><button onClick={() => setFinishOpen(false)} className="rounded-xl border px-4 py-3 font-bold">Go Back</button><button onClick={() => finishCurrentWorkout(unresolvedCount > 0)} disabled={busyOwner === 'finish'} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white dark:bg-white dark:text-zinc-950">{unresolvedCount > 0 ? 'Mark Remaining Skipped & Finish' : 'Complete Workout'}</button></div></div></div>}
  </div>;
}
