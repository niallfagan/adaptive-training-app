import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { httpsCallable, type HttpsCallableResult } from 'firebase/functions';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, LoaderCircle, Pause, Play, X } from 'lucide-react';
import { db, functions } from '../firebase';
import { useAuth } from '../context/AuthContext';
import type { BlockProtocol, IntraSetProtocol, ProtocolActual, ProtocolAttempt, ProtocolResult, ProtocolUnitResult, ProtocolUnitStatus } from '../../shared/protocols';
import { deriveProtocolView, expectedExerciseOrders, protocolUnitCount, protocolUnitKind, supportsManualProgression } from '../../shared/protocols';
import type { StructuredProtocolBlock, StructuredProtocolExercise, StructuredProtocolSet, WorkoutRecord } from '../types';
import { WorkoutStatus } from '../types';
import { formatProtocolDuration, formatProtocolTimer, optimisticAttemptForStart, protocolResultLabel, protocolSummaryLabel, protocolUnitLabel, protocolUnitStatusLabel, setProtocolResultLabel } from '../utils/structuredProtocolUi';
import { formatLoad } from '../utils/formatters';

interface Props {
  workout: WorkoutRecord;
  eligibleWorkouts: WorkoutRecord[];
  selectedWorkoutId: string | null;
  onSelectWorkout: (workoutId: string) => void;
  onWorkoutChanged: () => Promise<void> | void;
}

type ResolutionCommand = 'resolve_as_prescribed' | 'finish_early' | 'record_exception';
type ExceptionDraft = Record<number, { selected: boolean; actualReps: string; actualLoadValue: string; actualDurationSec: string; actualRPE: string }>;
type ManualActualDraft = { actualReps: string; actualLoadValue: string; actualDurationSec: string; actualRPE: string };
type CommandOptions = { actuals?: ProtocolActual[]; manualPosition?: number; unitStatus?: ProtocolUnitStatus; aggregate?: { completedRounds: number; partialRoundActuals: ProtocolActual[] }; note?: string };
type CommandResponse = { attempt: ProtocolAttempt; result: ProtocolResult | null };

const UNIT_STATUSES: ProtocolUnitStatus[] = ['Recorded', 'Missed', 'Skipped', 'Unrecorded'];
const controlProtocol = httpsCallable<Record<string, unknown>, CommandResponse>(functions, 'controlStructuredProtocol');
const startWorkout = httpsCallable(functions, 'startStructuredWorkout');
const finishWorkout = httpsCallable(functions, 'finishStructuredWorkout');
const saveExerciseNotes = httpsCallable(functions, 'saveStructuredExerciseNotes');

const commandLabel = (command: string): string => {
  switch (command) {
    case 'start': return 'Confirming start…';
    case 'pause': return 'Pausing…';
    case 'resume': return 'Resuming…';
    case 'cancel': return 'Cancelling…';
    case 'finish_early': return 'Finishing…';
    default: return 'Saving…';
  }
};

function protocolSummary(block: StructuredProtocolBlock): string {
  return block.protocol ? protocolSummaryLabel(block.protocol) : block.blockType;
}

function findExercise(block: StructuredProtocolBlock, order: number | null): StructuredProtocolExercise | null {
  if (order === null) return null;
  return block.exercises.find(exercise => exercise.exerciseOrderInBlock === order) ?? null;
}

function exercisePrescription(exercise: StructuredProtocolExercise, protocol?: BlockProtocol, position?: number): string {
  const ladderReps = protocol?.kind === 'Ladder' && position
    ? protocol.steps[position - 1]?.targets.find(target => target.exerciseOrderInBlock === exercise.exerciseOrderInBlock)?.targetReps
    : undefined;
  const reps = ladderReps !== undefined ? `${ladderReps} reps` : exercise.targetReps
    ? (/\b(?:secs?|seconds?|minutes?|mins?)\b/i.test(exercise.targetReps) ? exercise.targetReps : `${exercise.targetReps} reps`)
    : null;
  const parts = [
    reps,
    exercise.targetDurationSec !== null ? formatProtocolDuration(exercise.targetDurationSec) : null,
    formatLoad({value: exercise.targetLoadValue, unit: exercise.targetLoadUnit, type: exercise.targetLoadType}) || null,
    exercise.targetRPE !== null ? `RPE ${exercise.targetRPE}` : null,
  ].filter((value): value is string => !!value);
  return parts.join(' · ');
}

function phasePresentation(phase: string, state: string): {label: string; className: string} {
  if (state === 'Paused') return {label: 'Paused', className: 'border-zinc-300 bg-zinc-100 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'};
  if (phase === 'Finished') return {label: 'Finished!', className: 'border-emerald-300 bg-emerald-100 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100'};
  if (phase === 'Rest') return {label: 'Recovery', className: 'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100'};
  return {label: 'Work', className: 'border-emerald-300 bg-emerald-100 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100'};
}

function PendingStatus({label, compact = false}: {label: string; compact?: boolean}) {
  const confirmingStart = label === 'Confirming start…';
  return <p role="status" className={`flex items-center justify-center gap-2 font-bold ${compact ? 'text-xs' : 'text-sm'} ${confirmingStart ? 'text-zinc-500' : 'text-orange-700'}`}>
    {!confirmingStart && <LoaderCircle className="h-4 w-4 animate-spin" />}{label}
  </p>;
}

function CurrentWorkCard({block, orders, protocol, position, unitLabel, heading = 'Current work'}: {
  block: StructuredProtocolBlock;
  orders: number[];
  protocol: BlockProtocol;
  position: number;
  unitLabel: string;
  heading?: string;
}) {
  const exercises = orders.map(order => findExercise(block, order)).filter((exercise): exercise is StructuredProtocolExercise => exercise !== null);
  if (!exercises.length) return null;
  const count = protocolUnitCount(protocol, Math.max(1, block.exercises.length));
  const instruction = supportsManualProgression(protocol)
    ? `Complete the prescribed work in order, then record ${unitLabel.toLowerCase()}.`
    : exercises.length > 1
      ? 'Complete each exercise in order during this work phase.'
      : 'Continue the prescribed work until the phase changes.';
  return <div className="rounded-2xl border-2 border-zinc-300 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-950/70">
    <div className="flex items-start justify-between gap-3">
      <p className="font-mono text-[10px] font-black uppercase tracking-widest text-zinc-500">{heading}</p>
      <p className="text-xs font-black text-zinc-600 dark:text-zinc-300">{unitLabel}{count !== null ? ` of ${count}` : ''}</p>
    </div>
    <ol className="mt-3 space-y-3">
      {exercises.map((exercise, index) => <li key={exercise.workoutExerciseId} className="flex gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-xs font-black text-white dark:bg-white dark:text-zinc-950">{index + 1}</span>
        <div className="min-w-0"><p className="font-black">{exercise.exerciseNameSnapshot}</p><p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">{exercisePrescription(exercise, protocol, position)}</p></div>
      </li>)}
    </ol>
    <p className="mt-3 border-t border-zinc-200 pt-3 text-xs font-bold text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">{instruction}</p>
  </div>;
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
    <label className="block text-xs font-black">How did {unitLabel.toLowerCase()} go?<select aria-label={`${unitLabel} outcome`} value={status} onChange={event => setStatus(event.target.value as ProtocolUnitStatus)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900">{UNIT_STATUSES.map(value => <option key={value} value={value}>{protocolUnitStatusLabel(value)}</option>)}</select></label>
    {acceptsActuals && exercises.map(exercise => {
      const draft = drafts[exercise.exerciseOrderInBlock];
      return <fieldset key={exercise.workoutExerciseId} className="space-y-2"><legend className="text-xs font-bold text-zinc-500">{exercise.exerciseNameSnapshot} actuals (optional)</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="text-xs font-bold">Reps<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual reps`} type="number" min="0" value={draft.actualReps} onChange={event => update(exercise.exerciseOrderInBlock, 'actualReps', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>
        {exercise.targetLoadUnit && <label className="text-xs font-bold">Load {exercise.targetLoadUnit}<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual load`} type="number" min="0" step="0.5" value={draft.actualLoadValue} onChange={event => update(exercise.exerciseOrderInBlock, 'actualLoadValue', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}
        {protocol.kind !== 'Cluster' && protocol.kind !== 'RestPause' && <label className="text-xs font-bold">Seconds<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual duration`} type="number" min="0" value={draft.actualDurationSec} onChange={event => update(exercise.exerciseOrderInBlock, 'actualDurationSec', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}
        <label className="text-xs font-bold">RPE<input aria-label={`${unitLabel} ${exercise.exerciseNameSnapshot} actual RPE`} type="number" min="1" max="10" step="0.5" value={draft.actualRPE} onChange={event => update(exercise.exerciseOrderInBlock, 'actualRPE', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>
      </div></fieldset>;
    })}
    {!acceptsActuals && <p className="text-xs text-zinc-500">No performance details are needed for this selection.</p>}
    <button onClick={() => void save()} disabled={busy} className="w-full rounded-lg bg-zinc-950 px-3 py-2 text-xs font-black text-white dark:bg-white dark:text-zinc-950">{submitLabel}</button>
  </div>;
}

export default function StructuredWorkoutRunner({ workout, eligibleWorkouts, selectedWorkoutId, onSelectWorkout, onWorkoutChanged }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [blocks, setBlocks] = useState<StructuredProtocolBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOwner, setBusyOwner] = useState<string | null>(null);
  const [pendingLabel, setPendingLabel] = useState<string | null>(null);
  const [ownerErrors, setOwnerErrors] = useState<Record<string, string | null>>({});
  const [detailsOwner, setDetailsOwner] = useState<string | null>(null);
  const [exerciseNotesOwner, setExerciseNotesOwner] = useState<string | null>(null);
  const [noteOwner, setNoteOwner] = useState<string | null>(null);
  const [protocolNote, setProtocolNote] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [resolutionBlockId, setResolutionBlockId] = useState<string | null>(null);
  const [resolutionCommand, setResolutionCommand] = useState<ResolutionCommand>('record_exception');
  const [exceptionDraft, setExceptionDraft] = useState<ExceptionDraft>({});
  const [completedRounds, setCompletedRounds] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [sessionRPE, setSessionRPE] = useState('');
  const [workoutNotes, setWorkoutNotes] = useState('');

  const loadBlocks = useCallback(async (showInitialLoading = false) => {
    if (!user) return;
    if (showInitialLoading) setLoading(true);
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
      if (showInitialLoading) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (showInitialLoading) setLoading(false);
    }
  }, [user, workout.workoutId]);

  useEffect(() => {
    setBlocks([]);
    setLoading(true);
    void loadBlocks(true);
  }, [loadBlocks]);
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const unresolvedCount = useMemo(() => blocks.reduce((count, block) => count
    + (block.protocol && !['Resolved', 'Skipped'].includes(block.lifecycleState) ? 1 : 0)
    + block.exercises.reduce((subtotal, exercise) => subtotal + exercise.sets.filter(set => set.protocol && !['Resolved', 'Skipped'].includes(set.lifecycleState ?? 'NotStarted')).length, 0), 0), [blocks]);

  const applyCommandResponse = (ownerKey: string, command: string, response: CommandResponse, setOwner?: { exerciseId: string; setId: string }) => {
    const nextLifecycle = response.attempt.state;
    setBlocks(current => current.map(block => {
      if (setOwner) {
        if (!ownerKey.startsWith(`${block.blockId}/`)) return block;
        return {
          ...block,
          exercises: block.exercises.map(exercise => exercise.workoutExerciseId !== setOwner.exerciseId ? exercise : ({
            ...exercise,
            sets: exercise.sets.map(set => set.setId !== setOwner.setId ? set : ({
              ...set,
              lifecycleState: nextLifecycle,
              currentAttemptId: command === 'cancel' ? null : response.attempt.attemptId,
              attempt: command === 'cancel' ? null : response.attempt,
              result: response.result ?? (command === 'start' || command === 'cancel' ? null : set.result),
            })),
          })),
        };
      }
      if (block.blockId !== ownerKey) return block;
      return {
        ...block,
        lifecycleState: nextLifecycle,
        currentAttemptId: command === 'cancel' ? null : response.attempt.attemptId,
        attempt: command === 'cancel' ? null : response.attempt,
        result: response.result ?? (command === 'start' || command === 'cancel' ? null : block.result),
      };
    }));
  };

  const applyOptimisticStart = (block: StructuredProtocolBlock, ownerKey: string, setOwner?: { exerciseId: string; setId: string }) => {
    const startedAtMs = Date.now();
    setNowMs(startedAtMs);
    setBlocks(current => current.map(currentBlock => {
      if (setOwner) {
        if (currentBlock.blockId !== block.blockId) return currentBlock;
        return {
          ...currentBlock,
          exercises: currentBlock.exercises.map(exercise => exercise.workoutExerciseId !== setOwner.exerciseId ? exercise : ({
            ...exercise,
            sets: exercise.sets.map(set => {
              if (set.setId !== setOwner.setId || !set.protocol) return set;
              const attempt = optimisticAttemptForStart(set.protocol, ownerKey, startedAtMs, 'Set');
              return {...set, lifecycleState: 'Running', currentAttemptId: attempt.attemptId, attempt, result: null};
            }),
          })),
        };
      }
      if (currentBlock.blockId !== block.blockId || !currentBlock.protocol) return currentBlock;
      const attempt = optimisticAttemptForStart(currentBlock.protocol, ownerKey, startedAtMs, 'Block');
      return {...currentBlock, lifecycleState: 'Running', currentAttemptId: attempt.attemptId, attempt, result: null};
    }));
  };

  const runCommand = async (block: StructuredProtocolBlock, command: string, options?: CommandOptions, setOwner?: { exerciseId: string; setId: string }) => {
    if (busyOwner !== null) return;
    const ownerKey = setOwner ? `${block.blockId}/${setOwner.exerciseId}/${setOwner.setId}` : block.blockId;
    const attempt = setOwner ? block.exercises.find(exercise => exercise.workoutExerciseId === setOwner.exerciseId)?.sets.find(set => set.setId === setOwner.setId)?.attempt : block.attempt;
    const previousBlocks = blocks;
    setBusyOwner(ownerKey);
    setPendingLabel(commandLabel(command));
    setOwnerErrors(current => ({...current, [ownerKey]: null}));
    if (command === 'start') applyOptimisticStart(block, ownerKey, setOwner);
    try {
      const callableResult: HttpsCallableResult<CommandResponse> = await controlProtocol({ workoutId: workout.workoutId, owner: setOwner ? { scope: 'Set', blockId: block.blockId, ...setOwner } : { scope: 'Block', blockId: block.blockId }, command, expectedAttemptId: command === 'start' ? undefined : attempt?.attemptId, ...options });
      applyCommandResponse(ownerKey, command, callableResult.data, setOwner);
      setNowMs(Date.now());
      setResolutionBlockId(null);
      setNoteOwner(null);
      setPendingLabel(null);
      await loadBlocks(false);
    } catch (reason) {
      if (command === 'start') setBlocks(previousBlocks);
      setOwnerErrors(current => ({...current, [ownerKey]: reason instanceof Error ? reason.message : String(reason)}));
    } finally {
      setBusyOwner(null);
      setPendingLabel(null);
    }
  };

  const openResolution = (block: StructuredProtocolBlock, command: ResolutionCommand) => {
    const draft: ExceptionDraft = {};
    for (const exercise of block.exercises) draft[exercise.exerciseOrderInBlock] = { selected: block.exercises.length === 1, actualReps: '', actualLoadValue: '', actualDurationSec: '', actualRPE: '' };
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
    if (block.protocol?.kind === 'AMRAP' && (!Number.isInteger(Number(completedRounds)) || Number(completedRounds) < 0)) {
      setError('Enter the AMRAP rounds recorded.');
      return;
    }
    await runCommand(block, resolutionCommand, block.protocol?.kind === 'AMRAP'
      ? { aggregate: { completedRounds: Number(completedRounds), partialRoundActuals: actuals } }
      : { actuals });
  };

  const startCurrentWorkout = async () => {
    if (busyOwner !== null) return;
    setBusyOwner('workout');
    setPendingLabel('Starting workout…');
    try {
      await startWorkout({ workoutId: workout.workoutId });
      await onWorkoutChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
      setPendingLabel(null);
    }
  };

  const finishCurrentWorkout = async (skipUnresolved: boolean) => {
    if (busyOwner !== null) return;
    setBusyOwner('finish');
    setPendingLabel('Finishing workout…');
    try {
      await finishWorkout({ workoutId: workout.workoutId, skipUnresolved, sessionRPE: sessionRPE ? Number(sessionRPE) : null, workoutNotes, howFeltPainIssues: '' });
      setFinishOpen(false);
      await onWorkoutChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyOwner(null);
      setPendingLabel(null);
    }
  };

  const saveNote = async (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise, exerciseNotes: string) => {
    if (busyOwner !== null || exerciseNotes === exercise.exerciseNotes) return;
    const ownerKey = block.blockId;
    setBusyOwner(ownerKey);
    setPendingLabel('Saving note…');
    setOwnerErrors(current => ({...current, [ownerKey]: null}));
    try {
      await saveExerciseNotes({ workoutId: workout.workoutId, blockId: block.blockId, exerciseId: exercise.workoutExerciseId, exerciseNotes });
      setBlocks(current => current.map(item => item.blockId !== block.blockId ? item : ({...item, exercises: item.exercises.map(value => value.workoutExerciseId !== exercise.workoutExerciseId ? value : ({...value, exerciseNotes}))})));
      await loadBlocks(false);
    } catch (reason) {
      setOwnerErrors(current => ({...current, [ownerKey]: reason instanceof Error ? reason.message : String(reason)}));
    } finally {
      setBusyOwner(null);
      setPendingLabel(null);
    }
  };

  const renderNoteEditor = (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise) => (
    <label className="block text-xs font-bold text-zinc-500">{exercise.exerciseNameSnapshot} notes<textarea aria-label={`${exercise.exerciseNameSnapshot} exercise notes`} defaultValue={exercise.exerciseNotes} disabled={workout.workoutStatus !== 'In Progress' || busyOwner !== null} onBlur={event => void saveNote(block, exercise, event.target.value)} className="mt-1 w-full rounded-xl border border-zinc-200 bg-white p-2 text-sm font-normal text-zinc-800 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200" /></label>
  );

  const renderExerciseNotes = (block: StructuredProtocolBlock) => {
    const open = exerciseNotesOwner === block.blockId;
    return <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
      <button type="button" onClick={() => setExerciseNotesOwner(open ? null : block.blockId)} disabled={commandsDisabled} className="w-full rounded-xl border border-zinc-300 px-4 py-2 text-sm font-bold disabled:opacity-50 dark:border-zinc-700">{open ? 'Hide coaching and notes' : 'Coaching and exercise notes'}</button>
      {open && <div className="mt-3 space-y-4">{block.exercises.map(exercise => <div key={exercise.workoutExerciseId} className="space-y-2"><p className="text-sm font-black">{exercise.exerciseNameSnapshot}</p><p className="text-sm text-zinc-500">{exercise.coachingCues}</p>{renderNoteEditor(block, exercise)}</div>)}</div>}
    </div>;
  };

  const renderSetProtocol = (block: StructuredProtocolBlock, exercise: StructuredProtocolExercise, set: StructuredProtocolSet) => {
    if (!set.protocol) return null;
    const owner = { exerciseId: exercise.workoutExerciseId, setId: set.setId };
    const ownerKey = `${block.blockId}/${owner.exerciseId}/${owner.setId}`;
    const busy = busyOwner === ownerKey;
    const commandsDisabled = busyOwner !== null;
    const view = deriveProtocolView(set.protocol, set.attempt ?? null, 1, nowMs);
    const state = view.state === 'AwaitingResolution' ? 'AwaitingResolution' : (set.lifecycleState ?? 'NotStarted');
    const segments = set.protocol.kind === 'Cluster' ? set.protocol.segmentReps : [set.protocol.initialReps, ...set.protocol.miniSetReps];
    const position = Math.min(view.position ?? 1, segments.length);
    const allRecorded = set.attempt?.unitResults?.length === segments.length && set.attempt.unitResults.every(unit => unit.status === 'Recorded');
    const setExercise = { ...exercise, exerciseOrderInBlock: 1 };
    const phase = phasePresentation(view.phase, state);
    return <div key={set.setId} data-testid={`set-protocol-${set.setId}`} className="mt-4 space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/15">
      <div className="flex items-center justify-between"><div><p className="font-mono text-[10px] font-black uppercase tracking-widest text-orange-600">{set.protocol.kind === 'Cluster' ? 'Cluster set' : 'Fixed rest-pause'}</p><p className="font-black">Set {set.setNumber} · {segments.join(' + ')} reps</p></div>{state === 'Resolved' && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800"><Check className="h-4 w-4" />Recorded</span>}</div>
      {busy && pendingLabel && <PendingStatus label={pendingLabel} compact />}
      {ownerErrors[ownerKey] && <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">{ownerErrors[ownerKey]}</div>}
      {['Running', 'Paused', 'AwaitingResolution'].includes(state) && <div aria-live="polite" data-testid="set-phase-panel" className={`rounded-xl border-2 p-4 text-center transition-colors ${phase.className}`}><p className="font-mono text-xs font-black uppercase tracking-widest">{phase.label}</p>{view.remainingSec !== null && <p className="mt-1 font-mono text-4xl font-black tabular-nums">{formatProtocolTimer(view.remainingSec)}</p>}<p className="mt-1 text-sm font-black">Segment {position} of {segments.length} · {segments[position - 1]} reps</p></div>}
      {['Running', 'Paused'].includes(state) && view.phase !== 'Rest' && <div className="rounded-xl border-2 border-zinc-300 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-950/70"><p className="font-mono text-[10px] font-black uppercase tracking-widest text-zinc-500">Current work</p><p className="mt-2 font-black">{exercise.exerciseNameSnapshot}</p><p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">{segments[position - 1]} reps{exercise.targetLoadValue !== null ? ` · ${exercise.targetLoadValue} ${exercise.targetLoadUnit ?? ''}` : ''}{exercise.targetRPE !== null ? ` · RPE ${exercise.targetRPE}` : ''}</p><p className="mt-2 text-xs font-bold text-zinc-500">Complete this segment, then record the result below.</p></div>}
      {(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === WorkoutStatus.InProgress && <button onClick={() => runCommand(block, 'start', undefined, owner)} disabled={commandsDisabled} className="w-full rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Start {set.protocol.kind === 'Cluster' ? 'cluster set' : 'rest-pause set'}</button>}
      {state === 'Running' && view.phase === 'Work' && <div className="space-y-2"><ManualUnitEditor key={`${set.currentAttemptId}-${position}`} protocol={set.protocol} exercises={[setExercise]} position={position} unitLabel={`Segment ${position}`} busy={commandsDisabled} submitLabel={`Record Segment ${position}`} onSubmit={(unitStatus, actuals) => runCommand(block, 'advance', { manualPosition: position, unitStatus, actuals }, owner)} /><button onClick={() => runCommand(block, 'pause', undefined, owner)} disabled={commandsDisabled} className="w-full rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900 disabled:opacity-50">Pause</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={commandsDisabled} className="w-full rounded-xl bg-red-50 px-3 py-2 font-black text-red-700 disabled:opacity-50">Cancel set</button></div>}
      {state === 'Running' && view.phase === 'Rest' && <div className="grid grid-cols-2 gap-2"><button onClick={() => runCommand(block, 'pause', undefined, owner)} disabled={commandsDisabled} className="rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900 disabled:opacity-50">Pause</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={commandsDisabled} className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-700 disabled:opacity-50">Cancel set</button></div>}
      {state === 'Paused' && <div className="space-y-2"><p className="text-center text-xs font-bold text-amber-700">Paused. Resume when ready, or save the work recorded so far.</p><button onClick={() => runCommand(block, 'resume', undefined, owner)} disabled={commandsDisabled} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800 disabled:opacity-50">Resume</button><div className="grid grid-cols-2 gap-2"><button onClick={() => runCommand(block, 'finish_early', undefined, owner)} disabled={commandsDisabled} className="rounded-xl bg-zinc-200 px-3 py-2 font-black disabled:opacity-50">I&apos;m finished</button><button onClick={() => runCommand(block, 'cancel', undefined, owner)} disabled={commandsDisabled} className="rounded-xl bg-red-50 px-3 py-2 font-black text-red-700 disabled:opacity-50">Cancel set</button></div></div>}
      {state === 'AwaitingResolution' && <button onClick={() => runCommand(block, allRecorded ? 'resolve_as_prescribed' : 'record_exception', undefined, owner)} disabled={commandsDisabled} className="w-full rounded-xl bg-emerald-100 px-3 py-2 font-black text-emerald-800 disabled:opacity-50">Save set results</button>}
      {state === 'Resolved' && <div className="space-y-2"><p className="text-sm font-bold">{setProtocolResultLabel(set.result?.category)}</p>{set.result?.note && <p className="rounded-lg bg-zinc-100 p-2 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"><strong>Saved set note:</strong> {set.result.note}</p>}{set.result?.unitResults.map(unit => <ManualUnitEditor key={`${unit.position}-${unit.recordedAtMs}-${unit.status}`} protocol={set.protocol!} exercises={[setExercise]} position={unit.position} unitLabel={`Segment ${unit.position}`} initial={unit} busy={commandsDisabled} submitLabel="Save changes" onSubmit={(unitStatus, actuals) => runCommand(block, 'record_unit', { manualPosition: unit.position, unitStatus, actuals }, owner)} />)}</div>}
      {state === 'CancelledReset' && <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-bold text-red-700">Set cancelled. Start again when ready.</p>}
    </div>;
  };

  const commandsDisabled = busyOwner !== null;

  return <div className="space-y-6" data-testid="structured-workout-runner">
    {eligibleWorkouts.length > 1 && <label className="block rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900"><span className="mb-2 block font-bold">Today&apos;s workout</span><select aria-label="Today's workout" value={selectedWorkoutId ?? workout.workoutId} onChange={event => onSelectWorkout(event.target.value)} disabled={commandsDisabled} className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950">{eligibleWorkouts.map(item => <option key={item.workoutId} value={item.workoutId}>{item.workoutName} ({item.workoutStatus})</option>)}</select></label>}
    <header className="space-y-3 border-b border-zinc-200 pb-5 dark:border-zinc-800"><div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-black tracking-tight">{workout.workoutName}</h1><p className="mt-1 text-sm text-zinc-500">{workout.workoutDate} · {workout.workoutType}</p></div><div className="flex gap-2">{workout.isTestWorkout && <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-black text-orange-800">TEST</span>}<span data-testid="workout-status-pill" className={`rounded-full px-3 py-1 text-xs font-black ${workout.workoutStatus === WorkoutStatus.Completed ? 'bg-emerald-100 text-emerald-800' : workout.workoutStatus === WorkoutStatus.InProgress ? 'bg-orange-100 text-orange-800' : 'bg-zinc-100 text-zinc-700'}`}>{workout.workoutStatus}</span></div></div>{workout.coachSummary && <p className="max-w-3xl text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{workout.coachSummary}</p>}</header>
    {error && <div role="alert" className="flex gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"><AlertTriangle className="h-5 w-5 shrink-0" />{error}</div>}
    {busyOwner === 'workout' && pendingLabel && <PendingStatus label={pendingLabel} />}
    {workout.workoutStatus === WorkoutStatus.Planned && <button onClick={startCurrentWorkout} disabled={commandsDisabled} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950"><Play className="h-5 w-5 fill-current" />Start Workout</button>}
    {workout.warmupPlan && <section data-testid="structured-warmup" className="rounded-2xl border border-sky-200 bg-sky-50 p-5 dark:border-sky-900 dark:bg-sky-950/25"><p className="font-mono text-xs font-black uppercase tracking-widest text-sky-700 dark:text-sky-300">Warm-up</p><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{workout.warmupPlan}</p></section>}
    {loading && blocks.length === 0 ? <p className="py-10 text-center text-sm text-zinc-500">Loading workout details…</p> : blocks.map(block => {
      const view = block.protocol ? deriveProtocolView(block.protocol, block.attempt, Math.max(1, block.exercises.length), nowMs) : null;
      const state = view?.state === 'AwaitingResolution' ? 'AwaitingResolution' : block.lifecycleState;
      const busy = busyOwner === block.blockId;
      const manual = !!block.protocol && supportsManualProgression(block.protocol);
      const position = view?.position ?? 1;
      const unitOrders = block.protocol ? expectedExerciseOrders(block.protocol, position, Math.max(1, block.exercises.length)) : [];
      const allRecorded = !!block.attempt && !!block.protocol && block.attempt.unitResults.length > 0 && block.attempt.unitResults.length === (block.result?.prescribedUnitCount ?? (block.protocol.kind === 'ForTime' ? block.protocol.targetRounds : block.protocol.kind === 'FixedRounds' ? block.protocol.rounds : block.protocol.kind === 'Ladder' ? block.protocol.steps.length : block.protocol.kind === 'Chipper' ? block.exercises.length : 0)) && block.attempt.unitResults.every(unit => unit.status === 'Recorded');
      const nextExercise = findExercise(block, view?.nextExerciseOrderInBlock ?? null);
      const unitLabel = block.protocol ? protocolUnitLabel(protocolUnitKind(block.protocol), position) : `Round ${position}`;
      const detailsKey = `${block.blockId}:${position}`;
      const phase = view ? phasePresentation(view.phase, state) : null;
      return <section key={block.blockId} data-testid={`protocol-block-${block.blockId}`} className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-2 border-b border-zinc-100 p-5 dark:border-zinc-800"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">Block {block.blockLabel ?? block.blockOrder} · {block.blockType}</p><h2 className="text-xl font-black">{block.blockTitle || block.exercises.map(exercise => exercise.exerciseNameSnapshot).join(' / ')}</h2></div>{state === 'Resolved' && <span data-testid={`block-status-${block.blockId}`} className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">Completed</span>}</div><p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">{protocolSummary(block)}</p>{block.blockDescription && <p className="text-sm text-zinc-500">{block.blockDescription}</p>}</div>
        <div className="space-y-5 p-5">
          {busy && pendingLabel && <PendingStatus label={pendingLabel} />}
          {ownerErrors[block.blockId] && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{ownerErrors[block.blockId]} <button type="button" onClick={() => setOwnerErrors(current => ({...current, [block.blockId]: null}))} className="ml-2 underline">Dismiss</button></div>}
          {block.protocol ? <>
            {['Running', 'Paused', 'AwaitingResolution'].includes(state) && view && phase && <div aria-live="polite" data-testid="protocol-phase-panel" className={`space-y-2 rounded-2xl border-2 p-5 text-center transition-colors ${phase.className}`}><p className="font-mono text-sm font-black uppercase tracking-widest">{phase.label}</p>{(view.phase === 'Elapsed' || view.remainingSec !== null) && <p className="font-mono text-6xl font-black tabular-nums">{formatProtocolTimer(view.phase === 'Elapsed' ? view.elapsedSec : view.remainingSec)}</p>}{view.position !== null && <p className="text-sm font-black">{unitLabel}{protocolUnitCount(block.protocol, Math.max(1, block.exercises.length)) !== null ? ` of ${protocolUnitCount(block.protocol, Math.max(1, block.exercises.length))}` : ''}</p>}</div>}
            {['Running', 'Paused'].includes(state) && view?.phase !== 'Rest' && <CurrentWorkCard block={block} orders={unitOrders} protocol={block.protocol} position={position} unitLabel={unitLabel} />}
            {nextExercise && state === 'Running' && view?.phase !== 'Rest' && !unitOrders.includes(nextExercise.exerciseOrderInBlock) && <p className="rounded-xl bg-zinc-100 p-3 text-center text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">Next: {nextExercise.exerciseNameSnapshot}</p>}
            {nextExercise && view?.phase === 'Rest' && state === 'Running' && <p className="rounded-xl bg-amber-50 p-3 text-center text-xs font-bold text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Up next: {nextExercise.exerciseNameSnapshot}</p>}
            {(state === 'NotStarted' || state === 'CancelledReset') && <CurrentWorkCard block={block} orders={expectedExerciseOrders(block.protocol, 1, Math.max(1, block.exercises.length))} protocol={block.protocol} position={1} unitLabel={protocolUnitLabel(protocolUnitKind(block.protocol), 1)} heading="What you’ll do" />}
            {(state === 'NotStarted' || state === 'CancelledReset') && workout.workoutStatus === WorkoutStatus.InProgress && <button onClick={() => runCommand(block, 'start')} disabled={commandsDisabled} className="w-full rounded-2xl bg-zinc-950 px-5 py-4 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Start Block</button>}
            {state === 'Running' && manual && <div className="space-y-3"><button onClick={() => runCommand(block, 'advance', { manualPosition: position, unitStatus: 'Recorded', actuals: [] })} disabled={commandsDisabled} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800 disabled:opacity-50">Record {unitLabel}</button><button type="button" onClick={() => setDetailsOwner(detailsOwner === detailsKey ? null : detailsKey)} disabled={commandsDisabled} className="w-full rounded-xl border border-zinc-300 px-4 py-2 text-sm font-bold disabled:opacity-50 dark:border-zinc-700">{detailsOwner === detailsKey ? 'Hide performance details' : 'Record performance details'}</button>{detailsOwner === detailsKey && <ManualUnitEditor key={`${block.currentAttemptId}-${position}`} protocol={block.protocol} exercises={unitOrders.map(order => findExercise(block, order)).filter((exercise): exercise is StructuredProtocolExercise => exercise !== null)} position={position} unitLabel={unitLabel} busy={commandsDisabled} submitLabel={`Save ${unitLabel}`} onSubmit={(unitStatus, actuals) => runCommand(block, 'advance', { manualPosition: position, unitStatus, actuals })} />}</div>}
            {state === 'Running' && <div className="grid grid-cols-2 gap-3"><button onClick={() => runCommand(block, 'pause')} disabled={commandsDisabled} className="rounded-2xl bg-amber-100 px-5 py-3 font-black text-amber-900 disabled:opacity-50"><Pause className="mr-2 inline h-4 w-4" />Pause</button><button onClick={() => runCommand(block, 'cancel')} disabled={commandsDisabled} className="rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700 disabled:opacity-50"><X className="mr-2 inline h-4 w-4" />Cancel block</button></div>}
            {state === 'Paused' && resolutionBlockId !== block.blockId && <div className="space-y-3"><p className="text-center text-sm font-bold text-amber-700">Paused. End this block now to save everything recorded so far.</p><button onClick={() => runCommand(block, 'resume')} disabled={commandsDisabled} className="w-full rounded-2xl bg-emerald-100 px-5 py-3 font-black text-emerald-800 disabled:opacity-50">Resume</button><button onClick={() => runCommand(block, 'finish_early')} disabled={commandsDisabled} className="w-full rounded-2xl bg-zinc-200 px-4 py-3 font-black disabled:opacity-50">I&apos;m finished</button><button onClick={() => openResolution(block, 'record_exception')} disabled={commandsDisabled} className="w-full rounded-2xl border border-zinc-300 px-4 py-3 text-sm font-bold disabled:opacity-50 dark:border-zinc-700">Review or add details</button><button onClick={() => runCommand(block, 'cancel')} disabled={commandsDisabled} className="w-full rounded-2xl bg-red-50 px-5 py-3 font-black text-red-700 disabled:opacity-50">Cancel block</button></div>}
            {state === 'AwaitingResolution' && resolutionBlockId !== block.blockId && <div className="space-y-3">{manual ? <button onClick={() => runCommand(block, allRecorded ? 'resolve_as_prescribed' : 'record_exception')} disabled={commandsDisabled} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800 disabled:opacity-50">Save block result</button> : <><button onClick={() => block.protocol.kind === 'AMRAP' ? openResolution(block, 'resolve_as_prescribed') : runCommand(block, 'resolve_as_prescribed')} disabled={commandsDisabled} className="w-full rounded-2xl bg-emerald-100 px-5 py-4 font-black text-emerald-800 disabled:opacity-50">I did it!</button><button onClick={() => openResolution(block, 'record_exception')} disabled={commandsDisabled} className="w-full rounded-2xl border px-5 py-3 font-black disabled:opacity-50">It didn&apos;t go as planned</button></>}</div>}
            {state === 'Resolved' && <div className="space-y-3 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-950/50"><p className="font-black">{protocolResultLabel(block.result?.category)}</p>{block.result?.aggregate?.completedRounds !== null && block.result?.aggregate?.completedRounds !== undefined && <p className="text-sm">Rounds recorded: {block.result.aggregate.completedRounds}</p>}{block.result?.note && <p className="text-sm text-zinc-600 dark:text-zinc-300"><strong>Block note:</strong> {block.result.note}</p>}<div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setProtocolNote(block.result?.note ?? ''); setNoteOwner(noteOwner === block.blockId ? null : block.blockId); }} disabled={commandsDisabled} className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-bold disabled:opacity-50 dark:border-zinc-700">{block.result?.note ? 'Edit block note' : 'Add block note'}</button>{manual && <button type="button" onClick={() => setDetailsOwner(detailsOwner === block.blockId ? null : block.blockId)} disabled={commandsDisabled} className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-bold disabled:opacity-50 dark:border-zinc-700">{detailsOwner === block.blockId ? 'Hide review' : 'Review performance details'}</button>}</div>{noteOwner === block.blockId && <div className="space-y-2"><label className="block text-xs font-bold">Block note (optional)<textarea aria-label="Block note" value={protocolNote} onChange={event => setProtocolNote(event.target.value)} maxLength={2000} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><button type="button" onClick={() => runCommand(block, 'record_note', { note: protocolNote })} disabled={commandsDisabled} className="w-full rounded-xl bg-zinc-950 px-3 py-2 text-sm font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Save block note</button></div>}{manual && detailsOwner === block.blockId && block.result?.unitResults?.map(unit => <ManualUnitEditor key={`${unit.position}-${unit.recordedAtMs}-${unit.status}`} protocol={block.protocol!} exercises={expectedExerciseOrders(block.protocol!, unit.position, Math.max(1, block.exercises.length)).map(order => findExercise(block, order)).filter((exercise): exercise is StructuredProtocolExercise => exercise !== null)} position={unit.position} unitLabel={protocolUnitLabel(unit.kind, unit.position)} initial={unit} busy={commandsDisabled} submitLabel="Save changes" onSubmit={(unitStatus, actuals) => runCommand(block, 'record_unit', { manualPosition: unit.position, unitStatus, actuals })} />)}</div>}
            {state === 'CancelledReset' && <p className="rounded-2xl bg-red-50 p-4 text-center text-sm font-bold text-red-700">Block cancelled. Start again when ready.</p>}
            {resolutionBlockId === block.blockId && <div className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/60"><h3 className="font-black">{resolutionCommand === 'record_exception' ? 'What happened?' : 'Record your result'}</h3>{block.protocol.kind === 'AMRAP' && <label className="block text-xs font-bold">Rounds recorded<input aria-label="AMRAP rounds recorded" type="number" min="0" value={completedRounds} onChange={event => setCompletedRounds(event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label>}{block.exercises.map(exercise => { const draft = exceptionDraft[exercise.exerciseOrderInBlock]; if (!draft) return null; const update = (field: keyof typeof draft, value: string | boolean) => setExceptionDraft(current => ({ ...current, [exercise.exerciseOrderInBlock]: { ...current[exercise.exerciseOrderInBlock], [field]: value } })); return <fieldset key={exercise.workoutExerciseId} className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><legend className="px-1 text-sm font-black">{block.exercises.length > 1 && <input aria-label={`Select ${exercise.exerciseNameSnapshot}`} type="checkbox" checked={draft.selected} onChange={event => update('selected', event.target.checked)} className="mr-2" />}{exercise.exerciseNameSnapshot}</legend>{draft.selected && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><label className="text-xs font-bold">Reps<input aria-label={`${exercise.exerciseNameSnapshot} actual reps`} type="number" min="0" value={draft.actualReps} onChange={event => update('actualReps', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Load {exercise.targetLoadUnit ?? ''}<input aria-label={`${exercise.exerciseNameSnapshot} actual load`} type="number" min="0" step="0.5" value={draft.actualLoadValue} onChange={event => update('actualLoadValue', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">Seconds<input aria-label={`${exercise.exerciseNameSnapshot} actual duration`} type="number" min="0" value={draft.actualDurationSec} onChange={event => update('actualDurationSec', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label><label className="text-xs font-bold">RPE<input aria-label={`${exercise.exerciseNameSnapshot} actual RPE`} type="number" min="1" max="10" step="0.5" value={draft.actualRPE} onChange={event => update('actualRPE', event.target.value)} className="mt-1 w-full rounded-lg border p-2 dark:border-zinc-700 dark:bg-zinc-900" /></label></div>}</fieldset>; })}<p className="text-xs text-zinc-500">Exercise notes stay available from the block’s Coaching and exercise notes control.</p><div className="grid grid-cols-2 gap-3"><button onClick={() => setResolutionBlockId(null)} disabled={commandsDisabled} className="rounded-xl border px-4 py-3 font-bold disabled:opacity-50">Back</button><button onClick={() => submitResolution(block)} disabled={commandsDisabled} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Save result</button></div></div>}
          </> : <div className="space-y-4"><p className="rounded-xl bg-zinc-50 p-3 text-sm text-zinc-500 dark:bg-zinc-950/50">Use the prescribed sets and the static rest guidance below.</p>{block.exercises.map(exercise => <div key={exercise.workoutExerciseId} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-700"><h3 className="font-black">{exercise.exerciseNameSnapshot}</h3><p className="text-sm font-semibold">{exercise.targetSets} sets · {exercisePrescription(exercise)}</p>{exercise.recommendedRestSec !== null && <p className="text-sm text-zinc-500">Rest guidance: {formatProtocolDuration(exercise.recommendedRestSec)}</p>}{exercise.sets.map(set => renderSetProtocol(block, exercise, set))}</div>)}{renderExerciseNotes(block)}</div>}
          {block.protocol && renderExerciseNotes(block)}
        </div>
      </section>;
    })}
    {workout.cooldownPlan && <section data-testid="structured-cooldown" className="rounded-2xl border border-violet-200 bg-violet-50 p-5 dark:border-violet-900 dark:bg-violet-950/25"><p className="font-mono text-xs font-black uppercase tracking-widest text-violet-700 dark:text-violet-300">Cooldown</p><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{workout.cooldownPlan}</p></section>}
    {workout.workoutStatus === WorkoutStatus.InProgress && <button onClick={() => setFinishOpen(true)} disabled={commandsDisabled} className="w-full rounded-2xl bg-zinc-950 px-6 py-4 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">Finish Workout</button>}
    {workout.workoutStatus === WorkoutStatus.Completed && <section data-testid="workout-completion-confirmation" className="space-y-4 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100"><div className="flex items-center gap-3"><Check className="h-6 w-6" /><div><h2 className="text-xl font-black">Workout completed</h2><p className="text-sm">Your workout results have been saved.</p></div></div>{workout.sessionRPE !== null && workout.sessionRPE !== undefined && <p className="text-sm"><strong>Session RPE:</strong> {workout.sessionRPE}</p>}{workout.workoutNotes && <p className="text-sm"><strong>Workout notes:</strong> {workout.workoutNotes}</p>}<button type="button" onClick={() => navigate(`/history?workoutId=${encodeURIComponent(workout.workoutId)}`)} className="w-full rounded-2xl bg-emerald-900 px-5 py-3 font-black text-white">View in History</button></section>}
    {finishOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div role="dialog" aria-modal="true" aria-labelledby="structured-finish-title" className="w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl dark:bg-zinc-900"><h2 id="structured-finish-title" className="text-xl font-black">Finish your session</h2>{busyOwner === 'finish' && pendingLabel && <PendingStatus label={pendingLabel} />}{unresolvedCount > 0 && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><strong>{unresolvedCount} workout section{unresolvedCount === 1 ? ' is' : 's are'} unfinished.</strong> Recorded work and performance details will be preserved; only the unfinished remainder will be marked skipped.</div>}<label className="block text-sm font-bold">Session RPE<select value={sessionRPE} onChange={event => setSessionRPE(event.target.value)} disabled={commandsDisabled} className="mt-1 w-full rounded-xl border p-3 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950"><option value="">Not recorded</option>{[1,2,3,4,5,6,7,8,9,10].map(value => <option key={value}>{value}</option>)}</select></label><label className="block text-sm font-bold">Workout notes<textarea value={workoutNotes} onChange={event => setWorkoutNotes(event.target.value)} disabled={commandsDisabled} className="mt-1 w-full rounded-xl border p-3 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950" /></label><div className="grid grid-cols-2 gap-3"><button onClick={() => setFinishOpen(false)} disabled={commandsDisabled} className="rounded-xl border px-4 py-3 font-bold disabled:opacity-50">Go Back</button><button onClick={() => finishCurrentWorkout(unresolvedCount > 0)} disabled={commandsDisabled} className="rounded-xl bg-zinc-950 px-4 py-3 font-black text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950">{unresolvedCount > 0 ? 'Finish and mark unfinished work skipped' : 'Complete Workout'}</button></div></div></div>}
  </div>;
}
