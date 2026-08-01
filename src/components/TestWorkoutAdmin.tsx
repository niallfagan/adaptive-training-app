import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileJson, RefreshCw, Trash2 } from 'lucide-react';

import { auth } from '../firebase';
import {
  importWorkoutAtomics,
  validateWorkoutImportPayload,
  type MappedWorkoutImportPlan,
  type ValidationError
} from '../utils/workoutImporter';
import {
  deleteAllTestWorkouts,
  deleteTestWorkout,
  listTestWorkouts,
  type TestWorkoutSummary
} from '../utils/testWorkoutAdmin';
import { createTestWorkoutExamplePayload } from '../utils/testWorkoutExample';

export default function TestWorkoutAdmin() {
  const [json, setJson] = useState('');
  const [validatedText, setValidatedText] = useState<string | null>(null);
  const [mappedPayload, setMappedPayload] = useState<MappedWorkoutImportPlan | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [loaderStatus, setLoaderStatus] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [inserting, setInserting] = useState(false);
  const [workouts, setWorkouts] = useState<TestWorkoutSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [bulkPreview, setBulkPreview] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);

  const canInsert = mappedPayload !== null && validatedText === json && !inserting;
  const hasFailures = useMemo(() => deleteStatus?.startsWith('Cleanup incomplete') ?? false, [deleteStatus]);

  const refresh = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      setWorkouts(await listTestWorkouts(auth.currentUser.uid));
    } catch (error) {
      setDeleteStatus(`Unable to load test workouts: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setLoading(false); }
  };

  useEffect(() => { void refresh(); }, []);

  const validate = async () => {
    if (!auth.currentUser) return;
    setValidating(true); setLoaderStatus(null); setValidationErrors([]); setMappedPayload(null); setValidatedText(null);
    try {
      let parsed: unknown;
      try { parsed = JSON.parse(json); } catch (error) {
        throw new Error(`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
      }
      const result = await validateWorkoutImportPayload(parsed, auth.currentUser.uid);
      if (!result.valid || !result.mappedPayload) {
        setValidationErrors(result.errors);
        setLoaderStatus(`Validation failed with ${result.errors.length} error${result.errors.length === 1 ? '' : 's'}.`);
        return;
      }
      setMappedPayload(result.mappedPayload); setValidatedText(json);
      setLoaderStatus(`Validation passed: ${result.stats?.totalExercises ?? 0} exercises, ${result.stats?.totalSets ?? 0} sets, ${result.stats?.totalOperations ?? 0} atomic writes.`);
    } catch (error) { setLoaderStatus(error instanceof Error ? error.message : String(error)); }
    finally { setValidating(false); }
  };

  const insert = async () => {
    if (!auth.currentUser || !canInsert || !mappedPayload) return;
    setInserting(true); setLoaderStatus('Inserting validated test workout…');
    const result = await importWorkoutAtomics(auth.currentUser.uid, mappedPayload, { isTestWorkout: true });
    if (result.success) {
      setLoaderStatus(`${result.alreadyImported ? 'Existing marked test workout found' : 'Test workout created'} successfully. Workout ID: ${result.workoutId}`);
      await refresh();
    } else setLoaderStatus(`Insertion failed: ${result.errorMessage ?? 'Unknown error'}`);
    setInserting(false);
  };

  const removeOne = async (workout: TestWorkoutSummary) => {
    if (!auth.currentUser || deleteTarget !== workout.workoutId || loading) return;
    setLoading(true);
    setDeleteStatus(`Deleting ${workout.workoutId}…`);
    const result = await deleteTestWorkout(auth.currentUser.uid, workout.workoutId);
    setDeleteStatus(result.success ? `Deleted test workout ${workout.workoutId} and ${result.deletedDocuments - 1} owned records; verification passed.` : `Cleanup incomplete for ${workout.workoutId}: ${result.error}`);
    setDeleteTarget(null); await refresh(); setLoading(false);
  };

  const removeAll = async () => {
    if (!auth.currentUser || !bulkPreview || loading || workouts.length === 0) return;
    setLoading(true); setDeleteStatus(`Deleting ${workouts.length} test workouts…`);
    const results = await deleteAllTestWorkouts(auth.currentUser.uid, workouts.map(item => item.workoutId));
    const failures = results.filter(item => !item.success);
    setDeleteStatus(failures.length === 0
      ? `Deleted all ${results.length} test workouts and verified that their records are gone.`
      : `Cleanup incomplete: ${failures.length} of ${results.length} workouts failed verification or deletion. ${failures.map(item => `${item.workoutId}: ${item.error}`).join(' | ')}`);
    setBulkPreview(false); await refresh(); setLoading(false);
  };

  return <div className="space-y-8">
    <section className="space-y-4" aria-labelledby="test-workout-loader-heading">
      <div className="flex items-center gap-2"><FileJson className="h-4 w-4 text-blue-500" /><h4 id="test-workout-loader-heading" className="text-sm font-bold uppercase tracking-wider">Test Workout Loader</h4></div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">Validate a current schema structured workout, then insert it as a Planned workout explicitly marked <code>isTestWorkout: true</code>.</p>
      <label htmlFor="test-workout-json" className="block text-xs font-bold">Structured workout JSON</label>
      <textarea id="test-workout-json" data-testid="test-workout-json" value={json} onChange={event => { setJson(event.target.value); setMappedPayload(null); setValidatedText(null); }} rows={14} spellCheck={false} className="w-full rounded-xl border border-zinc-300 bg-zinc-50 p-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" placeholder="Paste a supported structured workout JSON payload" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setJson(createTestWorkoutExamplePayload()); setMappedPayload(null); setValidatedText(null); setLoaderStatus('Example loaded. Validate it before insertion.'); }} className="rounded-lg border px-3 py-2 text-xs font-bold">Load valid example</button>
        <button type="button" data-testid="validate-test-workout" onClick={validate} disabled={!json.trim() || validating} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{validating ? 'Validating…' : 'Validate test workout'}</button>
        <button type="button" data-testid="insert-test-workout" onClick={insert} disabled={!canInsert} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{inserting ? 'Inserting…' : 'Insert validated test workout'}</button>
      </div>
      {loaderStatus && <div role="status" data-testid="test-workout-loader-status" className={`rounded-xl border p-3 text-xs font-semibold ${canInsert || loaderStatus.includes('successfully') ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'}`}>{loaderStatus}</div>}
      {validationErrors.length > 0 && <ul className="space-y-1 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900 dark:bg-red-950/30 dark:text-red-200">{validationErrors.map((error, index) => <li key={`${error.path}-${index}`}><strong>{error.path || 'payload'}:</strong> {error.message}</li>)}</ul>}
    </section>

    <section className="space-y-4 border-t border-zinc-200 pt-8 dark:border-zinc-800" aria-labelledby="test-workout-cleanup-heading">
      <div className="flex items-center gap-2"><Trash2 className="h-4 w-4 text-red-500" /><h4 id="test-workout-cleanup-heading" className="text-sm font-bold uppercase tracking-wider">Test Workout Cleanup</h4></div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">Only workouts with strict <code>isTestWorkout === true</code> eligibility appear. Source, name, date, and status do not grant deletion eligibility.</p>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={refresh} disabled={loading} className="rounded-lg border px-3 py-2 text-xs font-bold"><RefreshCw className={`mr-1 inline h-3 w-3 ${loading ? 'animate-spin' : ''}`} />Refresh all test workouts</button><button type="button" data-testid="preview-delete-all-test-workouts" onClick={() => setBulkPreview(true)} disabled={loading || workouts.length === 0} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Delete all test workouts</button></div>
      {deleteStatus && <div role="status" className={`rounded-xl border p-3 text-xs ${hasFailures ? 'border-red-400 bg-red-50 text-red-900' : 'border-blue-300 bg-blue-50 text-blue-900'}`}>{deleteStatus}</div>}
      <p className="text-xs font-bold">Explicitly marked test workouts ({workouts.length})</p>
      {workouts.length === 0 && !loading && <p className="rounded-xl border border-dashed p-4 text-center text-xs text-zinc-500">No explicitly marked test workouts found.</p>}
      <div className="space-y-2">{workouts.map(workout => <article key={workout.workoutId} className="rounded-xl border p-3 text-xs">
        <div className="flex flex-wrap justify-between gap-2"><div><strong>{workout.workoutName}</strong><div className="mt-1 text-zinc-500">{workout.workoutDate} · {workout.workoutStatus} · {workout.source}</div><div className="font-mono text-[10px]">{workout.workoutId} · {workout.exerciseCount} exercises · {workout.setCount} sets · {workout.attemptCount} attempts · {workout.receiptCount} receipts</div></div><button type="button" data-testid={`preview-delete-test-workout-${workout.workoutId}`} onClick={() => setDeleteTarget(workout.workoutId)} disabled={loading} className="rounded-lg border border-red-300 px-3 py-1 font-bold text-red-700 disabled:opacity-40">Delete this test workout</button></div>
        {deleteTarget === workout.workoutId && <div data-testid={`delete-test-workout-confirmation-${workout.workoutId}`} className="mt-3 space-y-3 border-t border-red-300 pt-3">
          <div className="flex items-center gap-2 font-black text-red-800 dark:text-red-200"><AlertTriangle className="h-4 w-4" />Permanently delete this test workout?</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1"><dt className="font-bold">Workout</dt><dd>{workout.workoutName}</dd><dt className="font-bold">Date</dt><dd>{workout.workoutDate}</dd><dt className="font-bold">Status</dt><dd>{workout.workoutStatus}</dd><dt className="font-bold">Workout ID</dt><dd className="font-mono text-[10px]">{workout.workoutId}</dd><dt className="font-bold">Owned records</dt><dd>{workout.exerciseCount} exercises · {workout.setCount} sets · {workout.attemptCount} attempts · {workout.receiptCount} receipts</dd></dl>
          <p className="font-bold text-red-800 dark:text-red-200">This deletion is permanent and cannot be undone.</p>
          <div className="flex gap-2"><button type="button" data-testid={`cancel-delete-test-workout-${workout.workoutId}`} onClick={() => setDeleteTarget(null)} disabled={loading} className="rounded-lg border px-3 py-2 font-bold">Cancel</button><button type="button" data-testid={`confirm-delete-test-workout-${workout.workoutId}`} onClick={() => void removeOne(workout)} disabled={loading} className="rounded-lg bg-red-700 px-3 py-2 font-bold text-white disabled:opacity-40">Yes, permanently delete</button></div>
        </div>}
      </article>)}</div>
      {bulkPreview && <div data-testid="delete-all-test-workouts-preview" className="space-y-3 rounded-xl border-2 border-red-500 bg-red-50 p-4 text-xs text-red-950 dark:bg-red-950/30 dark:text-red-100"><div className="flex items-center gap-2 font-black"><AlertTriangle className="h-4 w-4" />Delete all test workouts — {workouts.length} total</div><ul className="max-h-52 space-y-1 overflow-auto">{workouts.map(item => <li key={item.workoutId}>{item.workoutName} — {item.workoutDate} — {item.workoutStatus}</li>)}</ul><p className="font-bold">This deletion is permanent and cannot be undone.</p><div className="flex gap-2"><button type="button" data-testid="cancel-delete-all-test-workouts" onClick={() => setBulkPreview(false)} disabled={loading} className="rounded-lg border px-3 py-2 font-bold">Cancel</button><button type="button" data-testid="confirm-delete-all-test-workouts" onClick={() => void removeAll()} disabled={loading || workouts.length === 0} className="rounded-lg bg-red-700 px-3 py-2 font-bold text-white disabled:opacity-40">Yes, delete all test workouts</button></div></div>}
    </section>
  </div>;
}
