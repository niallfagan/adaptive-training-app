/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Moon, Sun, ShieldAlert, LogOut, Database, Layers, RefreshCw, CheckCircle, XCircle, AlertTriangle, ChevronDown, ChevronUp, Trash2, Calendar } from 'lucide-react';
import { doc, collection, getDocs, getDoc, query, where, writeBatch } from 'firebase/firestore';
import { db, auth } from '../firebase';
import TrainingLocationsSettings from './TrainingLocationsSettings';
import { formatLoad } from '../utils/formatters';

interface SettingsViewProps {
  onSignOut?: () => void;
  userEmail?: string;
}

export default function SettingsView({ onSignOut, userEmail }: SettingsViewProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return 'dark'; // Default to modern dark mode
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };


  // Developer & Admin Tools Expandable State
  const [devToolsExpanded, setDevToolsExpanded] = useState(false);

  // Deletion Tool States - Strictly component-local in-memory states only (Never persisted to localStorage/sessionStorage/Firestore)
  const [deleteDate, setDeleteDate] = useState<string>(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [workoutsList, setWorkoutsList] = useState<any[]>([]);
  const [loadingWorkouts, setLoadingWorkouts] = useState(false);
  const [confirmingWorkoutId, setConfirmingWorkoutId] = useState<string | null>(null);
  const [deletingWorkoutId, setDeletingWorkoutId] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [deletionLogs, setDeletionLogs] = useState<string[]>([]);

  const fetchWorkoutsForDeletion = async () => {
    if (!auth.currentUser) return;
    setLoadingWorkouts(true);
    setDeleteError(null);
    setDeleteSuccess(null);
    setWorkoutsList([]);
    try {
      const uid = auth.currentUser.uid;
      const workoutsRef = collection(db, 'users', uid, 'workouts');
      const q = query(workoutsRef, where('workoutDate', '==', deleteDate));
      const qSnap = await getDocs(q);

      const loadedWorkouts: any[] = [];

      for (const d of qSnap.docs) {
        const data = d.data();
        const workoutId = d.id;

        // Filter out: Exclude Manual workouts and seeded_workout_YYYY-MM-DD
        const source = data.source;
        const isSeeded = workoutId.startsWith('seeded_workout_');

        if (source === 'Manual' || isSeeded) {
          continue;
        }

        if (source !== 'Imported' && source !== 'Custom GPT') {
          continue;
        }

        // Fetch exercise count and set count
        const exercisesRef = collection(db, 'users', uid, 'workouts', workoutId, 'exercises');
        const exercisesSnap = await getDocs(exercisesRef);
        const exerciseCount = exercisesSnap.size;

        let setCount = 0;
        for (const exDoc of exercisesSnap.docs) {
          const setsRef = collection(db, 'users', uid, 'workouts', workoutId, 'exercises', exDoc.id, 'sets');
          const setsSnap = await getDocs(setsRef);
          setCount += setsSnap.size;
        }

        // Find matching receipt
        const receiptQuery = query(collection(db, 'users', uid, 'workoutImports'), where('workoutId', '==', workoutId));
        const receiptSnap = await getDocs(receiptQuery);
        const importRequestId = receiptSnap.empty ? 'None' : receiptSnap.docs[0].id;

        loadedWorkouts.push({
          workoutId,
          workoutName: data.workoutName,
          workoutDate: data.workoutDate,
          workoutStatus: data.workoutStatus,
          source,
          importRequestId,
          exerciseCount,
          setCount
        });
      }

      setWorkoutsList(loadedWorkouts);
    } catch (err: any) {
      console.error('Failed to load workouts for deletion: ', err);
      setDeleteError(err.message || String(err));
    } finally {
      setLoadingWorkouts(false);
    }
  };

  const handleDeleteWorkout = async (workout: any) => {
    if (!auth.currentUser) return;

    // Guard: double-click or multiple parallel clicks are ignored
    if (deletingWorkoutId !== null) {
      console.warn('Deletion is already in progress. Ignoring duplicate trigger.');
      return;
    }

    const workoutId = workout.workoutId;
    setDeletingWorkoutId(workoutId);
    setDeleteError(null);
    setDeleteSuccess(null);

    const logs: string[] = [];
    const addLog = (msg: string) => {
      console.log(msg);
      logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
      setDeletionLogs([...logs]);
    };

    addLog(`Initiating deletion for Workout ID: ${workoutId}`);

    try {
      if (deleteConfirmText !== 'DELETE') {
        throw new Error('Confirmation text mismatch. Please type DELETE to confirm.');
      }

      const uid = auth.currentUser.uid;

      // 1. Fetch all Exercises
      addLog('Retrieving nested exercises...');
      const exercisesRef = collection(db, 'users', uid, 'workouts', workoutId, 'exercises');
      const exercisesSnap = await getDocs(exercisesRef);
      addLog(`Found ${exercisesSnap.size} exercises.`);

      // 2. Fetch all sets for each exercise and collect them
      let totalSetsCount = 0;
      const exerciseSetsSnapshots: { exId: string; docs: any[] }[] = [];

      for (const exDoc of exercisesSnap.docs) {
        const exId = exDoc.id;
        addLog(`Retrieving sets for exercise: ${exId}`);
        const setsRef = collection(db, 'users', uid, 'workouts', workoutId, 'exercises', exId, 'sets');
        const setsSnap = await getDocs(setsRef);
        addLog(`Found ${setsSnap.size} sets for exercise ${exId}.`);
        exerciseSetsSnapshots.push({ exId, docs: setsSnap.docs });
        totalSetsCount += setsSnap.size;
      }

      // 3. Find matching WorkoutImportReceipt
      addLog('Scanning for associated WorkoutImportReceipt...');
      const receiptQuery = query(collection(db, 'users', uid, 'workoutImports'), where('workoutId', '==', workoutId));
      const receiptSnap = await getDocs(receiptQuery);
      const receiptCount = receiptSnap.size;
      addLog(`Found ${receiptCount} matching import receipts.`);

      // 4. Calculate totalDeletes before queueing batch deletes
      const totalDeletes = totalSetsCount + exercisesSnap.size + receiptCount + 1;
      addLog(`Total calculated deletes: ${totalDeletes} (Sets: ${totalSetsCount}, Exercises: ${exercisesSnap.size}, Receipts: ${receiptCount}, Parent: 1)`);

      if (totalDeletes > 500) {
        throw new Error('This workout contains more than 500 related documents and cannot be deleted with the developer cleanup tool.');
      }

      // Now create the deletion batch
      const batch = writeBatch(db);

      // Queue sets deletions
      for (const item of exerciseSetsSnapshots) {
        addLog(`Queuing set deletions for exercise ${item.exId}...`);
        item.docs.forEach((setDoc: any) => {
          batch.delete(setDoc.ref);
        });
      }

      // Queue exercises deletions
      exercisesSnap.docs.forEach((exDoc) => {
        addLog(`Queuing deletion for exercise document: ${exDoc.id}`);
        batch.delete(exDoc.ref);
      });

      // Queue matching receipt deletions
      receiptSnap.docs.forEach((receiptDoc) => {
        addLog(`Queuing deletion for import receipt document: ${receiptDoc.id}`);
        batch.delete(receiptDoc.ref);
      });

      // Queue parent Workout deletion
      addLog('Queuing deletion for parent Workout document.');
      const workoutRef = doc(db, 'users', uid, 'workouts', workoutId);
      batch.delete(workoutRef);

      // 5. Commit batch write
      addLog('Executing atomic batch deletion commit in Firestore...');
      await batch.commit();
      addLog('Atomic batch write committed successfully.');

      // 6. Verification check
      addLog('Verifying that no related documents remain...');
      const checkWorkoutSnap = await getDoc(workoutRef);
      if (checkWorkoutSnap.exists()) {
        throw new Error('Verification Failed: Parent workout document still exists after deletion!');
      }

      const checkExercisesSnap = await getDocs(exercisesRef);
      if (!checkExercisesSnap.empty) {
        throw new Error('Verification Failed: Nested exercise documents still exist after deletion!');
      }

      if (!receiptSnap.empty) {
        const checkReceiptSnap = await getDoc(receiptSnap.docs[0].ref);
        if (checkReceiptSnap.exists()) {
          throw new Error('Verification Failed: Associated import receipt still exists after deletion!');
        }
      }

      addLog('Verification Complete: All related documents and subcollections successfully purged.');
      setDeleteSuccess(`Workout "${workout.workoutName}" and all associated nested exercises, set logs, and import receipts were successfully deleted.`);
      setDeleteConfirmText('');
      setConfirmingWorkoutId(null);
      setDeletionLogs([]);

      // Refresh list
      await fetchWorkoutsForDeletion();
    } catch (err: any) {
      console.error('Deletion error: ', err);
      addLog(`FATAL ERROR during deletion: ${err.message || String(err)}`);
      setDeleteError(err.message || String(err));
    } finally {
      setDeletingWorkoutId(null);
    }
  };

  useEffect(() => {
    if (devToolsExpanded && auth.currentUser) {
      fetchWorkoutsForDeletion();
    }
  }, [deleteDate, devToolsExpanded]);

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Configure application preferences and view schema configurations.
        </p>
      </div>

      {/* User Information */}
      {userEmail && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-2">
          <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Account</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-base font-medium text-zinc-950 dark:text-zinc-50">{userEmail}</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Authorized User Account</p>
            </div>
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="flex items-center space-x-2 px-3 py-1.5 border border-zinc-200 dark:border-zinc-800 text-red-600 dark:text-red-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Theme Preference */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Appearance</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-base font-medium text-zinc-900 dark:text-zinc-50">Color Theme</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Toggle between light or dark display interface</p>
          </div>
          <button
            onClick={toggleTheme}
            className="flex items-center space-x-2 px-4 py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-50 rounded-xl transition-colors font-medium text-sm"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-4 h-4" />
                <span>Dark Theme</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Light Theme</span>
              </>
            )}
          </button>
        </div>
      </div>

      <TrainingLocationsSettings />

      {/* App Versions */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">System Metadata</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">PWA Build Version</span>
            <span className="text-sm font-mono text-zinc-900 dark:text-zinc-50 font-medium">1.0.0 (Slice 1)</span>
          </div>
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">Database Engine</span>
            <span className="text-sm text-zinc-900 dark:text-zinc-50 font-medium flex items-center space-x-1.5">
              <Database className="w-4 h-4 text-orange-500" />
              <span>Cloud Firestore</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">Data Schema Version</span>
            <span className="text-sm font-mono text-zinc-900 dark:text-zinc-50 font-medium flex items-center space-x-1">
              <Layers className="w-4 h-4 text-blue-500" />
              <span>3.0 (Catalog v1.1)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Developer & Admin Tools */}
      {userEmail === 'njfagan@gmail.com' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
          {/* Collapsible Header */}
          <button
            onClick={() => setDevToolsExpanded(!devToolsExpanded)}
            className="w-full flex items-center justify-between p-5 bg-zinc-50 hover:bg-zinc-100/70 dark:bg-zinc-900 dark:hover:bg-zinc-850 border-b border-zinc-150 dark:border-zinc-800 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center space-x-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Developer & Admin Tools
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Exclusive administration utilities for authorized maintenance.
                </p>
              </div>
            </div>
            {devToolsExpanded ? (
              <ChevronUp className="w-5 h-5 text-zinc-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-zinc-500" />
            )}
          </button>

          {devToolsExpanded && (
            <div className="p-5 space-y-8 divide-y divide-zinc-200 dark:divide-zinc-800">

              {/* Delete Test Workout */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-red-500" />
                  <h4 className="text-sm font-bold text-zinc-850 dark:text-zinc-200 uppercase tracking-wider">
                    Delete Test Workout (Admin Tool)
                  </h4>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Query and delete imported or Custom GPT workouts. This tool allows verified administrators to permanently purge test workouts along with their nested exercises, set logs, and import receipts, ensuring the database remains pristine.
                </p>

                {/* Date Selector and Refresh Button */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                      <Calendar className="w-4 h-4" />
                    </span>
                    <input
                      type="date"
                      value={deleteDate}
                      onChange={(e) => setDeleteDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-900 dark:focus:ring-zinc-100 dark:focus:border-zinc-100 transition-all cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={fetchWorkoutsForDeletion}
                    disabled={loadingWorkouts}
                    className="py-2 px-4 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-705 text-zinc-800 dark:text-zinc-200 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingWorkouts ? 'animate-spin' : ''}`} />
                    <span>Fetch Workouts</span>
                  </button>
                </div>

                {/* Status/Success/Error logs */}
                {deleteError && (
                  <div className="p-4 bg-red-50 dark:bg-red-955/20 border border-red-200 dark:border-red-900/30 rounded-xl space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-red-900 dark:text-red-300">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      <span>Deletion/Query Error</span>
                    </div>
                    <p className="font-mono text-[11px] text-red-800 dark:text-red-405">{deleteError}</p>
                  </div>
                )}

                {deleteSuccess && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-955/20 border border-emerald-200 dark:border-emerald-900/30 rounded-xl space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-950 dark:text-emerald-305">
                      <CheckCircle className="w-4 h-4 text-emerald-505 shrink-0" />
                      <span>Deletion Successful</span>
                    </div>
                    <p className="text-emerald-805 dark:text-emerald-405 font-medium">{deleteSuccess}</p>
                  </div>
                )}

                {/* Workouts List or Empty State */}
                {loadingWorkouts ? (
                  <div className="py-8 flex flex-col items-center justify-center text-zinc-400 space-y-2">
                    <RefreshCw className="w-6 h-6 animate-spin text-zinc-400" />
                    <span className="text-xs font-medium">Scanning date {deleteDate} for test workouts...</span>
                  </div>
                ) : workoutsList.length === 0 ? (
                  <div className="py-6 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center text-zinc-400 text-xs text-center p-4">
                    <span>No Imported or Custom GPT workouts found for {deleteDate}.</span>
                    <span className="text-[10px] mt-1 text-zinc-400 font-medium">Note: Manual workouts and seeded fixtures are omitted from this cleanup tool.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block font-mono">
                      Workouts Eligible for Deletion ({workoutsList.length}):
                    </span>
                    <div className="divide-y divide-zinc-150 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-zinc-50/50 dark:bg-zinc-950/20">
                      {workoutsList.map((workout) => {
                        const isTargetDeleter = deletingWorkoutId === workout.workoutId;
                        const isConfirmingThis = confirmingWorkoutId === workout.workoutId;
                        const currentConfirmText = isConfirmingThis ? deleteConfirmText : '';
                        const isDeleteButtonEnabled = currentConfirmText === 'DELETE' && deletingWorkoutId === null;
                        return (
                          <div key={workout.workoutId} className="p-4 space-y-3 bg-white dark:bg-zinc-900/60">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <h5 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                                  {workout.workoutName}
                                </h5>
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                                  <span>Date: <strong className="text-zinc-700 dark:text-zinc-300">{workout.workoutDate}</strong></span>
                                  <span>•</span>
                                  <span>Status: <strong className="text-zinc-700 dark:text-zinc-300">{workout.workoutStatus}</strong></span>
                                  <span>•</span>
                                  <span>Source: <strong className="text-zinc-700 dark:text-zinc-300">{workout.source}</strong></span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 rounded font-mono text-[10px] font-bold border border-violet-200 dark:border-violet-900/40">
                                  {workout.exerciseCount} Ex / {workout.setCount} Sets
                                </span>
                              </div>
                            </div>

                            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150 dark:border-zinc-850 rounded-lg text-[11px] font-mono space-y-1 text-zinc-500 dark:text-zinc-400">
                              <div><span className="font-semibold text-zinc-400">Workout ID:</span> <span className="text-zinc-700 dark:text-zinc-300 break-all select-all">{workout.workoutId}</span></div>
                              <div><span className="font-semibold text-zinc-400">Import Request ID:</span> <span className="text-zinc-700 dark:text-zinc-300 break-all select-all">{workout.importRequestId}</span></div>
                            </div>

                            {/* Confirm Form input for target workout */}
                            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/50 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <div className="flex-1">
                                <input
                                  type="text"
                                  value={currentConfirmText}
                                  onChange={(e) => {
                                    setConfirmingWorkoutId(workout.workoutId);
                                    setDeleteConfirmText(e.target.value);
                                  }}
                                  disabled={deletingWorkoutId !== null}
                                  placeholder='Type "DELETE" to enable purging'
                                  className="w-full px-3 py-1.5 font-mono text-xs bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 rounded-lg border border-zinc-300 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 transition-all text-center placeholder:font-sans placeholder:text-[11px]"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteWorkout(workout)}
                                disabled={!isDeleteButtonEnabled}
                                className={`py-1.5 px-4 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm ${
                                  isDeleteButtonEnabled
                                    ? 'bg-red-600 hover:bg-red-700 text-white'
                                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed border border-zinc-200 dark:border-zinc-750'
                                }`}
                              >
                                {isTargetDeleter ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    <span>Purging...</span>
                                  </>
                                ) : (
                                  <>
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Purge Workout</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {/* Deletion logs console */}
                            {isTargetDeleter && deletionLogs.length > 0 && (
                              <div className="p-3 bg-zinc-950 text-zinc-200 rounded-lg font-mono text-[9.5px] border border-zinc-800 max-h-40 overflow-y-auto space-y-1 select-all leading-normal text-left shadow-inner">
                                <p className="font-sans font-bold text-zinc-400 mb-1">Purge Execution Console Logs:</p>
                                {deletionLogs.map((log, idx) => (
                                  <div key={idx} className="whitespace-pre-wrap">{log}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      )}
    </div>
  );
}
