/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Moon, Sun, ShieldAlert, LogOut, Database, Layers, RefreshCw, Play, CheckCircle, XCircle, AlertTriangle, ChevronDown, ChevronUp, FileCode, Check, X, Sparkles, Trash2, Calendar } from 'lucide-react';
import { doc, updateDoc, collection, getDocs, getDoc, query, where, writeBatch } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { runV7Import, ImportResult, testOneExerciseWrite, testExerciseCollectionRead, TestWriteResult, TestReadResult } from '../utils/importer';
import exercisesSeed from '../data/exercises_seed.json';
import alternativesSeed from '../data/exercise_alternatives_seed.json';
import { runWorkoutSeeder, SeederStats } from '../utils/seeder';
import { Dumbbell, CloudOff } from 'lucide-react';
import { validateWorkoutImportPayload, importWorkoutAtomics, ValidationError } from '../utils/workoutImporter';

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

  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [includeMockMalformed, setIncludeMockMalformed] = useState(false);
  const [simulateUnauthorized, setSimulateUnauthorized] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
  const [corrupting, setCorrupting] = useState(false);
  const [corruptSuccess, setCorruptSuccess] = useState<string | null>(null);

  // Diagnostic Test States
  const [testingWrite, setTestingWrite] = useState(false);
  const [testWriteResult, setTestWriteResult] = useState<TestWriteResult | null>(null);
  const [testingRead, setTestingRead] = useState(false);
  const [testReadResult, setTestReadResult] = useState<TestReadResult | null>(null);

  // Milestone 6 Seeder States
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<SeederStats | null>(null);
  const [confirmSeed, setConfirmSeed] = useState(false);
  const [simulateSeedFixtureChange, setSimulateSeedFixtureChange] = useState(false);

  // Developer & Admin Tools Expandable State
  const [devToolsExpanded, setDevToolsExpanded] = useState(false);

  // Structured Workout Import States
  const [workoutImportJson, setWorkoutImportJson] = useState('');
  const [importValidating, setImportValidating] = useState(false);
  const [importValidationSuccess, setImportValidationSuccess] = useState<boolean | null>(null);
  const [importValidationErrors, setImportValidationErrors] = useState<ValidationError[]>([]);
  const [importValidationStats, setImportValidationStats] = useState<{ totalOperations: number; numExercises: number; numSets: number } | null>(null);
  const [importMappedPayload, setImportMappedPayload] = useState<any | null>(null);
  
  const [importRunning, setImportRunning] = useState(false);
  const [importSuccessResult, setImportSuccessResult] = useState<{
    success: boolean;
    alreadyImported?: boolean;
    workoutId?: string;
    isIdempotentShortCircuit?: boolean;
    error?: string;
    errorMessage?: string;
    isIdempotencyConflict?: boolean;
    isValidationError?: boolean;
    isUnexpectedError?: boolean;
  } | null>(null);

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

  const handleSeedWorkout = async () => {
    if (!auth.currentUser) return;
    setSeeding(true);
    setSeedResult(null);
    try {
      const res = await runWorkoutSeeder(
        auth.currentUser.uid,
        undefined, // automatically default to today's date in local TZ
        simulateSeedFixtureChange
      );
      setSeedResult(res);
    } catch (err: any) {
      console.error('Seeder failed: ', err);
      setSeedResult({
        created: 0,
        updated: 0,
        unchanged: 0,
        failed: 1,
        detailedErrors: [err.message || String(err)]
      });
    } finally {
      setSeeding(false);
      setConfirmSeed(false);
    }
  };

  const handleImport = async () => {
    if (!auth.currentUser) return;
    setImporting(true);
    setImportResult(null);
    try {
      const res = await runV7Import({
        userId: auth.currentUser.uid,
        exercisesSource: exercisesSeed,
        alternativesSource: alternativesSeed,
        includeMockMalformed,
        simulateUnauthorized,
      });
      setImportResult(res);
    } catch (err: any) {
      console.error('Import action failed: ', err);
    } finally {
      setImporting(false);
      setConfirmImport(false);
    }
  };

  const handleCorruptEX0001 = async () => {
    if (!auth.currentUser) return;
    setCorrupting(true);
    setCorruptSuccess(null);
    try {
      const docRef = doc(db, 'users', auth.currentUser.uid, 'exercises', 'EX0001');
      await updateDoc(docRef, {
        exerciseName: 'Back Squat - Corrupted Value for Test C'
      });
      setCorruptSuccess('Successfully changed EX0001 name to "Back Squat - Corrupted Value for Test C" in Firestore. Rerun the importer to test update count!');
    } catch (err: any) {
      setCorruptSuccess(`Failed to change EX0001: ${err.message || err}`);
    } finally {
      setCorrupting(false);
    }
  };

  const handleTestWrite = async () => {
    if (!auth.currentUser) return;
    setTestingWrite(true);
    setTestWriteResult(null);
    try {
      const ex0001 = exercisesSeed.find((e: any) => e.exerciseId === 'EX0001') || exercisesSeed[0];
      const res = await testOneExerciseWrite(auth.currentUser.uid, ex0001);
      setTestWriteResult(res);
    } catch (err: any) {
      console.error('Test write action failed: ', err);
    } finally {
      setTestingWrite(false);
    }
  };

  const handleTestRead = async () => {
    if (!auth.currentUser) return;
    setTestingRead(true);
    setTestReadResult(null);
    try {
      const res = await testExerciseCollectionRead(auth.currentUser.uid);
      setTestReadResult(res);
    } catch (err: any) {
      console.error('Test read action failed: ', err);
    } finally {
      setTestingRead(false);
    }
  };

  const handleLoadImportExample = () => {
    const examplePayload = {
      importRequestId: `workout_import_req_${Date.now()}`,
      workoutName: "Peak Hypertrophy Lower",
      workoutDate: new Date().toISOString().split('T')[0],
      workoutType: "Strength",
      coachSummary: "Focus on high mechanical tension and excellent control. Maximize depth on the Back Squats and control the eccentrics.",
      warmupPlan: "10 mins light cardio (bike or elliptical)\nDynamic mobility (leg swings, hip openers)\n2 warm-up sets on Back Squat with empty bar",
      cooldownPlan: "5 mins static stretching for legs (quads, hamstrings, calves)\nDeep breathing and relaxation",
      readinessId: null,
      source: "Imported",
      blocks: [
        {
          blockType: "Straight",
          blockOrder: 1,
          blockLabel: "A",
          exercises: [
            {
              exerciseId: "EX0001",
              exerciseName: "Back Squat",
              exerciseOrderInBlock: 1,
              targetSets: 3,
              targetReps: 5,
              targetLoadValue: 225,
              targetLoadUnit: "lb",
              targetLoadType: "Total Load",
              targetRPE: 8.5,
              recommendedRestSec: 180,
              restAfterExerciseSec: 120,
              displayedTechniqueCue: "Keep core locked, push chest out, explode upward."
            }
          ]
        },
        {
          blockType: "Superset",
          blockOrder: 2,
          blockLabel: "B",
          restBetweenExercisesSec: 45,
          restBetweenRoundsSec: 90,
          exercises: [
            {
              exerciseId: "EX0048",
              exerciseName: "Cable Lateral Raise",
              exerciseOrderInBlock: 1,
              targetSets: 3,
              targetReps: "12",
              targetLoadValue: 15,
              targetLoadUnit: "lb",
              targetLoadType: "Total Load",
              targetRPE: 9,
              recommendedRestSec: 45
            },
            {
              exerciseId: "EX0046",
              exerciseName: "Face Pull",
              exerciseOrderInBlock: 2,
              targetSets: 3,
              targetReps: "15",
              targetLoadValue: 30,
              targetLoadUnit: "lb",
              targetLoadType: "Total Load",
              targetRPE: 8,
              recommendedRestSec: 90,
              restAfterExerciseSec: 120
            }
          ]
        }
      ]
    };
    setWorkoutImportJson(JSON.stringify(examplePayload, null, 2));
    setImportValidationSuccess(null);
    setImportValidationErrors([]);
    setImportValidationStats(null);
    setImportMappedPayload(null);
    setImportSuccessResult(null);
  };

  const handleValidateImportJson = async () => {
    if (!auth.currentUser) return;
    setImportValidating(true);
    setImportValidationSuccess(null);
    setImportValidationErrors([]);
    setImportValidationStats(null);
    setImportMappedPayload(null);
    setImportSuccessResult(null);

    try {
      if (!workoutImportJson.trim()) {
        throw new Error("JSON payload cannot be empty.");
      }
      
      let parsed: any;
      try {
        parsed = JSON.parse(workoutImportJson);
      } catch (e: any) {
        throw new Error(`JSON Syntax Error: ${e.message}`);
      }

      const res = await validateWorkoutImportPayload(parsed, auth.currentUser.uid);
      
      setImportValidationErrors(res.errors);
      setImportValidationSuccess(res.valid);
      
      if (res.valid && res.mappedPayload && res.stats) {
        setImportMappedPayload(res.mappedPayload);
        setImportValidationStats({
          totalOperations: res.stats.totalOperations,
          numExercises: res.stats.totalExercises,
          numSets: res.stats.totalSets
        });
      }
    } catch (err: any) {
      setImportValidationSuccess(false);
      setImportValidationErrors([{
        path: 'root',
        value: null,
        message: err.message || String(err)
      }]);
    } finally {
      setImportValidating(false);
    }
  };

  const handleExecuteWorkoutImport = async () => {
    if (!auth.currentUser || !importMappedPayload || !importValidationSuccess) return;
    setImportRunning(true);
    setImportSuccessResult(null);

    try {
      const res = await importWorkoutAtomics(auth.currentUser.uid, importMappedPayload);
      
      const isConflict = !res.success && !!(res.errorMessage && res.errorMessage.includes('Idempotency Conflict'));
      
      setImportSuccessResult({
        success: res.success,
        alreadyImported: res.alreadyImported,
        workoutId: res.workoutId,
        isIdempotentShortCircuit: res.alreadyImported,
        error: res.errorMessage,
        errorMessage: res.errorMessage,
        isIdempotencyConflict: isConflict,
        isValidationError: false,
        isUnexpectedError: !res.success && !isConflict
      });

      if (res.success) {
        // Clear JSON on successful creation to avoid double imports
        setWorkoutImportJson('');
        setImportValidationSuccess(null);
        setImportValidationStats(null);
        setImportMappedPayload(null);
      }
    } catch (err: any) {
      setImportSuccessResult({
        success: false,
        error: err.message || String(err),
        errorMessage: err.message || String(err),
        isUnexpectedError: true
      });
    } finally {
      setImportRunning(false);
    }
  };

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
              <span>3.0 (V7 Aligned)</span>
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
                  Exclusive administration utilities, workout importers, and seeding systems.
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
              
              {/* SECTION 1: Structured Workout Import (Stage B) */}
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <FileCode className="w-4 h-4 text-violet-500" />
                  <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                    Structured Workout Import
                  </h4>
                </div>
                
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Validate and create a full workout template from raw JSON input. The importer matches exercises against your library, checks positional rules, evaluates operation counts, and executes an atomic write.
                </p>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleLoadImportExample}
                    className="py-1.5 px-3 bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/40 dark:hover:bg-violet-900/40 text-violet-700 dark:text-violet-350 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Load Example JSON</span>
                  </button>
                  <button
                    onClick={() => {
                      setWorkoutImportJson('');
                      setImportValidationSuccess(null);
                      setImportValidationErrors([]);
                      setImportValidationStats(null);
                      setImportMappedPayload(null);
                      setImportSuccessResult(null);
                    }}
                    className="py-1.5 px-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Clear Form
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block font-mono">
                    Input WorkoutImportPayload JSON:
                  </label>
                  <textarea
                    value={workoutImportJson}
                    onChange={(e) => setWorkoutImportJson(e.target.value)}
                    placeholder="Paste or load WorkoutImportPayload JSON here..."
                    rows={12}
                    className="w-full font-mono text-xs p-3 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 rounded-xl border border-zinc-350 dark:border-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 focus:border-zinc-900 dark:focus:border-zinc-100 transition-all shadow-inner"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleValidateImportJson}
                    disabled={importValidating || !workoutImportJson.trim()}
                    className="flex-1 py-2 px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-zinc-50 dark:text-zinc-950 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {importValidating ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Validating Payload...</span>
                      </>
                    ) : (
                      <span>Validate JSON & Resolve Exercises</span>
                    )}
                  </button>
                </div>

                {/* Validation Status Logs & Errors */}
                {importValidationSuccess === false && (
                  <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-red-900 dark:text-red-300">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      <span>Validation Failed ({importValidationErrors.length} errors found)</span>
                    </div>
                    <ul className="list-disc list-inside font-mono text-[10px] text-red-800 dark:text-red-400 space-y-1">
                      {importValidationErrors.map((err, idx) => (
                        <li key={idx}>
                          <span className="font-bold uppercase tracking-wider px-1 py-0.5 rounded bg-red-100 dark:bg-red-950 border border-red-200 text-[8px] mr-1">
                            ERROR
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400 font-bold">[{err.path}]:</span> {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {importValidationSuccess === true && importMappedPayload && (
                  <div className="space-y-4">
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/30 rounded-xl space-y-3 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-300">
                        <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>Validation Successful & Resolved!</span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="bg-white dark:bg-zinc-950 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-850">
                          <span className="text-zinc-500 block text-[9px] uppercase font-mono">Operations Count</span>
                          <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                            {importValidationStats?.totalOperations} (Safe)
                          </span>
                        </div>
                        <div className="bg-white dark:bg-zinc-955 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-850">
                          <span className="text-zinc-500 block text-[9px] uppercase font-mono">Exercises Resolved</span>
                          <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                            {importValidationStats?.numExercises}
                          </span>
                        </div>
                        <div className="bg-white dark:bg-zinc-955 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-850">
                          <span className="text-zinc-500 block text-[9px] uppercase font-mono">Target Sets</span>
                          <span className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                            {importValidationStats?.numSets}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-emerald-150 dark:border-emerald-900/20">
                        <span className="text-zinc-500 block text-[10px] font-mono mb-1">Payload Idempotency Hash:</span>
                        <code className="bg-white dark:bg-zinc-955 p-1.5 rounded border border-zinc-150 dark:border-zinc-850 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 break-all select-all block">
                          {importMappedPayload.payloadHash}
                        </code>
                      </div>
                    </div>

                    {/* Interactive Preview Panel */}
                    <div className="bg-zinc-50 dark:bg-zinc-850/30 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-3.5">
                      <h5 className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider font-mono">
                        Import Preview:
                      </h5>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-zinc-500 block">Workout Name:</span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{importMappedPayload.workoutName}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Workout Date:</span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{importMappedPayload.workoutDate}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Workout Type:</span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{importMappedPayload.workoutType}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Source Name:</span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{importMappedPayload.source}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-zinc-500 block text-xs font-semibold">Prescribed Exercises & Logs:</span>
                        <div className="space-y-2 text-xs">
                          {importMappedPayload.blocks?.map((block: any, bIdx: number) => (
                            <div key={bIdx} className="bg-white dark:bg-zinc-950 p-3 rounded-lg border border-zinc-150 dark:border-zinc-850 space-y-1.5 shadow-sm">
                              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850/50 pb-1.5">
                                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                                  Block {block.blockLabel} ({block.blockType})
                                </span>
                              </div>
                              <ul className="space-y-2">
                                {block.exercises?.map((ex: any, eIdx: number) => (
                                  <li key={eIdx} className="space-y-1 pl-2.5 border-l-2 border-violet-500/60 dark:border-violet-400/40">
                                    <div className="flex justify-between items-start">
                                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                                        {ex.exerciseNameSnapshot}
                                      </span>
                                      <span className="font-mono text-[9px] bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-500 dark:text-zinc-400 font-bold">
                                        ID: {ex.exerciseId}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                                      Targets: {ex.targetSets} sets × {ex.targetReps} reps • {ex.targetLoadValue} {ex.targetLoadUnit} • RPE {ex.targetRPE}
                                    </p>
                                    <p className="text-[9px] text-amber-600 dark:text-amber-400 font-mono italic">
                                      ✓ Prepopulating {ex.targetSets} SetLogs: status="Pending", reps={ex.targetReps}, load={ex.targetLoadValue}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={handleExecuteWorkoutImport}
                        disabled={importRunning}
                        className="w-full py-2.5 px-4 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition-colors shadow-sm cursor-pointer"
                      >
                        {importRunning ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Creating Workout in Firestore...</span>
                          </>
                        ) : (
                          <span>Confirm & Create Workout Template</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Import Creation Result Log */}
                {importSuccessResult && (
                  <div className={`p-4 rounded-xl space-y-3 text-xs ${
                    importSuccessResult.success 
                      ? 'bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 text-red-800 dark:text-red-300'
                  }`}>
                    <div className="flex items-center justify-between border-b pb-2 border-current/20">
                      <span className="font-bold text-sm">Workout Creation Result:</span>
                      <span className="px-2 py-0.5 rounded-full font-extrabold uppercase text-[10px] bg-white/40 dark:bg-black/40 border border-current/20">
                        {importSuccessResult.success 
                          ? (importSuccessResult.alreadyImported ? 'Already Imported' : 'Success')
                          : (importSuccessResult.isIdempotencyConflict ? 'Idempotency Conflict' : 'Failed')}
                      </span>
                    </div>

                    {importSuccessResult.success ? (
                      <div className="space-y-3">
                        <p className="font-medium text-emerald-900 dark:text-emerald-300">
                          {importSuccessResult.alreadyImported 
                            ? 'Already imported: This workout was previously successfully imported. Returning cached success ID safely (idempotent contract).'
                            : 'The workout template was written successfully and atomics resolved completely.'}
                        </p>
                        <div className="space-y-1 text-xs">
                          <div><span className="font-semibold text-zinc-500">Document ID:</span> <code className="font-mono text-xs font-bold bg-white/60 dark:bg-black/40 px-1.5 py-0.5 rounded border border-current/10">{importSuccessResult.workoutId}</code></div>
                          {importSuccessResult.isIdempotentShortCircuit && (
                            <div className="text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 p-2 rounded border border-amber-600/20 font-mono text-[10.5px] mt-2">
                              ⚠️ Short-circuit triggered: Existing request ID detected with matching hash! No database updates were written, returning cached success ID safely (idempotent contract).
                            </div>
                          )}
                        </div>
                        <div className="pt-2">
                          <p className="text-zinc-500 dark:text-zinc-400 text-[11px] mb-2">
                            To view your newly imported workout, return to the main Today view. It will be immediately selectable from the daily session switcher dropdown.
                          </p>
                          <button
                            onClick={() => window.location.href = "/"}
                            className="py-1.5 px-3 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-bold rounded-lg text-xs transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                          >
                            <span>Go to Today's Dashboard</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {importSuccessResult.isIdempotencyConflict ? (
                          <div className="space-y-1.5">
                            <p className="font-bold text-red-950 dark:text-red-200 text-[13px]">
                              Idempotency Conflict
                            </p>
                            <p className="text-red-700 dark:text-red-300 text-xs leading-relaxed font-medium">
                              This request ID has already been used with a different workout payload. No workout was created.
                            </p>
                          </div>
                        ) : (
                          <>
                            <p className="font-bold">Error executing atomic imports:</p>
                            <pre className="p-2 bg-white/40 dark:bg-black/40 rounded border border-current/10 font-mono text-[10px] overflow-x-auto max-h-40 text-red-700 dark:text-red-300 leading-normal">
                              {importSuccessResult.error || importSuccessResult.errorMessage}
                            </pre>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION 2: Exercise Library Importer (Legacy V7 Importer) */}
              <div className="space-y-4 pt-6">
                <div className="flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                    V7 Exercise Library Importer
                  </h4>
                </div>
                
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Controls the V7 Exercise Library and Alternatives idempotent import engine. All imports are batched and executed securely client-side.
                </p>

                <div className="space-y-3 p-3 bg-zinc-50 dark:bg-zinc-850/40 rounded-xl border border-zinc-200 dark:border-zinc-800/80">
                  <h5 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Test Execution Flags:</h5>
                  
                  <label className="flex items-center space-x-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeMockMalformed}
                      onChange={(e) => setIncludeMockMalformed(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-950 focus:ring-zinc-950 cursor-pointer"
                    />
                    <span>Include 1 Mock Malformed Record (Test D)</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={simulateUnauthorized}
                      onChange={(e) => setSimulateUnauthorized(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-950 focus:ring-zinc-950 cursor-pointer"
                    />
                    <span className="text-red-500 font-medium">Simulate Unauthorized Request (Test E)</span>
                  </label>

                  <label className="flex items-center space-x-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmImport}
                      onChange={(e) => setConfirmImport(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-950 focus:ring-zinc-950 cursor-pointer"
                    />
                    <span className="font-semibold text-amber-600 dark:text-amber-500">I confirm running this idempotent V7 seed import</span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleImport}
                    disabled={importing || !confirmImport}
                    className={`flex-1 py-2.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center space-x-2 transition-colors cursor-pointer ${
                      confirmImport && !importing
                        ? 'bg-zinc-950 text-white hover:bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed border border-zinc-200/55 dark:border-zinc-750/35'
                    }`}
                  >
                    {importing ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Importing Records...</span>
                      </>
                    ) : (
                      <span>Run Library Importer</span>
                    )}
                  </button>

                  <button
                    onClick={handleCorruptEX0001}
                    disabled={corrupting}
                    className="flex-1 py-2 px-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-805 dark:text-zinc-195 rounded-xl font-semibold text-xs flex items-center justify-center space-x-2 transition-colors border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  >
                    {corrupting ? 'Corrupting...' : 'Corrupt EX0001 for Test C'}
                  </button>
                </div>

                {corruptSuccess && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/20 text-blue-800 dark:text-blue-300 rounded-xl text-xs font-mono border border-blue-100 dark:border-blue-900/30">
                    {corruptSuccess}
                  </div>
                )}

                {/* Import Results Logs */}
                {importResult && (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      <span className="font-semibold text-sm">Library Importer Report:</span>
                      <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                        importResult.success
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                      }`}>
                        {importResult.success ? 'Success' : 'Failed'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-emerald-600 dark:text-emerald-400 font-extrabold text-base">{importResult.exercises.created}</div>
                        <div className="text-[10px] text-zinc-500">Created Ex</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-blue-600 dark:text-blue-400 font-extrabold text-base">{importResult.exercises.updated}</div>
                        <div className="text-[10px] text-zinc-500">Updated Ex</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-zinc-500 dark:text-zinc-400 font-extrabold text-base">{importResult.exercises.unchanged}</div>
                        <div className="text-[10px] text-zinc-500">Unchanged Ex</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-red-600 dark:text-red-400 font-extrabold text-base">{importResult.exercises.failed}</div>
                        <div className="text-[10px] text-zinc-500">Failed Ex</div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={handleTestWrite}
                    disabled={testingWrite}
                    className="flex-1 py-2 px-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-50 rounded-xl font-medium text-xs flex items-center justify-center space-x-2 transition-colors border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  >
                    {testingWrite ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Testing Write...</span>
                      </>
                    ) : (
                      <span>Test Single Write under user path</span>
                    )}
                  </button>

                  <button
                    onClick={handleTestRead}
                    disabled={testingRead}
                    className="flex-1 py-2 px-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-50 rounded-xl font-medium text-xs flex items-center justify-center space-x-2 transition-colors border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                  >
                    {testingRead ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Testing Read...</span>
                      </>
                    ) : (
                      <span>Test Exercise Collection Read</span>
                    )}
                  </button>
                </div>

                {/* Test Write Result Panel */}
                {testWriteResult && (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      <span className="font-semibold text-sm">Test Write Result:</span>
                      <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                        testWriteResult.success
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                      }`}>
                        {testWriteResult.success ? 'Success' : 'Failed'}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div><span className="text-zinc-500 font-medium">Attempted Path:</span> <code className="font-mono text-zinc-800 dark:text-zinc-200">{testWriteResult.path}</code></div>
                      {testWriteResult.code && (
                        <div><span className="text-red-500 font-medium">Firebase Code:</span> <code className="font-mono text-red-600 dark:text-red-400">{testWriteResult.code}</code></div>
                      )}
                      {testWriteResult.message && (
                        <div className="p-2 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 rounded font-mono text-[10px] border border-red-100 dark:border-red-900/20">
                          <span className="font-bold">Firebase Message:</span> {testWriteResult.message}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Test Read Result Panel */}
                {testReadResult && (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      <span className="font-semibold text-sm">Test Read Result:</span>
                      <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                        testReadResult.success
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                      }`}>
                        {testReadResult.success ? 'Success' : 'Failed'}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div><span className="text-zinc-500 font-medium">Attempted Path:</span> <code className="font-mono text-zinc-800 dark:text-zinc-200">{testReadResult.path}</code></div>
                      {testReadResult.success && (
                        <div><span className="text-emerald-600 dark:text-emerald-400 font-medium">Document Count:</span> <span className="font-bold text-sm">{testReadResult.count}</span></div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 3: Milestone 6 Seeder */}
              <div className="space-y-4 pt-6">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-zinc-500" />
                  <h4 className="text-sm font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                    Milestone 6: Workout Seeding Fixture
                  </h4>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Development fixture tool to seed one representative strength workout to 
                  <code className="font-mono text-[10.5px] bg-zinc-100 dark:bg-zinc-850 px-1 py-0.5 rounded text-zinc-800 dark:text-zinc-300 mx-1">/users/{"{uid}"}/workouts/{"{deterministic_workout_id}"}</code> 
                  along with exercise targets and empty logs. Operates idempotently to prevent duplicates.
                </p>

                <div className="p-3 bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-900/20 rounded-xl text-xs text-amber-800 dark:text-amber-400 leading-relaxed">
                  <span className="font-bold block mb-1">Development Note:</span>
                  Resetting/running the development seeder fixture tool only affects today's deterministic test workout (<code className="font-mono font-bold text-[10px]">seeded_workout_YYYY-MM-DD</code>). It does not overwrite, delete, or clean up dynamically generated <code className="font-mono font-bold text-[10px]">workoutImports</code> receipts, or other dynamic manual workouts.
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-xl space-y-3">
                  <label className="flex items-center space-x-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={simulateSeedFixtureChange}
                      onChange={(e) => setSimulateSeedFixtureChange(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-950 focus:ring-zinc-950 cursor-pointer"
                    />
                    <span>Simulate Fixture Modification (Item 10.C - modifies reps to 6 & workout name)</span>
                  </label>
                </div>

                {!confirmSeed ? (
                  <button
                    onClick={() => setConfirmSeed(true)}
                    disabled={seeding}
                    className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-zinc-50 dark:text-zinc-950 rounded-xl font-medium text-xs flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {seeding ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Writing Seed Fixtures...</span>
                      </>
                    ) : (
                      <span>Commence Idempotent Workout Seed</span>
                    )}
                  </button>
                ) : (
                  <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-xl space-y-3 text-xs">
                    <div className="flex items-start space-x-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold text-amber-900 dark:text-amber-300">Confirm Seeding Fixture Operation</p>
                        <p className="text-amber-800 dark:text-amber-400">
                          This will write or update today's representative workout record and its subcollections (exercises and set logs) in Cloud Firestore under your UID.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => setConfirmSeed(false)}
                        className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSeedWorkout}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm cursor-pointer"
                      >
                        Confirm & Seed Workout
                      </button>
                    </div>
                  </div>
                )}

                {/* Seeding Results Panel */}
                {seedResult && (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">Workout Seeder Execution Report:</span>
                      <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9px] ${
                        seedResult.failed === 0
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                      }`}>
                        {seedResult.failed === 0 ? 'Fully Successful' : 'Encountered Failures'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-emerald-600 dark:text-emerald-400 font-extrabold text-base">{seedResult.created}</div>
                        <div className="text-[10px] text-zinc-500">Created</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-blue-600 dark:text-blue-400 font-extrabold text-base">{seedResult.updated}</div>
                        <div className="text-[10px] text-zinc-500">Updated</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-zinc-500 dark:text-zinc-400 font-extrabold text-base">{seedResult.unchanged}</div>
                        <div className="text-[10px] text-zinc-500">Unchanged</div>
                      </div>
                      <div className="bg-white dark:bg-zinc-900 p-2.5 rounded-lg border border-zinc-150 dark:border-zinc-800 text-center">
                        <div className="text-red-600 dark:text-red-400 font-extrabold text-base">{seedResult.failed}</div>
                        <div className="text-[10px] text-zinc-500">Failed</div>
                      </div>
                    </div>

                    {seedResult.detailedErrors.length > 0 && (
                      <div className="p-3 bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-300 rounded-lg font-mono text-[10px] border border-red-100 dark:border-red-900/20 max-h-32 overflow-y-auto space-y-1">
                        <p className="font-sans font-bold text-red-900 dark:text-red-100 mb-1">Seeding Logs/Errors:</p>
                        {seedResult.detailedErrors.map((err, idx) => (
                          <div key={idx}>{err}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION 4: Delete Test Workout */}
              <div className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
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
