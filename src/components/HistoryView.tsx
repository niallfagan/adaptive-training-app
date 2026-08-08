/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useMemo, Fragment } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  collection, 
  getDoc,
  getDocs, 
  query, 
  orderBy, 
  doc, 
  where, 
  limit, 
  startAfter, 
  QueryDocumentSnapshot, 
  DocumentData,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { 
  WorkoutRecord, 
  WorkoutExercise, 
  SetLog, 
  WorkoutStatus, 
  WorkoutType, 
  BlockType, 
  CompletionStatus,
  StructuredProtocolBlock,
  StructuredProtocolExercise,
  StructuredProtocolSet
} from '../types';
import { formatLoad, formatRestAfterExercise, formatRestBetweenRounds, formatRestBetweenSets, formatRestDuration, formatTransitionBetweenExercises } from '../utils/formatters';
import { formatProtocolDuration, protocolPhaseLabel, protocolResultLabel, protocolSummaryLabel, protocolUnitLabel, protocolUnitStatusLabel, setProtocolResultLabel } from '../utils/structuredProtocolUi';
import { protocolUnitKind, type ProtocolActual, type ProtocolUnitKind } from '../../shared/protocols';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  Dumbbell, 
  Info, 
  CheckCircle2, 
  AlertTriangle, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw, 
  SlidersHorizontal, 
  Activity, 
  Sparkles,
  Award,
  ChevronRight,
  Bookmark
} from 'lucide-react';

const formatProtocolActualValues = (actual: ProtocolActual) => {
  const values = [
    actual.actualReps === null || actual.actualReps === undefined ? null : `${actual.actualReps} ${actual.actualReps === 1 ? 'rep' : 'reps'}`,
    actual.actualLoadValue === null || actual.actualLoadValue === undefined ? null : `${actual.actualLoadValue} ${actual.actualLoadUnit ?? ''}`.trim(),
    actual.actualDurationSec === null || actual.actualDurationSec === undefined ? null : `${actual.actualDurationSec}s`,
    actual.actualRPE === null || actual.actualRPE === undefined ? null : `RPE ${actual.actualRPE}`,
  ].filter(Boolean);
  return values.join(' · ');
};

const formatProtocolActual = (actual: ProtocolActual, exercises: StructuredProtocolExercise[]) => {
  const exerciseName = exercises.find(exercise => exercise.exerciseOrderInBlock === actual.exerciseOrderInBlock)?.exerciseNameSnapshot;
  return `${exerciseName ?? `Exercise ${actual.exerciseOrderInBlock}`}: ${formatProtocolActualValues(actual)}`;
};

const formatHistoryUnitLabel = (kind: ProtocolUnitKind, position: number, exercises: StructuredProtocolExercise[]) => {
  if (kind !== 'Item') return protocolUnitLabel(kind, position);
  return exercises.find(exercise => exercise.exerciseOrderInBlock === position)?.exerciseNameSnapshot ?? `Exercise ${position}`;
};

export default function HistoryView() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedWorkoutId = searchParams.get('workoutId');
  
  // Navigation & view states
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);
  
  // Data load states
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>([]);
  const [loadingWorkouts, setLoadingWorkouts] = useState(true);
  const [workoutsError, setWorkoutsError] = useState<string | null>(null);
  
  // Cursor pagination states
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  
  // Details cache & loading states
  const [detailsCache, setDetailsCache] = useState<Record<string, { exercises: WorkoutExercise[], setsMap: Record<string, SetLog[]>, protocolBlocks?: StructuredProtocolBlock[] }>>({});
  const [loadingOnDemand, setLoadingOnDemand] = useState(false);
  const [expandedCoaching, setExpandedCoaching] = useState<Record<string, boolean>>({});

  // Historical workout cancellation states
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancellationError, setCancellationError] = useState<string | null>(null);

  // Client-side & Server-side Filter States
  const [statusFilter, setStatusFilter] = useState<string>('Completed');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [dateRangeFilter, setDateRangeFilter] = useState<string>('All time');

  // 1. Fetch parent workouts (true cursor pagination)
  const fetchParentWorkouts = async (reset = false) => {
    if (!user) return;
    
    if (reset) {
      setLoadingWorkouts(true);
      setWorkoutsError(null);
      setLastVisible(null);
      setHasMore(true);
    } else {
      if (!hasMore || loadingMore) return;
      setLoadingMore(true);
    }

    try {
      const workoutsRef = collection(db, 'users', user.uid, 'workouts');
      const constraints: any[] = [];
      
      // Filter status server-side if not 'All'
      if (statusFilter !== 'All') {
        constraints.push(where('workoutStatus', '==', statusFilter));
      }
      
      // Order by workoutDate desc
      constraints.push(orderBy('workoutDate', 'desc'));
      
      // Cursor query
      if (!reset && lastVisible) {
        constraints.push(startAfter(lastVisible));
      }
      
      // Limit to 10 elements per page
      constraints.push(limit(10));
      
      const q = query(workoutsRef, ...constraints);
      const snap = await getDocs(q);
      
      const list: WorkoutRecord[] = [];
      snap.forEach((d) => {
        list.push(d.data() as WorkoutRecord);
      });
      
      const lastDoc = snap.docs[snap.docs.length - 1] || null;
      setLastVisible(lastDoc);
      
      if (snap.docs.length < 10) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }
      
      if (reset) {
        setWorkouts(list);
      } else {
        setWorkouts(prev => {
          const existingIds = new Set(prev.map(w => w.workoutId));
          const filteredNewList = list.filter(w => !existingIds.has(w.workoutId));
          return [...prev, ...filteredNewList];
        });
      }
    } catch (err: any) {
      console.error('Failed to load training history list:', err);
      let errMsg = err.message || String(err);
      if (errMsg.includes('permission-denied')) {
        errMsg = 'Permission Denied: Your security configuration blocks reads from your training history collection.';
      } else if (errMsg.includes('FAILED_PRECONDITION') || errMsg.includes('index')) {
        errMsg = `Composite Index Required: ${errMsg}`;
      }
      setWorkoutsError(errMsg);
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/workouts`);
      } catch (loggedErr) {
        // Logged successfully in background
      }
    } finally {
      if (reset) {
        setLoadingWorkouts(false);
      } else {
        setLoadingMore(false);
      }
    }
  };

  // Load first page on user change or statusFilter change
  useEffect(() => {
    if (!user) return;
    fetchParentWorkouts(true);
  }, [user, statusFilter]);

  // Extract all unique workout types present in retrieved data for dynamic filter list
  const uniqueWorkoutTypes = useMemo(() => {
    const typesSet = new Set<string>();
    workouts.forEach(w => {
      if (w.workoutType) {
        typesSet.add(w.workoutType);
      }
    });
    return ['All', ...Array.from(typesSet)];
  }, [workouts]);

  // 2. Filter & Sort Parent Workouts client-side (Type and Date range)
  const visibleWorkouts = useMemo(() => {
    let filtered = [...workouts];

    // Status filter is already applied server-side, but let's keep a client-side safeguard just in case
    if (statusFilter === 'Completed') {
      filtered = filtered.filter(w => w.workoutStatus === 'Completed');
    } else if (statusFilter === 'Cancelled') {
      filtered = filtered.filter(w => w.workoutStatus === 'Cancelled');
    } else if (statusFilter !== 'All') {
      filtered = filtered.filter(w => w.workoutStatus === statusFilter);
    }

    // Workout type filter
    if (typeFilter !== 'All') {
      filtered = filtered.filter(w => {
        const wtStr = w.workoutType as string;
        if (typeFilter === 'Ride') {
          return wtStr === 'Bike' || wtStr === 'Ride';
        }
        return wtStr === typeFilter;
      });
    }

    // Date range filter
    if (dateRangeFilter !== 'All time') {
      const now = new Date();
      // Set to local midnight
      now.setHours(0, 0, 0, 0);
      
      filtered = filtered.filter(w => {
        if (!w.workoutDate) return false;
        const [yr, mo, dy] = w.workoutDate.split('-').map(Number);
        const wDate = new Date(yr, mo - 1, dy);
        
        const diffMs = now.getTime() - wDate.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);

        if (dateRangeFilter === 'Last 7 days') return diffDays <= 7 && diffDays >= 0;
        if (dateRangeFilter === 'Last 30 days') return diffDays <= 30 && diffDays >= 0;
        if (dateRangeFilter === 'Last 90 days') return diffDays <= 90 && diffDays >= 0;
        return true;
      });
    }

    // Primary order: workoutDate descending.
    // Secondary order: completedAt descending when available.
    filtered.sort((a, b) => {
      if (a.workoutDate !== b.workoutDate) {
        return b.workoutDate.localeCompare(a.workoutDate);
      }
      const timeA = a.completedAt ? (a.completedAt.seconds || new Date(a.completedAt).getTime() / 1000) : 0;
      const timeB = b.completedAt ? (b.completedAt.seconds || new Date(b.completedAt).getTime() / 1000) : 0;
      return timeB - timeA;
    });

    return filtered;
  }, [workouts, statusFilter, typeFilter, dateRangeFilter]);

  // On-demand details fetcher (resilient fallback for detail view if background lazy-loader is pending)
  const fetchDetailOnDemand = async (workoutId: string, selectedWorkout?: WorkoutRecord) => {
    if (!user || detailsCache[workoutId]) return;
    setLoadingOnDemand(true);
    try {
      const selected = selectedWorkout ?? workouts.find(workout => workout.workoutId === workoutId);
      if (selected?.schemaVersion === '4.0') {
        const blocksSnap = await getDocs(query(collection(db, 'users', user.uid, 'workouts', workoutId, 'blocks'), orderBy('blockOrder', 'asc')));
        const protocolBlocks: StructuredProtocolBlock[] = [];
        for (const blockDoc of blocksSnap.docs) {
          const exercisesSnap = await getDocs(query(collection(blockDoc.ref, 'exercises'), orderBy('exerciseOrderInBlock', 'asc')));
          const protocolExercises: StructuredProtocolExercise[] = [];
          for (const exerciseDoc of exercisesSnap.docs) {
            const setsSnap = await getDocs(query(collection(exerciseDoc.ref, 'sets'), orderBy('setNumber', 'asc')));
            protocolExercises.push({ ...(exerciseDoc.data() as Omit<StructuredProtocolExercise, 'sets'>), sets: setsSnap.docs.map(setDoc => setDoc.data() as StructuredProtocolSet) });
          }
          protocolBlocks.push({ ...(blockDoc.data() as Omit<StructuredProtocolBlock, 'exercises' | 'attempt'>), exercises: protocolExercises, attempt: null });
        }
        setDetailsCache(previous => ({ ...previous, [workoutId]: { exercises: [], setsMap: {}, protocolBlocks } }));
        return;
      }
      const exercisesRef = collection(db, 'users', user.uid, 'workouts', workoutId, 'exercises');
      const exercisesSnap = await getDocs(query(exercisesRef, orderBy('exerciseOrder', 'asc')));
      
      const loadedExercises: WorkoutExercise[] = [];
      const loadedSetsMap: Record<string, SetLog[]> = {};

      for (const exDoc of exercisesSnap.docs) {
        const exRecord = exDoc.data() as WorkoutExercise;
        loadedExercises.push(exRecord);

        const setsRef = collection(db, 'users', user.uid, 'workouts', workoutId, 'exercises', exRecord.workoutExerciseId, 'sets');
        const setsSnap = await getDocs(query(setsRef, orderBy('setNumber', 'asc')));
        const setsList: SetLog[] = [];
        setsSnap.forEach((sDoc) => {
          setsList.push(sDoc.data() as SetLog);
        });
        loadedSetsMap[exRecord.workoutExerciseId] = setsList;
      }

      setDetailsCache(prev => ({
        ...prev,
        [workoutId]: {
          exercises: loadedExercises,
          setsMap: loadedSetsMap
        }
      }));
    } catch (err: any) {
      console.error(`Failed to fetch workout details on-demand:`, err);
      try {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/workouts/${workoutId}`);
      } catch (logErr) {
        // Error handled and logged
      }
    } finally {
      setLoadingOnDemand(false);
    }
  };

  useEffect(() => {
    if (!user || !requestedWorkoutId) return;
    let cancelled = false;
    const openRequestedWorkout = async () => {
      try {
        const workoutSnapshot = await getDoc(doc(db, 'users', user.uid, 'workouts', requestedWorkoutId));
        if (!workoutSnapshot.exists() || cancelled) {
          setWorkoutsError('The requested workout could not be found.');
          return;
        }
        const requestedWorkout = { ...(workoutSnapshot.data() as WorkoutRecord), workoutId: requestedWorkoutId };
        setWorkouts(current => [requestedWorkout, ...current.filter(item => item.workoutId !== requestedWorkoutId)]);
        setSelectedWorkoutId(requestedWorkoutId);
        setView('detail');
        await fetchDetailOnDemand(requestedWorkoutId, requestedWorkout);
      } catch (err: any) {
        if (!cancelled) setWorkoutsError(err instanceof Error ? err.message : String(err));
      }
    };
    void openRequestedWorkout();
    return () => { cancelled = true; };
    // The URL target is authoritative; cache and filter changes must not reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, requestedWorkoutId]);

  const showHistoryList = () => {
    setView('list');
    setSelectedWorkoutId(null);
    if (requestedWorkoutId) setSearchParams({}, { replace: true });
  };

  // Helper: Compute completed / skipped / total set counts from cached data
  const getCachedSetCounts = (workoutId: string) => {
    const detail = detailsCache[workoutId];
    if (!detail) return null;

    let completed = 0;
    let partial = 0;
    let skipped = 0;
    let pending = 0;
    let total = 0;

    if (detail.protocolBlocks) {
      const addResult = (category: string | undefined, lifecycleState: string | undefined) => {
        total++;
        if (category === 'AsPrescribed') completed++;
        else if (category === 'EarlyPartial' || category === 'Exception') partial++;
        else if (category === 'Skipped' || lifecycleState === 'Skipped') skipped++;
        else pending++;
      };
      for (const block of detail.protocolBlocks) {
        if (block.protocol) addResult(block.result?.category, block.lifecycleState);
        for (const exercise of block.exercises) for (const set of exercise.sets) {
          if (set.protocol) addResult(set.result?.category, set.lifecycleState);
        }
      }
      return { completed, partial, skipped, pending, total };
    }

    detail.exercises.forEach(ex => {
      const sets = detail.setsMap[ex.workoutExerciseId] || [];
      sets.forEach(s => {
        total++;
        if (s.completionStatus === CompletionStatus.Completed) completed++;
        else if (s.completionStatus === CompletionStatus.Skipped) skipped++;
        else if (s.completionStatus === CompletionStatus.Pending) pending++;
      });
    });

    return { completed, partial, skipped, pending, total };
  };

  const handleCancelHistoricalWorkout = async () => {
    if (!user || !selectedWorkoutId) return;

    const workout = workouts.find(w => w.workoutId === selectedWorkoutId);
    const detail = detailsCache[selectedWorkoutId];

    if (!workout) {
      setCancellationError('The selected workout could not be found.');
      return;
    }

    if (
      workout.workoutStatus !== WorkoutStatus.Planned &&
      workout.workoutStatus !== WorkoutStatus.InProgress
    ) {
      setCancellationError('Only Planned or In Progress workouts can be cancelled.');
      return;
    }

    if (!detail) {
      setCancellationError('Workout details are still loading. Please wait and try again.');
      return;
    }

    setIsCancelling(true);
    setCancellationError(null);

    try {
      const batch = writeBatch(db);
      const nowTimestamp = serverTimestamp();
      const workoutRef = doc(
        db,
        'users',
        user.uid,
        'workouts',
        selectedWorkoutId
      );

      batch.update(workoutRef, {
        workoutStatus: WorkoutStatus.Cancelled,
        completedAt: null,
        updatedAt: nowTimestamp,
      });

      for (const exercise of detail.exercises) {
        const sets = detail.setsMap[exercise.workoutExerciseId] || [];

        for (const set of sets) {
          if (set.completionStatus !== CompletionStatus.Pending) continue;

          const setRef = doc(
            db,
            'users',
            user.uid,
            'workouts',
            selectedWorkoutId,
            'exercises',
            exercise.workoutExerciseId,
            'sets',
            set.setId
          );

          batch.update(setRef, {
            completionStatus: CompletionStatus.Skipped,
            completedAt: null,
            updatedAt: nowTimestamp,
          });
        }
      }

      await batch.commit();

      setWorkouts(prev =>
        prev.map(item =>
          item.workoutId === selectedWorkoutId
            ? {
                ...item,
                workoutStatus: WorkoutStatus.Cancelled,
                completedAt: null,
              }
            : item
        )
      );

      setDetailsCache(prev => {
        const cachedDetail = prev[selectedWorkoutId];
        if (!cachedDetail) return prev;

        const updatedSetsMap: Record<string, SetLog[]> = {};

        for (const exercise of cachedDetail.exercises) {
          const sets = cachedDetail.setsMap[exercise.workoutExerciseId] || [];

          updatedSetsMap[exercise.workoutExerciseId] = sets.map(set =>
            set.completionStatus === CompletionStatus.Pending
              ? {
                  ...set,
                  completionStatus: CompletionStatus.Skipped,
                  completedAt: null,
                  updatedAt: new Date(),
                }
              : set
          );
        }

        return {
          ...prev,
          [selectedWorkoutId]: {
            ...cachedDetail,
            setsMap: updatedSetsMap,
          },
        };
      });

      setIsCancelModalOpen(false);
      showHistoryList();

      await fetchParentWorkouts(true);
    } catch (err: any) {
      console.error('Historical workout cancellation failed:', err);

      if (err.message && err.message.includes('permission-denied')) {
        setCancellationError(
          'Permission Denied: Your security configuration blocks this action.'
        );
      } else {
        setCancellationError(err.message || String(err));
      }
    } finally {
      setIsCancelling(false);
    }
  };

  // 4. Utility formatters
  const formatWorkoutDate = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString([], { 
      weekday: 'long', 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const formatTimestamp = (ts: any) => {
    if (!ts) return '';
    let d: Date;
    if (typeof ts.toDate === 'function') {
      d = ts.toDate();
    } else if (ts.seconds) {
      d = new Date(ts.seconds * 1000);
    } else {
      d = new Date(ts);
    }
    return d.toLocaleDateString([], { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    }) + ' at ' + d.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const parseUnambiguousReps = (reps: string | number | null | undefined): number | null => {
    if (reps === null || reps === undefined) return null;
    if (typeof reps === 'number') {
      return Number.isInteger(reps) ? reps : null;
    }
    const trimmed = reps.trim();
    if (/^\d+$/.test(trimmed)) {
      return parseInt(trimmed, 10);
    }
    return null;
  };

  const formatPrescription = (ex: WorkoutExercise, isSupersetCard?: boolean) => {
    const isDurationBased = ex.targetDurationSec !== null && ex.targetDurationSec > 0;
    
    const setsStr = `${ex.targetSets}s`;
    const repsStr = isDurationBased ? `${ex.targetDurationSec} sec` : `${ex.targetReps}r`;
    
    let loadStr = '';
    if (!isDurationBased) {
      if (ex.targetLoadValue > 0) {
        loadStr = formatLoad({ value: ex.targetLoadValue, unit: ex.targetLoadUnit, type: ex.targetLoadType });
      } else if (ex.targetLoadType && ex.targetLoadType.toLowerCase() !== 'time') {
        loadStr = ex.targetLoadType;
      }
    }
    
    const rpeStr = ex.targetRPE ? `RPE ${ex.targetRPE}` : '';
    
    const isInsideSuperset = isSupersetCard || ex.blockType === BlockType.Superset;
    
    let restStr = '';
    if (!isInsideSuperset && ex.recommendedRestSec !== null && ex.recommendedRestSec !== undefined) {
      restStr = formatRestBetweenSets(ex.recommendedRestSec);
    }
    
    const parts = [
      `${setsStr} × ${repsStr}`,
      loadStr,
      rpeStr,
      restStr
    ].filter(Boolean);
    
    return parts.join(' · ');
  };

  const formatSetPerformed = (set: SetLog, ex: WorkoutExercise) => {
    const isDurationBased = ex.targetDurationSec !== null && ex.targetDurationSec > 0;
    const parts: string[] = [];

    if (isDurationBased) {
      if (set.actualDurationSec !== null) {
        parts.push(`${set.actualDurationSec} sec`);
      } else if (ex.targetDurationSec !== null) {
        parts.push(`${ex.targetDurationSec} sec`);
      }
      if (set.actualRPE !== null) {
        parts.push(`RPE ${set.actualRPE}`);
      }
    } else {
      if (set.actualLoadValue !== null && set.actualLoadValue !== undefined) {
        parts.push(formatLoad({ value: set.actualLoadValue, unit: set.actualLoadUnit, type: set.actualLoadType }));
      }
      if (set.actualReps !== null && set.actualReps !== undefined) {
        parts.push(`${set.actualReps} r`);
      }
      if (set.actualRPE !== null && set.actualRPE !== undefined) {
        parts.push(`RPE ${set.actualRPE}`);
      }
    }

    return parts.join(' · ');
  };

  const formatSetTarget = (ex: WorkoutExercise) => {
    const isDurationBased = ex.targetDurationSec !== null && ex.targetDurationSec > 0;
    if (isDurationBased) {
      return `Target: ${ex.targetDurationSec} sec`;
    } else {
      const parts: string[] = [];
      
      if (ex.targetLoadValue > 0) {
        parts.push(formatLoad({ value: ex.targetLoadValue, unit: ex.targetLoadUnit, type: ex.targetLoadType }));
      } else if (ex.targetLoadType && ex.targetLoadType.toLowerCase() !== 'time') {
        parts.push(ex.targetLoadType);
      }
      
      if (ex.targetReps) {
        const parsed = parseUnambiguousReps(ex.targetReps);
        if (parsed !== null) {
          parts.push(`${parsed} r`);
        } else {
          parts.push(`${ex.targetReps}`);
        }
      }

      if (ex.targetRPE) {
        parts.push(`RPE ${ex.targetRPE}`);
      }

      return `Target: ${parts.join(' · ')}`;
    }
  };

  // Grouping logic (reused from TodayView)
  const groupExercises = (exercisesList: WorkoutExercise[]) => {
    const groups: Record<string, { label: string; type: BlockType; items: WorkoutExercise[] }> = {};
    
    for (const ex of exercisesList) {
      const key = `${ex.blockOrder}_${ex.blockLabel}`;
      if (!groups[key]) {
        groups[key] = {
          label: ex.blockLabel,
          type: ex.blockType,
          items: []
        };
      }
      groups[key].items.push(ex);
    }
    
    for (const key of Object.keys(groups)) {
      groups[key].items.sort((a, b) => a.exerciseOrderInBlock - b.exerciseOrderInBlock);
    }
    
    return Object.values(groups).sort((a, b) => {
      const idxA = exercisesList.findIndex(e => e.blockLabel === a.label);
      const idxB = exercisesList.findIndex(e => e.blockLabel === b.label);
      return idxA - idxB;
    });
  };

  const getWorkoutTypeIcon = (type: string) => {
    switch (type) {
      case WorkoutType.Strength:
        return <Dumbbell className="w-4 h-4 text-zinc-650 dark:text-zinc-400" />;
      case WorkoutType.Bike:
      case 'Ride':
        return <Activity className="w-4 h-4 text-zinc-650 dark:text-zinc-400" />;
      default:
        return <Award className="w-4 h-4 text-zinc-650 dark:text-zinc-400" />;
    }
  };

  const getAdjustmentBadge = (adj: string | null | undefined) => {
    if (!adj) return null;
    let colorClass = 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
    if (adj === 'Increase') {
      colorClass = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-250/20';
    } else if (adj === 'Decrease') {
      colorClass = 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-250/20';
    } else if (adj === 'Technique Focus') {
      colorClass = 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-250/20';
    } else if (adj === 'Pain / Caution') {
      colorClass = 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-250/20 font-bold';
    }
    return (
      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg ${colorClass}`}>
        Next Session: {adj}
      </span>
    );
  };

  // 5. Render Exercise Detail view (Card style)
  const renderExerciseCardReadOnly = (ex: WorkoutExercise, isSuperset: boolean, sets: SetLog[]) => {
    const hasCoachingContent = !!ex.sessionCoaching && 
      ex.sessionCoaching.trim() !== '' && 
      ex.sessionCoaching.trim() !== (ex.displayedTechniqueCue || '').trim();

    const isExpanded = expandedCoaching[ex.workoutExerciseId] !== undefined 
      ? expandedCoaching[ex.workoutExerciseId] 
      : hasCoachingContent;

    return (
      <div 
        key={ex.workoutExerciseId} 
        className={`bg-white dark:bg-zinc-900 rounded-2xl p-5 border ${
          isSuperset 
            ? 'border-zinc-150 dark:border-zinc-850/80 shadow-none' 
            : 'border-zinc-200 dark:border-zinc-800 shadow-sm'
        } space-y-4`}
      >
        {/* Header */}
        <div className="flex justify-between items-start gap-3">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {ex.exerciseNameSnapshot}
            </h3>
            {ex.substitutedFromExerciseId && (
              <span className="inline-block text-[10px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-250/20 px-2 py-0.5 rounded-md mt-1 font-semibold">
                Substituted from {ex.substitutedFromExerciseId} {ex.substitutionReason ? `(${ex.substitutionReason})` : ''}
              </span>
            )}
          </div>

          {hasCoachingContent && (
            <button
              onClick={() => setExpandedCoaching(prev => ({ ...prev, [ex.workoutExerciseId]: !isExpanded }))}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-150 flex items-center gap-1 transition-colors"
            >
              <span>Coaching</span>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Prescription Target */}
        <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          {formatPrescription(ex, isSuperset)}
        </p>

        {/* Technique Cue */}
        {ex.displayedTechniqueCue && (
          <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150/50 dark:border-zinc-850 rounded-xl flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <Info className="w-4 h-4 text-zinc-400 shrink-0" />
            <span><strong className="text-zinc-900 dark:text-zinc-100 font-bold">Cue:</strong> {ex.displayedTechniqueCue}</span>
          </div>
        )}

        {/* Session Coaching Guidance */}
        {isExpanded && hasCoachingContent && (
          <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-150/50 dark:border-zinc-850 rounded-xl space-y-1 text-xs leading-relaxed">
            <span className="font-extrabold uppercase text-[9px] tracking-widest text-zinc-400 dark:text-zinc-550 font-mono block">
              Coaching & Execution Guidance
            </span>
            <p className="text-zinc-700 dark:text-zinc-300">
              {ex.sessionCoaching}
            </p>
          </div>
        )}

        {/* Next Session Adjustments Badge */}
        {ex.nextSessionAdjustment && (
          <div className="pt-0.5">
            {getAdjustmentBadge(ex.nextSessionAdjustment)}
          </div>
        )}

        {/* Sets List (Read-only status representation) */}
        <div className="space-y-2 pt-1">
          {sets.map((set, sIdx) => {
            const isCompleted = set.completionStatus === CompletionStatus.Completed;
            const isSkipped = set.completionStatus === CompletionStatus.Skipped;
            const labelType = isSuperset ? 'Round' : 'Set';

            let rowBgClass = 'bg-white border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100';
            if (isCompleted) {
              rowBgClass = 'bg-zinc-50/50 border-zinc-200/50 dark:bg-zinc-950/20 dark:border-zinc-850 text-zinc-500';
            } else if (isSkipped) {
              rowBgClass = 'bg-zinc-100/30 border-dashed border-zinc-200 dark:bg-zinc-950/10 dark:border-zinc-850 text-zinc-400';
            }

            return (
              <div 
                key={set.setId || sIdx}
                className={`flex flex-col p-3 rounded-xl border ${rowBgClass}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : isSkipped ? (
                      <AlertTriangle className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-amber-500 shrink-0 flex items-center justify-center">
                        <span className="text-[9px] text-amber-500 font-black">!</span>
                      </div>
                    )}

                    <div className="flex flex-col">
                      <span className="text-xs font-extrabold tracking-tight">
                        {labelType} {set.setNumber}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-450 font-mono mt-0.5">
                        {isCompleted ? (
                          <span>Performed: {formatSetPerformed(set, ex)}</span>
                        ) : isSkipped ? (
                          <span className="italic font-medium">Skipped</span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">Data-Integrity Warning: Set left pending!</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-zinc-400">
                    {isCompleted ? 'Completed' : isSkipped ? 'Skipped' : 'Pending'}
                  </span>
                </div>

                {/* Sub-Notes & Set Logs notes */}
                {(set.notes || set.substitutionNotes || (!isCompleted && set.actualReps !== null)) && (
                  <div className="mt-2 pl-6 space-y-1 border-l border-zinc-200 dark:border-zinc-800">
                    {set.notes && (
                      <p className="text-[11px] text-zinc-650 dark:text-zinc-350 italic">
                        <span className="font-bold font-sans not-italic text-zinc-400">Notes:</span> {set.notes}
                      </p>
                    )}
                    {set.substitutionNotes && (
                      <p className="text-[11px] text-zinc-650 dark:text-zinc-350 italic">
                        <span className="font-bold font-sans not-italic text-zinc-400">Sub Notes:</span> {set.substitutionNotes}
                      </p>
                    )}
                    {/* Preserve and display any actual values that were saved before skipping */}
                    {isSkipped && (set.actualLoadValue !== null || set.actualReps !== null || set.actualDurationSec !== null) && (
                      <p className="text-[10px] text-zinc-400 font-mono italic">
                        Pre-skip entries: {formatSetPerformed(set, ex)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Main Return
  return (
    <div className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-2">
          {view === 'detail' && (
            <button
              onClick={showHistoryList}
              className="p-1 rounded-lg hover:bg-zinc-150 dark:hover:bg-zinc-850 text-zinc-600 dark:text-zinc-400 transition-colors mr-1 cursor-pointer"
              aria-label="Back to training history list"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-900 dark:text-zinc-50">
            {view === 'detail' ? 'Workout Performance Detail' : 'Training History'}
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 pl-0.5">
          {view === 'detail' 
            ? 'Fully read-only immutable record of completed exercises, coaching cues, and actual logged performance.'
            : 'Review previous sessions, filter historical logs, and track physical performance sets.'}
        </p>
      </div>

      {/* VIEW: WORKOUT DETAIL */}
      {view === 'detail' && selectedWorkoutId && (() => {
        const workout = workouts.find(w => w.workoutId === selectedWorkoutId);
        if (!workout) {
          return (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-2xl p-6 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
              <p className="text-sm font-bold text-red-800 dark:text-red-300">Specified workout record not found in session cache.</p>
              <button 
                onClick={showHistoryList}
                className="py-1.5 px-4 bg-zinc-900 text-white rounded-xl text-xs font-bold"
              >
                Return to History List
              </button>
            </div>
          );
        }

        const detail = detailsCache[selectedWorkoutId];
        const isDetailsLoading = loadingOnDemand;

        return (
          <div className="space-y-6 animate-fadeIn">
            {/* Workout Information Banner */}
            <div className="bg-zinc-50/50 dark:bg-zinc-950/10 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/50 dark:border-zinc-800/50 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-550 font-mono bg-zinc-150/60 dark:bg-zinc-850 px-2 py-0.5 rounded">
                      {workout.workoutType}
                    </span>
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${
                      workout.workoutStatus === 'Completed'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border-emerald-200/30'
                        : workout.workoutStatus === 'Cancelled'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 border-rose-200/30'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border-amber-200/30'
                    }`}>
                      {workout.workoutStatus}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight text-zinc-900 dark:text-zinc-50 mt-1.5">
                    {workout.workoutName}
                  </h2>
                </div>

                <div className="flex flex-col items-end text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-semibold flex items-center gap-1.5 font-sans">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatWorkoutDate(workout.workoutDate)}
                  </span>
                  {workout.completedAt && (
                    <span className="text-[10px] text-zinc-400 mt-1 block">
                      Closed {formatTimestamp(workout.completedAt)}
                    </span>
                  )}
                </div>
              </div>

              {/* Grid of Subjective Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-semibold">
                <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-550 font-mono">
                    Session RPE
                  </span>
                  <span className="text-base font-black text-zinc-800 dark:text-zinc-200 mt-2 block">
                    {workout.sessionRPE ? `${workout.sessionRPE} / 10` : 'Not logged'}
                  </span>
                </div>

                <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-550 font-mono">
                    Post-workout feeling
                  </span>
                  <span className="text-xs text-zinc-700 dark:text-zinc-300 mt-2 block leading-relaxed line-clamp-3">
                    {workout.howFeltPainIssues || <span className="italic text-zinc-400">No subjective feedback logged.</span>}
                  </span>
                </div>

                <div className="p-4 bg-white dark:bg-zinc-900 border border-zinc-150 dark:border-zinc-850 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-550 font-mono">
                    {workout.schemaVersion === '4.0' ? 'Workout Results' : 'Target Set Performance'}
                  </span>
                  <span className="text-xs font-mono text-zinc-650 dark:text-zinc-400 mt-2 block leading-relaxed">
                    {detail ? (() => {
                      const c = getCachedSetCounts(workout.workoutId);
                      if (!c) return 'Calculating...';
                      return (
                        <span className="space-y-0.5 block">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 block">{c.completed} Done</span>
                          {c.partial > 0 && <span className="font-bold text-amber-600 dark:text-amber-400 block">{c.partial} adjusted result{c.partial === 1 ? '' : 's'}</span>}
                          <span className="text-zinc-400 block">{c.skipped} Skipped</span>
                          {c.pending > 0 && <span className="text-amber-500 font-bold block">{c.pending} Pending</span>}
                          <span className="text-zinc-500 block">({c.total} {workout.schemaVersion === '4.0' ? 'Workout Sections' : 'Total Sets'})</span>
                        </span>
                      );
                    })() : 'Loading Counts...'}
                  </span>
                </div>
              </div>

              {/* Workout notes */}
              {workout.workoutNotes && (
                <div className="p-4 bg-zinc-550/5 dark:bg-zinc-950/40 border border-zinc-200/60 dark:border-zinc-850 rounded-2xl text-xs space-y-1">
                  <span className="font-extrabold uppercase text-[9px] tracking-widest text-zinc-400 dark:text-zinc-550 font-mono block">
                    Athlete / Session Notes
                  </span>
                  <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed italic">
                    "{workout.workoutNotes}"
                  </p>
                </div>
              )}

              {/* Coach Summary block */}
              {workout.coachSummary && (
                <div className="p-4 bg-zinc-100/50 dark:bg-zinc-900/35 border border-zinc-200/60 dark:border-zinc-800/80 rounded-2xl text-xs space-y-1.5">
                  <span className="font-extrabold uppercase text-[9px] tracking-widest text-zinc-400 dark:text-zinc-550 font-mono flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Coach Guidance Snapshot</span>
                  </span>
                  <p className="text-zinc-700 dark:text-zinc-350 leading-relaxed font-medium">
                    {workout.coachSummary}
                  </p>
                </div>
              )}
            </div>

            {/* BLOCK RENDERING */}
            <div>
              <h3 className="text-sm font-extrabold text-zinc-400 dark:text-zinc-550 uppercase tracking-wider font-mono mb-4 pl-1">
                Prescribed & Logged Exercises
              </h3>

              {isDetailsLoading && !detail ? (
                <div className="py-16 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-zinc-400 mx-auto" />
                  <p className="text-xs text-zinc-500 font-semibold font-mono">Retrieving exercise blueprints and set collections...</p>
                </div>
              ) : detail?.protocolBlocks?.length ? (
                <div className="space-y-5" data-testid="structured-history-results">
                  {workout.warmupPlan && <section id="history-section-warmup-plan" className="flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50"><Activity className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500 dark:text-zinc-400" /><div className="w-full space-y-1.5"><h2 className="font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Warm-Up</h2><p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">{workout.warmupPlan}</p></div></section>}
                  {detail.protocolBlocks.map(block => {
                    const result = block.result;
                    return <section key={block.blockId} className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800"><div><p className="font-mono text-[10px] font-black uppercase tracking-widest text-zinc-400">Block {block.blockLabel ?? block.blockOrder} · {block.blockType}</p><h4 className="mt-1 text-lg font-black">{block.blockTitle || block.exercises.map(exercise => exercise.exerciseNameSnapshot).join(' / ')}</h4></div><span className={`rounded-full px-3 py-1 text-xs font-black ${result?.category === 'AsPrescribed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : result?.category === 'Skipped' ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'}`}>{result ? protocolResultLabel(result.category) : block.lifecycleState === 'Resolved' ? 'Result saved' : block.lifecycleState === 'Skipped' ? 'Skipped' : 'Not recorded'}</span></div>
                      {block.protocol && <p className="mt-3 text-sm font-semibold">Prescription: {protocolSummaryLabel(block.protocol)}</p>}
                      {result?.boundary && block.protocol && (() => {
                        const unitKind = protocolUnitKind(block.protocol);
                        const currentUnit = result.boundary.position !== null ? formatHistoryUnitLabel(unitKind, result.boundary.position, block.exercises) : null;
                        const currentExercise = result.boundary.exerciseOrderInBlock !== null
                          ? block.exercises.find(exercise => exercise.exerciseOrderInBlock === result.boundary?.exerciseOrderInBlock)?.exerciseNameSnapshot ?? null
                          : null;
                        const recordedThrough = result.boundary.confirmedThroughPosition > 0
                          ? `Recorded through ${formatHistoryUnitLabel(unitKind, result.boundary.confirmedThroughPosition, block.exercises)}`
                          : null;
                        const phaseProgress = result.boundary.withinUnitPosition !== null && result.boundary.withinUnitPosition > 0
                          ? `${formatProtocolDuration(result.boundary.withinUnitPosition)} into this phase`
                          : null;
                        return <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-xs font-bold text-zinc-600 dark:bg-zinc-950/50"><p>{[`${formatProtocolDuration(result.boundary.elapsedSec)} elapsed`, protocolPhaseLabel(result.boundary.phase), currentUnit, unitKind === 'Item' ? null : currentExercise].filter(Boolean).join(' · ')}</p>{(recordedThrough || phaseProgress) && <p className="mt-1">{[recordedThrough, phaseProgress].filter(Boolean).join(' · ')}</p>}</div>;
                      })()}
                      {result?.aggregate?.completedRounds !== null && result?.aggregate?.completedRounds !== undefined && <p className="mt-3 text-sm font-black">Rounds recorded: {result.aggregate.completedRounds}{result.aggregate.partialRoundActuals.length ? ` · ${result.aggregate.partialRoundActuals.length} exercise result(s) in the next round` : ''}</p>}
                      {result?.aggregate?.finishTimeSec !== null && result?.aggregate?.finishTimeSec !== undefined && <p className="mt-3 text-sm font-black">Finish time: {formatProtocolDuration(result.aggregate.finishTimeSec)}</p>}
                      {result?.note && <p className="mt-3 text-sm italic text-zinc-600 dark:text-zinc-300">Block note: {result.note}</p>}
                      {!!result?.unitResults.length && <div className="mt-3 grid gap-2 sm:grid-cols-2">{result.unitResults.map(unit => <div key={`${unit.kind}-${unit.position}`} className="rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700"><strong>{formatHistoryUnitLabel(unit.kind, unit.position, block.exercises)}: {protocolUnitStatusLabel(unit.status)}</strong>{unit.actuals.length > 0 && <p className="mt-1 text-zinc-500">{unit.actuals.map(actual => formatProtocolActual(actual, block.exercises)).join(' · ')}</p>}</div>)}</div>}
                      <div className="mt-4 space-y-3">{block.exercises.map(exercise => {
                        const actual = result?.actuals.find(item => item.exerciseOrderInBlock === exercise.exerciseOrderInBlock) ?? result?.aggregate?.partialRoundActuals.find(item => item.exerciseOrderInBlock === exercise.exerciseOrderInBlock);
                        return <div key={exercise.workoutExerciseId} className="rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-950/50"><h5 className="font-black">{exercise.exerciseNameSnapshot}</h5><p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">Prescription: {exercise.targetSets} × {exercise.targetReps}{exercise.targetLoadValue !== null ? ` · ${exercise.targetLoadValue} ${exercise.targetLoadUnit ?? ''}` : ''}</p><p className="mt-2 text-sm text-zinc-500">{exercise.coachingCues}</p>{actual && <p className="mt-3 text-sm font-semibold">Actual: {formatProtocolActualValues(actual)}</p>}{exercise.exerciseNotes && <p className="mt-2 text-sm italic text-zinc-500">Athlete note: {exercise.exerciseNotes}</p>}{exercise.sets.filter(set => set.protocol).map(set => <div key={set.setId} className="mt-3 rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700"><p className="font-black">Set {set.setNumber} · {set.result ? setProtocolResultLabel(set.result.category) : set.lifecycleState === 'Skipped' ? 'Skipped' : 'Not recorded'}</p>{set.result?.note && <p className="mt-1 italic">Saved set note: {set.result.note}</p>}{set.result?.unitResults.map(unit => <div key={unit.position} className="mt-1"><p>{protocolUnitLabel(unit.kind, unit.position)}: {protocolUnitStatusLabel(unit.status)}</p>{unit.actuals.length > 0 && <p className="text-zinc-500">{unit.actuals.map(actual => formatProtocolActual(actual, block.exercises)).join(' · ')}</p>}</div>)}</div>)}</div>;
                      })}</div>
                    </section>;
                  })}
                  {workout.cooldownPlan && <section id="history-section-cooldown-plan" className="flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50"><Activity className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500 dark:text-zinc-400" /><div className="w-full space-y-1.5"><h2 className="font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Cooldown</h2><p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">{workout.cooldownPlan}</p></div></section>}
                </div>
              ) : !detail || detail.exercises.length === 0 ? (
                <div className="py-12 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-center text-xs text-zinc-500">
                  No exercise subcollection documents are present for this workout.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Warm-Up Section */}
                  {workout.warmupPlan && (
                    <div id="history-section-warmup-plan" className="p-5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex items-start gap-3.5 shadow-sm">
                      <Activity className="w-5 h-5 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5" />
                      <div className="space-y-1.5 w-full">
                        <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-mono">
                          Warm-Up
                        </h2>
                        <p className="text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                          {workout.warmupPlan}
                        </p>
                      </div>
                    </div>
                  )}

                  {groupExercises(detail.exercises).map((group, gIdx) => {
                    const isSuperset = group.type === BlockType.Superset || group.type === BlockType.Circuit;
                    const headerLabel = group.type === BlockType.Superset ? 'Superset' : group.type === BlockType.Circuit ? 'Circuit' : '';
                    
                    if (isSuperset) {
                      const rounds = group.items[0]?.targetSets;
                      const headerText = rounds ? `${headerLabel} — ${rounds} rounds` : headerLabel;
                      const includedNames = group.items.map(e => e.exerciseNameSnapshot).join(' + ');

                      // Gather block rest fields
                      let restBetweenExercisesSec: number | null | undefined = undefined;
                      let restBetweenRoundsSec: number | null | undefined = undefined;

                      for (const item of group.items) {
                        if (item.restBetweenExercisesSec !== undefined && item.restBetweenExercisesSec !== null) {
                          restBetweenExercisesSec = item.restBetweenExercisesSec;
                        }
                        if (item.restBetweenRoundsSec !== undefined && item.restBetweenRoundsSec !== null) {
                          restBetweenRoundsSec = item.restBetweenRoundsSec;
                        }
                      }

                      return (
                        <Fragment key={gIdx}>
                          <div className="bg-zinc-50/50 dark:bg-zinc-950/10 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-4 sm:p-5 md:p-6 space-y-4">
                            <div className="border-b border-zinc-200/60 dark:border-zinc-800/60 pb-3 mb-1">
                              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400 dark:text-zinc-550 font-mono bg-zinc-150/60 dark:bg-zinc-850 px-2 py-0.5 rounded">
                                {headerLabel} Block
                              </span>
                              <h4 className="text-base font-black text-zinc-900 dark:text-zinc-100 mt-1.5">
                                {headerText}
                              </h4>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-semibold">
                                {includedNames}
                              </p>

                              {/* Rest instructions at group level */}
                              {((restBetweenExercisesSec !== undefined && restBetweenExercisesSec !== null) || 
                                (restBetweenRoundsSec !== undefined && restBetweenRoundsSec !== null)) && (
                                <div className="mt-3 pt-2.5 border-t border-zinc-200/50 dark:border-zinc-850 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                                  {restBetweenExercisesSec !== undefined && restBetweenExercisesSec !== null && (
                                    <div className="flex items-center gap-1.5">
                                      <span>⚡</span>
                                      <span>
                                        {restBetweenExercisesSec === 0 
                                          ? 'Move directly between exercises' 
                                          : formatTransitionBetweenExercises(restBetweenExercisesSec)}
                                      </span>
                                    </div>
                                  )}

                                  {restBetweenRoundsSec !== undefined && restBetweenRoundsSec !== null && (
                                    <div className="flex items-center gap-1.5">
                                      <span>🔁</span>
                                      <span>{formatRestBetweenRounds(restBetweenRoundsSec)}</span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="space-y-4">
                              {group.items.map((ex, idx) => {
                                const isLast = idx === group.items.length - 1;
                                const sets = detail.setsMap[ex.workoutExerciseId] || [];
                                return (
                                  <div key={ex.workoutExerciseId} className="space-y-4">
                                    {renderExerciseCardReadOnly(ex, true, sets)}
                                    
                                    {isLast && (
                                      <div className="flex flex-col items-center justify-center mt-4 relative">
                                        <div className="relative z-10 bg-zinc-100/50 dark:bg-zinc-900/30 px-4 py-2 rounded-2xl border border-zinc-200/50 dark:border-zinc-850 text-center max-w-sm w-full">
                                          <p className="text-xs font-bold text-zinc-600 dark:text-zinc-400 flex items-center justify-center gap-1.5">
                                            <span>🔁</span>
                                            <span>
                                              {restBetweenRoundsSec !== undefined && restBetweenRoundsSec !== null
                                                ? `Rest ${formatRestDuration(restBetweenRoundsSec)}, then begin the next round`
                                                : 'Begin the next round'}
                                            </span>
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Post-block restAfterExercise at superset boundary */}
                          {group.items[group.items.length - 1]?.restAfterExerciseSec !== undefined &&
                           group.items[group.items.length - 1]?.restAfterExerciseSec !== null &&
                           group.items[group.items.length - 1]?.restAfterExerciseSec > 0 && (
                            <div className="flex flex-col items-center justify-center my-4">
                              <div className="bg-zinc-100/80 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 px-5 py-2.5 rounded-2xl text-center max-w-md shadow-sm">
                                <p className="text-xs font-extrabold text-zinc-650 dark:text-zinc-350 flex items-center justify-center gap-2">
                                  <span>⏳</span>
                                  <span>
                                    {formatRestAfterExercise(group.items[group.items.length - 1].restAfterExerciseSec!, 'block')}
                                  </span>
                                </p>
                              </div>
                            </div>
                          )}
                        </Fragment>
                      );
                    } else {
                      // Straight block or standalone
                      return (
                        <Fragment key={gIdx}>
                          <div className="space-y-4">
                            {group.items.map((ex) => {
                              const sets = detail.setsMap[ex.workoutExerciseId] || [];
                              return renderExerciseCardReadOnly(ex, false, sets);
                            })}
                          </div>

                          {/* Post-exercise transition for standalone */}
                          {group.items[group.items.length - 1]?.restAfterExerciseSec !== undefined &&
                           group.items[group.items.length - 1]?.restAfterExerciseSec !== null &&
                           group.items[group.items.length - 1]?.restAfterExerciseSec > 0 && (
                            <div className="flex flex-col items-center justify-center my-4">
                              <div className="bg-zinc-100/80 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 px-5 py-2.5 rounded-2xl text-center max-w-md shadow-sm">
                                <p className="text-xs font-extrabold text-zinc-650 dark:text-zinc-350 flex items-center justify-center gap-2">
                                  <span>⏳</span>
                                  <span>
                                    {formatRestAfterExercise(group.items[group.items.length - 1].restAfterExerciseSec!, 'straight')}
                                  </span>
                                </p>
                              </div>
                            </div>
                          )}
                        </Fragment>
                      );
                    }
                  })}

                  {/* Cooldown Section */}
                  {workout.cooldownPlan && (
                    <div id="history-section-cooldown-plan" className="p-5 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex items-start gap-3.5 shadow-sm mt-6">
                      <Activity className="w-5 h-5 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5" />
                      <div className="space-y-1.5 w-full">
                        <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-mono">
                          Cooldown
                        </h2>
                        <p className="text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                          {workout.cooldownPlan}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Historical workout actions */}
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
              <button
                onClick={showHistoryList}
                className="w-full sm:w-auto px-6 py-3 bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950 hover:bg-zinc-900 dark:hover:bg-zinc-150 rounded-xl text-xs font-bold transition-all transform active:scale-95 cursor-pointer"
              >
                Back to History List
              </button>

              {(workout.workoutStatus === WorkoutStatus.Planned ||
                workout.workoutStatus === WorkoutStatus.InProgress) && (
                <button
                  onClick={() => {
                    setCancellationError(null);
                    setIsCancelModalOpen(true);
                  }}
                  className="w-full sm:w-auto px-6 py-3 bg-white dark:bg-zinc-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl text-xs font-bold transition-all transform active:scale-95 cursor-pointer"
                >
                  Cancel Workout
                </button>
              )}
            </div>

            {isCancelModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-850 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden">
                  <div className="p-6 border-b border-zinc-150 dark:border-zinc-800 flex justify-between items-center bg-zinc-50/50 dark:bg-zinc-950/20">
                    <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-50">
                      Cancel This Workout?
                    </h3>

                    <button
                      disabled={isCancelling}
                      onClick={() => setIsCancelModalOpen(false)}
                      className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <span className="text-xl font-bold font-sans">&times;</span>
                    </button>
                  </div>

                  <div className="p-6 space-y-5">
                    {cancellationError && (
                      <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-2xl flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-red-800 dark:text-red-400 uppercase tracking-wide">
                            Error Cancelling Workout
                          </span>
                          <p className="text-xs text-red-700 dark:text-red-300">
                            {cancellationError}
                          </p>
                        </div>
                      </div>
                    )}

                    <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <strong>{workout.workoutName}</strong> will be marked{' '}
                      <strong>Cancelled</strong> and will not be counted as a
                      completed workout.
                    </p>

                    <ul className="text-sm text-zinc-600 dark:text-zinc-400 space-y-2 list-disc pl-5">
                      <li>Recorded sets will be preserved.</li>
                      <li>Already skipped sets will be preserved.</li>
                      <li>Remaining pending sets will be marked skipped.</li>
                      <li>No workout, exercise, or set records will be deleted.</li>
                    </ul>
                  </div>

                  <div className="p-6 border-t border-zinc-150 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/20 flex flex-col sm:flex-row sm:justify-end gap-3">
                    <button
                      disabled={isCancelling}
                      onClick={() => setIsCancelModalOpen(false)}
                      className="py-3 px-5 border border-zinc-200 dark:border-zinc-750 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-850 rounded-xl font-bold text-xs cursor-pointer transition-all disabled:opacity-50"
                    >
                      Keep Workout
                    </button>

                    <button
                      disabled={isCancelling}
                      onClick={handleCancelHistoricalWorkout}
                      className="py-3 px-6 bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 rounded-xl font-black text-xs cursor-pointer transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isCancelling ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Cancelling...</span>
                        </>
                      ) : (
                        <span>Confirm Cancel Workout</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* VIEW: WORKOUTS LIST */}
      {view === 'list' && (
        <div className="space-y-5 animate-fadeIn">
          
          {/* CLIENT-SIDE FILTERS PANEL */}
          <div className="bg-zinc-50/50 dark:bg-zinc-950/10 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200 border-b border-zinc-200/50 dark:border-zinc-800 pb-2.5">
              <SlidersHorizontal className="w-4 h-4 text-zinc-500" />
              <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider font-mono">
                Historical Filter Dashboard
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Type Filter */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-mono block">
                  Workout Type
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                  }}
                  className="w-full text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                >
                  <option value="All">All Types</option>
                  <option value="Strength">Strength</option>
                  <option value="Ride">Ride / Bike</option>
                  <option value="Recovery">Recovery</option>
                  {uniqueWorkoutTypes.filter(t => !['All', 'Strength', 'Bike', 'Ride', 'Recovery'].includes(t)).map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-mono block">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                  }}
                  className="w-full text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                >
                  <option value="Completed">Completed (Default)</option>
                  <option value="All">All Statuses</option>
                  <option value="Planned">Planned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              {/* Date Range Filter */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-mono block">
                  Date Range
                </label>
                <select
                  value={dateRangeFilter}
                  onChange={(e) => {
                    setDateRangeFilter(e.target.value);
                  }}
                  className="w-full text-xs font-semibold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                >
                  <option value="All time">All time</option>
                  <option value="Last 7 days">Last 7 days</option>
                  <option value="Last 30 days">Last 30 days</option>
                  <option value="Last 90 days">Last 90 days</option>
                </select>
              </div>
            </div>

            {/* Filter status summary line */}
            <div className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span>
                Matching loaded logs: <strong className="text-zinc-750 dark:text-zinc-350">{visibleWorkouts.length}</strong> {visibleWorkouts.length === 1 ? 'session' : 'sessions'}
              </span>
              <span className="italic text-[9px] text-zinc-400">
                Type and Date filters are applied client-side to loaded completed pages. Click "Load More" to fetch older history.
              </span>
            </div>
          </div>

          {/* MAIN LIST CARD CONTAINER */}
          {loadingWorkouts ? (
            <div className="py-24 flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <div className="w-12 h-12 rounded-full border-4 border-zinc-200 dark:border-zinc-800 animate-pulse"></div>
                <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-t-4 border-zinc-950 dark:border-zinc-50 animate-spin"></div>
              </div>
              <span className="text-xs font-semibold text-zinc-500 font-mono">Querying historical metadata collections...</span>
            </div>
          ) : workoutsError ? (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-250/20 rounded-2xl p-6 text-center space-y-4">
              <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-black text-rose-900 dark:text-rose-300">Firestore Query Error</h3>
                <p className="text-xs font-mono text-rose-800 dark:text-rose-400 bg-rose-100/30 p-3 rounded-xl break-words">{workoutsError}</p>
              </div>
              <button
                onClick={() => fetchParentWorkouts(true)}
                className="py-2 px-4 bg-zinc-950 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 mx-auto hover:bg-zinc-900 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Query</span>
              </button>
            </div>
          ) : visibleWorkouts.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-12 text-center space-y-3">
              <Bookmark className="w-10 h-10 text-zinc-300 dark:text-zinc-700 mx-auto" />
              <h3 className="text-sm font-black text-zinc-800 dark:text-zinc-200">No training sessions found</h3>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 max-w-sm mx-auto leading-relaxed">
                There are no logged sessions that match your filter parameters. Modify your workout status, type, or date range inputs.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleWorkouts.map((w) => {
                const counts = getCachedSetCounts(w.workoutId);

                return (
                  <div
                    key={w.workoutId}
                    id={`workout-history-card-${w.workoutId}`}
                    onClick={() => {
                      setSelectedWorkoutId(w.workoutId);
                      setView('detail');
                      // Load details immediately on-demand in case background load was not finished yet
                      fetchDetailOnDemand(w.workoutId);
                    }}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-350 dark:hover:border-zinc-700 rounded-2xl p-4 sm:p-5 transition-all shadow-sm hover:shadow cursor-pointer flex justify-between items-center gap-4 group"
                  >
                    <div className="space-y-2.5 min-w-0 flex-1">
                      {/* Badge / Metadata Line */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider bg-zinc-100 dark:bg-zinc-850 px-2 py-0.5 rounded text-zinc-650 dark:text-zinc-400 font-mono">
                          {getWorkoutTypeIcon(w.workoutType)}
                          <span>{w.workoutType}</span>
                        </span>

                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded font-mono ${
                          w.workoutStatus === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400'
                            : w.workoutStatus === 'Cancelled'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400'
                        }`}>
                          {w.workoutStatus}
                        </span>

                        {w.sessionRPE && (
                          <span className="text-[9px] font-black uppercase tracking-wider bg-zinc-50 dark:bg-zinc-950 border border-zinc-150/40 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded font-mono">
                            RPE: {w.sessionRPE}/10
                          </span>
                        )}
                      </div>

                      {/* Workout Name */}
                      <h3 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-50 group-hover:text-zinc-950 dark:group-hover:text-zinc-100 transition-colors truncate">
                        {w.workoutName}
                      </h3>

                      {/* Workout Date & Subtitles */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-zinc-400" />
                          {w.workoutDate}
                        </span>
                        {w.completedAt && (
                          <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-400">
                            <Clock className="w-3 h-3" />
                            {formatTimestamp(w.completedAt)}
                          </span>
                        )}
                      </div>

                      {/* How Felt Preview */}
                      {w.howFeltPainIssues && (
                        <p className="text-[11px] text-zinc-450 dark:text-zinc-450 italic line-clamp-1 border-l border-zinc-200 dark:border-zinc-850 pl-2 mt-1">
                          "{w.howFeltPainIssues}"
                        </p>
                      )}

                      {/* Set Counts (only shown if cached in detailsCache) */}
                      <div className="pt-1.5 text-[10px] font-mono text-zinc-400 dark:text-zinc-500 flex items-center gap-2">
                        {counts ? (
                          <span className="flex items-center gap-2">
                            <span className="text-emerald-600 dark:text-emerald-450 font-bold">{counts.completed} Done</span>
                            {counts.partial > 0 && <><span>·</span><span className="text-amber-600 dark:text-amber-400 font-bold">{counts.partial} adjusted result{counts.partial === 1 ? '' : 's'}</span></>}
                            <span>·</span>
                            <span className="text-zinc-450">{counts.skipped} Skipped</span>
                            {counts.pending > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-amber-500 font-bold">{counts.pending} Pending</span>
                              </>
                            )}
                            <span>·</span>
                            <span>{counts.total} {w.schemaVersion === '4.0' ? 'Workout Sections' : 'Total Sets'}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 italic font-sans flex items-center gap-1">
                            <span>ℹ️</span>
                            <span>Open for full performance details</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right caret arrow */}
                    <ChevronRight className="w-5 h-5 text-zinc-300 group-hover:text-zinc-500 dark:text-zinc-700 dark:group-hover:text-zinc-500 shrink-0 transform group-hover:translate-x-0.5 transition-all" />
                  </div>
                );
              })}

              {/* PAGINATION: LOAD MORE BUTTON */}
              {hasMore && (
                <div className="pt-4 flex justify-center">
                  <button
                    onClick={() => fetchParentWorkouts(false)}
                    disabled={loadingMore}
                    className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-850 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-250 font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loadingMore ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Querying next page...</span>
                      </>
                    ) : (
                      <>
                        <span>Load More Sessions</span>
                        <span className="text-[10px] px-1.5 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-md font-mono font-normal">
                          Next Page
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
