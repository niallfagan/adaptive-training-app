import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { AlertTriangle, Check, Clock, Pause, Play, RotateCcw, X } from 'lucide-react';
import { db, functions } from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { ProtocolActual, ProtocolAttempt } from '../../shared/protocols';
import { deriveProtocolView, protocolTotalDurationSec } from '../../shared/protocols';
import type { StructuredProtocolBlock, StructuredProtocolExercise, StructuredProtocolSet, WorkoutRecord } from '../types';

interface Props {
  workout: WorkoutRecord;
  eligibleWorkouts: WorkoutRecord[];
  selectedWorkoutId: string | null;
  onSelectWorkout: (workoutId: string) => void;
  onWorkoutChanged: () => Promise<void> | void;
}

type ExceptionDraft = Record<number, { actualReps: string; actualLoadValue: string; actualDurationSec: string; actualRPE: string; notes: string }>;

const controlProtocol = httpsCallable(functions, 'controlStructuredProtocol');
const startWorkout = httpsCallable(functions, 'startStructuredWorkout');
const finishWorkout = httpsCallable(functions, 'finishStructuredWorkout');
const saveExerciseNotes = httpsCallable(functions, 'saveStructuredExerciseNotes');

function formatClock(seconds: number | null): string {
  if (seconds === null) return '--:--';
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  return `${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function protocolSummary(block: StructuredProtocolBlock): string {
  const protocol = block.protocol;
  if (!protocol) return block.blockType;
  switch (protocol.kind) {
    case 'RepeatingInterval': {
      const boundary = protocol.intervalSec < 60 ? `${protocol.intervalSec} seconds` : protocol.intervalSec === 60 ? 'minute' : `${protocol.intervalSec / 60} minutes`;
      const totalSeconds = protocol.intervalSec * protocol.intervalCount;
      const total = totalSeconds < 60 ? `${totalSeconds} seconds` : `${Math.round(totalSeconds / 60)} minutes`;
      return `${protocol.intervalCount} intervals · 1 every ${boundary} · ${total}`;
    }
    case 'WorkRecovery': return `${protocol.rounds} rounds · ${protocol.workSec}s work · ${protocol.recoverySec}s rest`;
    case 'AMRAP': return `${Math.round(protocol.durationSec / 60)} minute AMRAP`;
    case 'ForTime': return `${protocol.targetRounds} rounds for time${protocol.timeCapSec ? ` · ${Math.round(protocol.timeCapSec / 60)} minute cap` : ''}`;
    case 'FixedRounds': return `${protocol.rounds} fixed rounds${protocol.timeCapSec ? ` · ${Math.round(protocol.timeCapSec / 60)} minute cap` : ''}`;
    case 'Ladder': return `${protocol.steps.length} ladder steps${protocol.timeCapSec ? ` · ${Math.round(protocol.timeCapSec / 60)} minute cap` : ''}`;
    case 'Chipper': return `Chipper${protocol.timeCapSec ? ` · ${Math.round(protocol.timeCapSec / 60)} minute cap` : ''}`;
  }
}

function currentExercise(block: StructuredProtocolBlock, order: number | null): StructuredProtocolExercise | null {
  if (!block.exercises.length) return null;
  return block.exercises.find(exercise => exercise.exerciseOrderInBlock === order) ?? block.exercises[0];
}

export default function StructuredWorkoutRunner({ workout, eligibleWorkouts, selectedWorkoutId, onSelectWorkout, onWorkoutChanged }: Props) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState<StructuredProtocolBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOwner, setBusyOwner] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [exceptionBlockId, setExceptionBlockId] = useState<string | null>(null);
  const [exceptionDraft, setExceptionDraft] = useState<ExceptionDraft>({});
  const [finishOpen, setFinishOpen] = useState(false);
  const [sessionRPE, setSessionRPE] = useState('');
  const [workoutNotes, setWorkoutNotes] = useState('');

  const loadBlocks = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const blockSnapshots = await getDocs(query(collection(db, 'users', user.uid, 'workouts', workout.workoutId, 'blocks'), orderBy('blockOrder', 'asc')));
      const loaded: StructuredProtocolBlock[] = [];
      for (const blockSnapshot of blockSnapshots.docs) {
        const block = blockSnapshot.data() as Omit<StructuredProtocolBlock, 'exercises' | 'attempt'>;
        const exerciseSnapshots = await getDocs(query(collection(blockSnapshot.ref, 'exercises'), orderBy('exerciseOrderInBlock', 'asc')));
        const exercises: StructuredProtocolExercise[] = [];
        for (const exerciseSnapshot of exerciseSnapshots.docs) {
          const setSnapshots = await getDocs(query(collection(exerciseSnapshot.ref, 'sets'), orderBy('setNumber', 'asc')));
          const sets: StructuredProtocolSet[] = [];
          for (const setSnapshot of setSnapshots.docs) {
            const set = setSnapshot.data() as StructuredProtocolSet;
            let setAttempt: ProtocolAttempt | null = null;
            if (set.currentAttemptId) {
              const attemptSnapshot = await getDoc(doc(db, 'users', user.uid, 'workouts', workout.workoutId, 'protocolAttempts', set.currentAttemptId));
              if (attemptSnapshot.exists()) setAttempt = attemptSnapshot.data() as ProtocolAttempt;
            }
            sets.push({ ...set, attempt: setAttempt });
          }
          exercises.push({ ...(exerciseSnapshot.data() as Omit<StructuredProtocolExercise, 'sets'>), sets });
        }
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
    + block.exercises.reduce((exerciseCount, exercise) => exerciseCount + exercise.sets.filter(set => set.protocol && !['Resolved', 'Skipped'].includes(set.lifecycleState ?? 'NotStarted')).length, 0), 0), [blocks]);

  const command = async (block: StructuredProtocolBlock, action: string, actuals?: ProtocolActual[], setOwner?: { exerciseId: string; setId: string }) => {
    const busyId = setOwner ? `${block.blockId}/${setOwner.exerciseId}/${setOwner.setId}` : block.blockId;
    setBusyOwner(busyId);
    setError(null);
    try {
      await controlProtocol({ workoutId: workout.workoutId, owner: setOwner ? { scope: 'Set', blockId: block.blockId, ...setOwner } : { scope: 'Block', blockId: block.blockId }, command: action, actuals });
      setExceptionBlockId(null);
      await loadBlocks();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
    }
  };

  const openException = (block: StructuredProtocolBlock) => {
    const draft: ExceptionDraft = {};
    for (const exercise of block.exercises) draft[exercise.exerciseOrderInBlock] = { actualReps: '', actualLoadValue: '', actualDurationSec: '', actualRPE: '', notes: '' };
    setExceptionDraft(draft);
    setExceptionBlockId(block.blockId);
  };

  const submitException = async (block: StructuredProtocolBlock) => {
    const actuals = Object.entries(exceptionDraft).map(([order, draft]) => ({
      exerciseOrderInBlock: Number(order),
      actualReps: draft.actualReps === '' ? null : Number(draft.actualReps),
      actualLoadValue: draft.actualLoadValue === '' ? null : Number(draft.actualLoadValue),
      actualLoadUnit: currentExercise(block, Number(order))?.targetLoadUnit ?? null,
      actualDurationSec: draft.actualDurationSec === '' ? null : Number(draft.actualDurationSec),
      actualRPE: draft.actualRPE === '' ? null : Number(draft.actualRPE),
      notes: draft.notes,
    }));
    await command(block, 'record_exception', actuals);
  };

  const handleStartWorkout = async () => {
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

  const handleFinishWorkout = async (skipUnresolved: boolean) => {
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

  const renderSetProtocol = (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise, set: StructuredProtocolSet) => {
    if (!set.protocol) return null;
    const ownerId = `${block.blockId}/${exercise.workoutExerciseId}/${set.setId}`;
    const view = deriveProtocolView(set.protocol as any, set.attempt ?? null, 1, nowMs);
    const state = view.state === 'AwaitingResolution' ? 'AwaitingResolution' : (set.lifecycleState ?? 'NotStarted');
    const segments = set.protocol.kind === 'Cluster' ? set.protocol.segmentReps : [set.protocol.initialReps, ...set.protocol.miniSetReps];
    const position = Math.min(view.position ?? 1, segments.length);
    const busy = busyOwner === ownerId;
    const owner = { exerciseId: exercise.workoutExerciseId, setId: set.setId };
    return <div key={set.setId} data-testid={`set-protocol-${set.setId}`} className="mt-4 space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/15"><div className="flex items-center justify-between gap-3"><div><p className="font-mono text-[10px] font-black uppercase tracking-widest text-orange-600">{set.protocol.kind === 'Cluster' ? 'Cluster set' : 'Fixed rest-pause'}</p><p className="font-black">Set {set.setNumber} · {segments.join(' + ')} reps</p></div>{state === 'Resolved' && <Check className="h-5 w-5 text-emerald-600" />}</div>{['Running', 'Paused', 'AwaitingResolution'].includes(state) && <div aria-live="polite" className="rounded-xl bg-white p-4 text-center dark:bg-zinc-900"><p className="font-mono text-xs font-black uppercase tracking-widest text-orange-600">{view.phase === 'Finished' ? 'Finished!' : view.phase}</p><p className="mt-1 font-mono text-4xl font-black tabular-nums">{formatClock(view.remainingSec)}</p><p className="mt-1 text-xs font-bold text-zinc-500">Segment <span className="text-xl text-orange-600">{position}</span> of {segments.length} · {segments[position - 1]} reps</p>{position < segments.length && state === 'Running' && <p className="mt-1 text-xs text-zinc-500">Next: {segments[position]} reps after {set.protocol.recoverySec}s Rest</p>}</div>}{(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === 'In Progress' && <button onClick={() => command(block, 'start', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Start {set.protocol.kind}</button>}{state === 'Running' && <div className="grid grid-cols-2 gap-2">{position < segments.length ? <button onClick={() => controlProtocol({ workoutId: workout.workoutId, owner: { scope: 'Set', blockId: block.blockId, ...owner }, command: 'advance', manualPosition: position + 1 }).then(loadBlocks)} disabled={busy} className="rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">Next Segment</button> : <button onClick={() => command(block, 'resolve_as_prescribed', undefined, owner)} disabled={busy} className="rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">I did it!</button>}<button onClick={() => command(block, 'pause', undefined, owner)} disabled={busy} className="rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900">Pause</button><button onClick={() => command(block, 'cancel', undefined, owner)} disabled={busy} className="col-span-2 rounded-xl bg-red-50 px-3 py-2 font-black text-red-700">Cancel</button></div>}{state === 'Paused' && <div className="space-y-2"><p className="text-center text-xs font-bold text-amber-700">Paused. Resume when ready.</p><button onClick={() => command(block, 'resume', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">Resume</button><div className="grid grid-cols-2 gap-2"><button onClick={() => command(block, 'resolve_as_prescribed', undefined, owner)} disabled={busy} className="rounded-xl bg-zinc-200 px-3 py-2 font-black">I&apos;m finished</button><button onClick={() => command(block, 'cancel', undefined, owner)} disabled={busy} className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-700">Cancel</button></div></div>}{state === 'AwaitingResolution' && <button onClick={() => command(block, 'resolve_as_prescribed', undefined, owner)} disabled={busy} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800">I did it!</button>}{state === 'CancelledReset' && <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-bold text-red-700">Cancelled / reset</p>}{state === 'Resolved' && <p className="text-sm font-bold text-emerald-700">Recorded as prescribed.</p>}</div>;
  };

  return (
    <div className="space-y-6" data-testid="structured-workout-runner">
      {eligibleWorkouts.length > 1 && (
        <label className="block rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span className="mb-2 block font-bold">Today&apos;s workout</span>
          <select aria-label="Today's workout" value={selectedWorkoutId ?? workout.workoutId} onChange={event => onSelectWorkout(event.target.value)} className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950">
            {eligibleWorkouts.map(item => <option key={item.workoutId} value={item.workoutId}>{item.workoutName} ({item.workoutStatus})</option>)}
          </select>
        </label>
      )}

      <header className="space-y-2 border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-orange-600">Structured session · schema 4</p>
        <h1 className="text-3xl font-black tracking-tight">{workout.workoutName}</h1>
        <p className="text-sm text-zinc-500">{workout.workoutDate} · {workout.workoutType} · {workout.workoutStatus}</p>
        {workout.coachSummary && <p className="max-w-3xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{workout.coachSummary}</p>}
      </header>

      {error && <div role="alert" className="flex gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><AlertTriangle className="h-5 w-5 shrink-0" />{error}</div>}

      {workout.workoutStatus === 'Planned' && (
        <button onClick={handleStartWorkout} disabled={busyOwner !== null} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950"><Play className="h-5 w-5 fill-current" />Start Workout</button>
      )}

      {loading ? <p className="py-10 text-center text-sm text-zinc-500">Loading protocol prescription…</p> : blocks.map(block => {
        const view = block.protocol ? deriveProtocolView(block.protocol, block.attempt, Math.max(1, block.exercises.length), nowMs) : null;
        const state = view?.state === 'AwaitingResolution' ? 'AwaitingResolution' : block.lifecycleState;
        const activeExercise = currentExercise(block, view?.exerciseOrderInBlock ?? null);
        const nextExercise = currentExercise(block, view?.nextExerciseOrderInBlock ?? null);
        const busy = busyOwner === block.blockId;
        const manualFinish = block.protocol && ['ForTime', 'FixedRounds', 'Ladder', 'Chipper'].includes(block.protocol.kind) && ['Running', 'Paused'].includes(state);
        return (
          <section key={block.blockId} data-testid={`protocol-block-${block.blockId}`} className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-2 border-b border-zinc-100 p-5 dark:border-zinc-800">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">{block.blockLabel ? `Block ${block.blockLabel}` : `Block ${block.blockOrder}`} · {block.blockType}</p>
              <h2 className="text-xl font-black">{block.blockTitle || block.exercises.map(exercise => exercise.exerciseNameSnapshot).join(' / ')}</h2>
              <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">{protocolSummary(block)}</p>
              {block.blockDescription && <p className="text-sm text-zinc-500">{block.blockDescription}</p>}
            </div>

            {block.protocol ? (
              <div className="space-y-5 p-5">
                {state === 'CancelledReset' && <div className="rounded-2xl bg-red-50 p-4 text-center text-sm font-bold text-red-700 dark:bg-red-950/25 dark:text-red-300">Cancelled / reset. Start Protocol when you&apos;re ready to try again.</div>}
                {state === 'Resolved' && <div className="rounded-2xl bg-emerald-50 p-4 text-center font-black text-emerald-700 dark:bg-emerald-950/25 dark:text-emerald-300"><Check className="mr-2 inline h-5 w-5" />{block.result?.category === 'AsPrescribed' ? 'Completed as prescribed' : block.result?.category === 'EarlyPartial' ? 'Early partial recorded' : block.result?.category === 'Exception' ? 'Exception recorded' : 'Resolved'}</div>}
                {state === 'Skipped' && <div className="rounded-2xl bg-zinc-100 p-4 text-center font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">Skipped</div>}

                {view && !['NotStarted', 'CancelledReset', 'Resolved'].includes(state) && state !== 'Skipped' && (
                  <div aria-live="polite" className="space-y-3 text-center">
                    <p className={`font-mono text-sm font-black uppercase tracking-[0.2em] ${view.phase === 'Rest' ? 'text-sky-600' : view.phase === 'Finished' ? 'text-emerald-600' : state === 'Paused' ? 'text-amber-600' : 'text-orange-600'}`}>{view.phase === 'Finished' ? 'Finished!' : state === 'Paused' ? 'Paused' : view.phase}</p>
                    <div className="font-mono text-6xl font-black tabular-nums tracking-tight">{formatClock(view.phase === 'Elapsed' || view.phase === 'Manual' ? view.elapsedSec : view.remainingSec)}</div>
                    {view.position !== null && <p className="text-sm font-bold text-zinc-500">{block.protocol.kind === 'RepeatingInterval' ? 'Interval' : block.protocol.kind === 'WorkRecovery' ? 'Round' : 'Position'} <span className="px-1 text-3xl font-black text-orange-600">{view.position}</span></p>}
                  </div>
                )}

                {activeExercise && !['NotStarted', 'CancelledReset', 'Resolved', 'Skipped'].includes(state) && view?.phase !== 'Finished' && (
                  <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-700 dark:bg-zinc-950/60">
                    <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-widest text-orange-600">Current work</p>
                    <h3 className="text-lg font-black">{activeExercise.exerciseNameSnapshot}</h3>
                    <p className="mt-1 text-sm font-bold">{activeExercise.targetReps}{activeExercise.targetLoadValue !== null ? ` · ${activeExercise.targetLoadValue} ${activeExercise.targetLoadUnit ?? ''}` : ''}</p>
                    <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">{activeExercise.coachingCues}</p>
                  </div>
                )}
                {nextExercise && nextExercise.workoutExerciseId !== activeExercise?.workoutExerciseId && !['Paused', 'AwaitingResolution', 'Resolved', 'Skipped'].includes(state) && <p className="text-center text-xs font-bold text-zinc-500">Next: {nextExercise.exerciseNameSnapshot}</p>}

                {(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === 'In Progress' && <button onClick={() => command(block, 'start')} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-5 py-4 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950"><Play className="h-5 w-5 fill-current" />Start Protocol</button>}
                {state === 'Running' && (
                  <div className="space-y-3">
                    {manualFinish && <button onClick={() => command(block, 'resolve_as_prescribed')} disabled={busy} className="w-full rounded-2xl bg-emerald-100 px-5 py-3 font-black text-emerald-800 disabled:opacity-50 dark:bg-emerald-950/40 dark:text-emerald-300">I did it!</button>}
                    <button onClick={() => command(block, 'pause')} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-100 px-5 py-3 font-black text-amber-900 disabled:opacity-50 dark:bg-amber-950/40 dark:text-amber-200"><Pause className="h-4 w-4 fill-current" />Pause</button>
                    <button onClick={() => command(block, 'cancel')} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700 disabled:opacity-50 dark:bg-red-950/25 dark:text-red-300"><X className="h-4 w-4" />Cancel</button>
                  </div>
                )}
                {state === 'Paused' && exceptionBlockId !== block.blockId && (
                  <div className="space-y-3">
                    <p className="text-center text-sm font-bold text-amber-700">Paused. Resume when ready.</p>
                    <button onClick={() => command(block, 'resume')} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800 disabled:opacity-50 dark:bg-emerald-950/40 dark:text-emerald-300"><Play className="h-4 w-4 fill-current" />Resume</button>
                    <div className="grid grid-cols-2 gap-3">
                      <button onClick={() => command(block, manualFinish ? 'resolve_as_prescribed' : 'finish_early')} disabled={busy} className="rounded-2xl bg-zinc-200 px-4 py-3 font-black text-zinc-950 disabled:opacity-50 dark:bg-zinc-700 dark:text-white">I&apos;m finished</button>
                      <button onClick={() => openException(block)} disabled={busy} className="rounded-2xl border border-zinc-300 px-4 py-3 font-black disabled:opacity-50 dark:border-zinc-700">Record Notes</button>
                    </div>
                    <button onClick={() => command(block, 'cancel')} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700 disabled:opacity-50 dark:bg-red-950/25 dark:text-red-300"><X className="h-4 w-4" />Cancel</button>
                  </div>
                )}
                {state === 'AwaitingResolution' && exceptionBlockId !== block.blockId && (
                  <div className="space-y-3 pt-2">
                    <button onClick={() => command(block, 'resolve_as_prescribed')} disabled={busy} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800 disabled:opacity-50 dark:bg-emerald-950/40 dark:text-emerald-300">I did it!</button>
                    <button onClick={() => openException(block)} disabled={busy} className="w-full rounded-2xl border border-zinc-300 px-5 py-3 font-black disabled:opacity-50 dark:border-zinc-700">Did not complete as prescribed</button>
                  </div>
                )}
                {exceptionBlockId === block.blockId && (
                  <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/60">
                    <h3 className="font-black">Record actual work</h3>
                    {block.exercises.map(exercise => {
                      const draft = exceptionDraft[exercise.exerciseOrderInBlock];
                      if (!draft) return null;
                      const update = (field: keyof typeof draft, value: string) => setExceptionDraft(current => ({ ...current, [exercise.exerciseOrderInBlock]: { ...current[exercise.exerciseOrderInBlock], [field]: value } }));
                      return <fieldset key={exercise.workoutExerciseId} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><legend className="px-1 text-sm font-black">{exercise.exerciseNameSnapshot}</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><label className="text-xs font-bold">Reps<input aria-label={`${exercise.exerciseNameSnapshot} actual reps`} type="number" min="0" value={draft.actualReps} onChange={event => update('actualReps', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Load {exercise.targetLoadUnit ?? ''}<input aria-label={`${exercise.exerciseNameSnapshot} actual load`} type="number" min="0" step="0.5" value={draft.actualLoadValue} onChange={event => update('actualLoadValue', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Seconds<input aria-label={`${exercise.exerciseNameSnapshot} actual duration`} type="number" min="0" value={draft.actualDurationSec} onChange={event => update('actualDurationSec', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">RPE<input aria-label={`${exercise.exerciseNameSnapshot} actual RPE`} type="number" min="1" max="10" step="0.5" value={draft.actualRPE} onChange={event => update('actualRPE', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label></div><label className="block text-xs font-bold">Optional notes<textarea aria-label={`${exercise.exerciseNameSnapshot} exception notes`} value={draft.notes} onChange={event => update('notes', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label></fieldset>;
                    })}
                    <div className="grid grid-cols-2 gap-3"><button onClick={() => setExceptionBlockId(null)} className="rounded-xl border border-zinc-300 px-4 py-3 font-bold dark:border-zinc-700">Back</button><button onClick={() => submitException(block)} disabled={busy} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Save</button></div>
                  </div>
                )}

                <div className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  {block.exercises.map(exercise => <label key={exercise.workoutExerciseId} className="block text-xs font-bold text-zinc-500">{exercise.exerciseNameSnapshot} notes<textarea defaultValue={exercise.exerciseNotes} onBlur={event => { if (event.target.value !== exercise.exerciseNotes) void saveExerciseNotes({ workoutId: workout.workoutId, blockId: block.blockId, exerciseId: exercise.workoutExerciseId, exerciseNotes: event.target.value }); }} className="mt-1 w-full rounded-xl border border-zinc-200 bg-white p-2 text-sm font-normal text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200" /></label>)}
                </div>
              </div>
            ) : (
              <div className="space-y-3 p-5">{block.exercises.map(exercise => <div key={exercise.workoutExerciseId} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-700"><h3 className="font-black">{exercise.exerciseNameSnapshot}</h3><p className="text-sm">{exercise.targetSets} × {exercise.targetReps}</p><p className="mt-2 text-sm text-zinc-500">{exercise.coachingCues}</p>{exercise.sets.map(set => renderSetProtocol(block, exercise, set))}</div>)}</div>
            )}
          </section>
        );
      })}

      {workout.workoutStatus === 'In Progress' && <button onClick={() => setFinishOpen(true)} className="w-full rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white dark:bg-white dark:text-zinc-950">Finish Workout</button>}
      {finishOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div role="dialog" aria-modal="true" aria-labelledby="structured-finish-title" className="w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900"><h2 id="structured-finish-title" className="text-xl font-black">Finish your session</h2>{unresolvedCount > 0 && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><strong>{unresolvedCount} protocol block{unresolvedCount === 1 ? '' : 's'} unresolved.</strong> You can return to the workout or explicitly mark the unresolved work skipped.</div>}<label className="block text-sm font-bold">Session RPE<select value={sessionRPE} onChange={event => setSessionRPE(event.target.value)} className="mt-1 w-full rounded-xl border p-3 dark:border-zinc-700 dark:bg-zinc-950"><option value="">Not recorded</option>{[1,2,3,4,5,6,7,8,9,10].map(value => <option key={value}>{value}</option>)}</select></label><label className="block text-sm font-bold">Workout notes<textarea value={workoutNotes} onChange={event => setWorkoutNotes(event.target.value)} className="mt-1 w-full rounded-xl border p-3 dark:border-zinc-700 dark:bg-zinc-950" /></label><div className="grid grid-cols-2 gap-3"><button onClick={() => setFinishOpen(false)} className="rounded-xl border border-zinc-300 px-4 py-3 font-bold dark:border-zinc-700">Go Back</button><button onClick={() => handleFinishWorkout(unresolvedCount > 0)} disabled={busyOwner === 'finish'} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">{unresolvedCount > 0 ? 'Mark Skipped & Finish' : 'Complete Workout'}</button></div></div></div>}
    </div>
  );
}
