/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { collection, query, orderBy, limit, onSnapshot, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import {
  ReadinessRecord,
  StressLevel,
  EnergyLevel,
  LegFreshness,
  SorenessLevel,
  RideLoad,
  TrainingLocation
} from '../types';
import {
  Calendar,
  Moon,
  Zap,
  Flame,
  Activity,
  Bike,
  Clock,
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CloudOff,
  CloudLightning,
  AlertTriangle,
  History,
  MapPin
} from 'lucide-react';
import { getTrainingLocationsSnapshot } from '../services/trainingLocations';

const DEFAULT_FORM_VALUES = {
  sleepHours: 6.5,
  stress: StressLevel.Low,
  energy: EnergyLevel.Medium,
  legFreshness: LegFreshness.Neutral,
  otherSoreness: SorenessLevel.None,
  rideLoadYesterday: RideLoad.None,
  timeAvailableMin: 55,
  notes: '',
};

export default function ReadinessView() {
  const [userId, setUserId] = useState<string | null>(null);

  // Form Fields
  const [date, setDate] = useState<string>('');
  const [sleepHours, setSleepHours] = useState<number>(DEFAULT_FORM_VALUES.sleepHours);
  const [stress, setStress] = useState<StressLevel>(DEFAULT_FORM_VALUES.stress);
  const [energy, setEnergy] = useState<EnergyLevel>(DEFAULT_FORM_VALUES.energy);
  const [legFreshness, setLegFreshness] = useState<LegFreshness>(DEFAULT_FORM_VALUES.legFreshness);
  const [otherSoreness, setOtherSoreness] = useState<SorenessLevel>(DEFAULT_FORM_VALUES.otherSoreness);
  const [rideLoadYesterday, setRideLoadYesterday] = useState<RideLoad>(DEFAULT_FORM_VALUES.rideLoadYesterday);
  const [timeAvailableMin, setTimeAvailableMin] = useState<number>(DEFAULT_FORM_VALUES.timeAvailableMin);
  const [notes, setNotes] = useState<string>(DEFAULT_FORM_VALUES.notes);
  const [trainingLocations, setTrainingLocations] = useState<TrainingLocation[]>([]);
  const [defaultTrainingLocationId, setDefaultTrainingLocationId] = useState<string | null>(null);
  const [selectedTrainingLocationId, setSelectedTrainingLocationId] = useState<string>('');
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  // UI / UX States
  const [loadingToday, setLoadingToday] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'offline_pending' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  
  // Real-time synchronization states
  const [historyList, setHistoryList] = useState<ReadinessRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [isOfflinePending, setIsOfflinePending] = useState(false);
  const [originalCreatedAt, setOriginalCreatedAt] = useState<any>(null);

  // Original loaded state to compare dirty changes for localStorage
  const [loadedValues, setLoadedValues] = useState<any>(null);

  // Collapsible diagnostics panel state
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticLogs, setDiagnosticLogs] = useState<string[]>([]);

  // Initialize Auth state
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        setUserId(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Load training locations and the user's default location.
  useEffect(() => {
    if (!userId) {
      setTrainingLocations([]);
      setDefaultTrainingLocationId(null);
      setSelectedTrainingLocationId('');
      setLoadingLocations(false);
      return;
    }

    let cancelled = false;
    setLoadingLocations(true);
    setLocationsError(null);

    getTrainingLocationsSnapshot(userId)
      .then(({ locations, settings }) => {
        if (cancelled) return;
        setTrainingLocations(locations);
        setDefaultTrainingLocationId(settings?.defaultTrainingLocationId ?? null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        console.error('Error loading training locations:', err);
        setLocationsError(err.message || String(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingLocations(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Default date to user's local timezone YYYY-MM-DD on load
  useEffect(() => {
    if (!date) {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      setDate(`${year}-${month}-${day}`);
    }
  }, [date]);

  // Real-time listener on readiness collection
  useEffect(() => {
    if (!userId) return;

    setLoadingHistory(true);
    const colRef = collection(db, 'users', userId, 'readiness');
    const q = query(colRef, orderBy('date', 'desc'), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ReadinessRecord[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            readinessId: docSnap.id,
            ...data,
          } as ReadinessRecord);
        });
        setHistoryList(list);
        setLoadingHistory(false);
        setIsOfflinePending(snapshot.metadata.hasPendingWrites);
      },
      (err: any) => {
        console.error('Error listening to readiness collection:', err);
        setHistoryError(err.message || String(err));
        setLoadingHistory(false);
      }
    );

    return () => unsubscribe();
  }, [userId]);

  // Fetch or load record for the selected Date
  useEffect(() => {
    if (!userId || !date || loadingLocations) return;

    const loadDateRecord = async () => {
      setLoadingToday(true);
      setSaveStatus('idle');
      setSaveError(null);
      setValidationErrors([]);

      // 1. Check if the record is already in our real-time history cache list
      const cachedRecord = historyList.find((r) => r.date === date);

      if (cachedRecord) {
        applyRecordToForm(cachedRecord);
        setLoadingToday(false);
        return;
      }

      // 2. Fallback to direct Firestore get (for older records not in the last 30 entries)
      try {
        const docRef = doc(db, 'users', userId, 'readiness', date);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const serverData = docSnap.data() as ReadinessRecord;
          applyRecordToForm(serverData);
        } else {
          // No record exists in Firestore. Check for local unsaved changes for this specific date
          const localKey = `readiness_unsaved_${userId}_${date}`;
          const localUnsaved = localStorage.getItem(localKey);

          if (localUnsaved) {
            try {
              const parsed = JSON.parse(localUnsaved);
              applyFormValues(parsed, null);
              logDiagnostic(`Loaded unsaved local state for ${date} from device cache.`);
            } catch (e) {
              resetToDefaults();
            }
          } else {
            resetToDefaults();
          }
        }
      } catch (err: any) {
        console.error('Error fetching document for selected date:', err);
        logDiagnostic(`Error reading Firestore path users/${userId}/readiness/${date}: ${err.message}`);
        resetToDefaults();
      } finally {
        setLoadingToday(false);
      }
    };

    loadDateRecord();
  }, [date, userId, historyList.length, loadingLocations, defaultTrainingLocationId]);

  // Persist Unsaved State locally to device during temporary navigation
  useEffect(() => {
    if (!userId || !date || loadingToday) return;

    const localKey = `readiness_unsaved_${userId}_${date}`;
    const currentValues = {
      sleepHours,
      stress,
      energy,
      legFreshness,
      otherSoreness,
      rideLoadYesterday,
      timeAvailableMin,
      trainingLocationId: selectedTrainingLocationId || null,
      notes,
    };

    const isDifferent = (a: any, b: any) => {
      if (!a || !b) return true;
      return (
        a.sleepHours !== b.sleepHours ||
        a.stress !== b.stress ||
        a.energy !== b.energy ||
        a.legFreshness !== b.legFreshness ||
        a.otherSoreness !== b.otherSoreness ||
        a.rideLoadYesterday !== b.rideLoadYesterday ||
        a.timeAvailableMin !== b.timeAvailableMin ||
        a.trainingLocationId !== b.trainingLocationId ||
        a.notes !== b.notes
      );
    };

    // If changes have been made relative to what was originally loaded from Firestore, cache them locally.
    if (isDifferent(currentValues, loadedValues)) {
      localStorage.setItem(localKey, JSON.stringify(currentValues));
    } else {
      localStorage.removeItem(localKey);
    }
  }, [sleepHours, stress, energy, legFreshness, otherSoreness, rideLoadYesterday, timeAvailableMin, selectedTrainingLocationId, notes, userId, date, loadingToday, loadedValues]);

  const applyRecordToForm = (record: ReadinessRecord) => {
    applyFormValues(record, record.createdAt);
    setLoadedValues({
      sleepHours: record.sleepHours,
      stress: record.stress,
      energy: record.energy,
      legFreshness: record.legFreshness,
      otherSoreness: record.otherSoreness,
      rideLoadYesterday: record.rideLoadYesterday,
      timeAvailableMin: record.timeAvailableMin,
      trainingLocationId: record.trainingLocationId ?? null,
      notes: record.notes || '',
    });
  };

  const applyFormValues = (data: any, createdAt: any) => {
    setSleepHours(data.sleepHours !== undefined ? Number(data.sleepHours) : DEFAULT_FORM_VALUES.sleepHours);
    setStress(data.stress || DEFAULT_FORM_VALUES.stress);
    setEnergy(data.energy || DEFAULT_FORM_VALUES.energy);
    setLegFreshness(data.legFreshness || DEFAULT_FORM_VALUES.legFreshness);
    setOtherSoreness(data.otherSoreness || DEFAULT_FORM_VALUES.otherSoreness);
    setRideLoadYesterday(data.rideLoadYesterday || DEFAULT_FORM_VALUES.rideLoadYesterday);
    setTimeAvailableMin(data.timeAvailableMin !== undefined ? Number(data.timeAvailableMin) : DEFAULT_FORM_VALUES.timeAvailableMin);
    setSelectedTrainingLocationId(data.trainingLocationId || defaultTrainingLocationId || '');
    setNotes(data.notes || '');
    setOriginalCreatedAt(createdAt);
  };

  const resetToDefaults = () => {
    const defaults = {
      ...DEFAULT_FORM_VALUES,
      trainingLocationId: defaultTrainingLocationId
    };
    applyFormValues(defaults, null);
    setLoadedValues(defaults);
  };

  const logDiagnostic = (msg: string) => {
    setDiagnosticLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 50));
  };

  // Helper to safely format historical calendar date without timezone shifts
  const formatHistoryDate = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    const dateObj = new Date(year, month - 1, day);
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  // Client-Side Validation conforming fully to Firestore constraints
  const runClientValidation = (customState?: any): string[] => {
    const errors: string[] = [];
    
    const targetDate = customState?.date ?? date;
    const targetSleep = customState?.sleepHours ?? sleepHours;
    const targetTime = customState?.timeAvailableMin ?? timeAvailableMin;
    const targetNotes = customState?.notes ?? notes;
    const targetStress = customState?.stress ?? stress;
    const targetEnergy = customState?.energy ?? energy;
    const targetLegFreshness = customState?.legFreshness ?? legFreshness;
    const targetOtherSoreness = customState?.otherSoreness ?? otherSoreness;
    const targetRideLoadYesterday = customState?.rideLoadYesterday ?? rideLoadYesterday;
    const targetTrainingLocationId = customState?.trainingLocationId ?? selectedTrainingLocationId;

    // YYYY-MM-DD pattern regex
    if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      errors.push('Date must be a valid calendar day in YYYY-MM-DD format.');
    } else {
      const parsed = new Date(targetDate);
      if (isNaN(parsed.getTime())) {
        errors.push('The chosen date is calendar-invalid.');
      }
    }


    const selectedLocation = trainingLocations.find(
      (location) => location.locationId === targetTrainingLocationId
    );
    if (!targetTrainingLocationId) {
      errors.push('Select a training location for this readiness entry.');
    } else if (!selectedLocation) {
      errors.push('The selected training location no longer exists.');
    }

    // sleepHours: 0 to 24
    if (typeof targetSleep !== 'number' || isNaN(targetSleep) || targetSleep < 0 || targetSleep > 24) {
      errors.push('Sleep Hours must be a numeric value between 0 and 24.');
    }

    // timeAvailableMin: 0 to 1440
    if (typeof targetTime !== 'number' || isNaN(targetTime) || targetTime < 0 || targetTime > 1440) {
      errors.push('Time Available must be a numeric value between 0 and 1440 minutes.');
    }

    // notes: maximum 2048 characters
    if (targetNotes && targetNotes.length > 2048) {
      errors.push(`Notes exceed the maximum limit of 2048 characters (Current length: ${targetNotes.length}).`);
    }

    // Enum validation
    if (!Object.values(StressLevel).includes(targetStress)) {
      errors.push(`Invalid stress level value: "${targetStress}"`);
    }
    if (!Object.values(EnergyLevel).includes(targetEnergy)) {
      errors.push(`Invalid energy level value: "${targetEnergy}"`);
    }
    if (!Object.values(LegFreshness).includes(targetLegFreshness)) {
      errors.push(`Invalid leg freshness value: "${targetLegFreshness}"`);
    }
    if (!Object.values(SorenessLevel).includes(targetOtherSoreness)) {
      errors.push(`Invalid soreness level value: "${targetOtherSoreness}"`);
    }
    if (!Object.values(RideLoad).includes(targetRideLoadYesterday)) {
      errors.push(`Invalid ride load value: "${targetRideLoadYesterday}"`);
    }

    return errors;
  };

  // Submit/Save Daily Readiness Entry
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!userId) return;

    const errors = runClientValidation();
    if (errors.length > 0) {
      setValidationErrors(errors);
      setSaveStatus('error');
      setSaveError('Validation failed. Please correct the highlighted inputs below.');
      return;
    }

    setSubmitting(true);
    setSaveStatus('saving');
    setSaveError(null);
    setValidationErrors([]);

    const selectedLocation = trainingLocations.find(
      (location) => location.locationId === selectedTrainingLocationId
    );

    const payload: any = {
      readinessId: date,
      date,
      sleepHours: Number(sleepHours),
      stress,
      energy,
      legFreshness,
      otherSoreness: otherSoreness,
      rideLoadYesterday,
      timeAvailableMin: Number(timeAvailableMin),
      trainingLocationId: selectedLocation?.locationId ?? null,
      trainingLocationNameSnapshot: selectedLocation?.name ?? null,
      notes: notes.trim(),
      updatedAt: serverTimestamp(),
    };

    // If updating, preserve original createdAt timestamp; otherwise, write a fresh serverTimestamp
    if (originalCreatedAt) {
      payload.createdAt = originalCreatedAt;
    } else {
      payload.createdAt = serverTimestamp();
    }

    try {
      const docRef = doc(db, 'users', userId, 'readiness', date);
      
      // Create the Firestore write promise
      const savePromise = setDoc(docRef, payload);
      
      // Keep track of resolution state
      let resolved = false;
      let rejected = false;

      // We only resolve/update state when the write promise resolves or rejects
      const actualSavePromise = savePromise.then(() => {
        resolved = true;
        
        // 1. Clear local unsaved backup only after successful Firestore write resolution
        const localKey = `readiness_unsaved_${userId}_${date}`;
        localStorage.removeItem(localKey);

        // 2. Update loaded values
        setLoadedValues({
          sleepHours: payload.sleepHours,
          stress: payload.stress,
          energy: payload.energy,
          legFreshness: payload.legFreshness,
          otherSoreness: payload.otherSoreness,
          rideLoadYesterday: payload.rideLoadYesterday,
          timeAvailableMin: payload.timeAvailableMin,
          trainingLocationId: payload.trainingLocationId,
          notes: payload.notes,
        });

        // 3. Set stable success states
        setSaveStatus('saved');
        setIsOfflinePending(false);
        setSubmitting(false);
        logDiagnostic(`Saved readiness indicators successfully for YYYY-MM-DD: ${date}`);

        // Revert status to idle after 3 seconds
        setTimeout(() => {
          setSaveStatus('idle');
        }, 3000);

        return 'success';
      }).catch((err: any) => {
        rejected = true;
        console.error('Failed to write readiness to Firestore:', err);
        let errMsg = err.message || String(err);
        errMsg = errMsg.replace(/AIzaSy[A-Za-z0-9_\-]+/g, 'REDACTED_API_KEY');

        // Preserve the backup and show error
        setSaveStatus('error');
        setSaveError(`Firebase Write Rejected: ${errMsg}`);
        logDiagnostic(`Firestore write failed for date ${date}: ${errMsg}`);
        setSubmitting(false);
        throw err;
      });

      // Race the promise with a short timeout to handle spinner behavior gracefully
      const timeoutPromise = new Promise((resolve) => {
        setTimeout(() => {
          resolve('timeout');
        }, 1200);
      });

      const result = await Promise.race([actualSavePromise, timeoutPromise]);
      
      if (result === 'timeout') {
        // If the write remains unresolved while offline, stop indefinite spinner but preserve backup
        setSubmitting(false);
        if (!resolved && !rejected) {
          setSaveStatus('offline_pending');
          logDiagnostic(`Write is unresolved after timeout. Keeping localStorage backup.`);
        }
      }

    } catch (err: any) {
      // Caught errors are mostly handled in actualSavePromise catch, but ensure spinner stops
      setSubmitting(false);
    }
  };

  // DIAGNOSTIC TESTING FUNCTIONS (Item 11 / 12)
  const runDiagnosticValidationTest = (testCase: string, stateUpdate: any) => {
    logDiagnostic(`[TESTING] Commencing test for validation rule: "${testCase}"`);
    const errors = runClientValidation(stateUpdate);
    if (errors.length > 0) {
      logDiagnostic(`[TEST PASSED] Rejected invalid client state correctly: "${errors.join('; ')}"`);
      alert(`Client validation successfully caught invalid case! Errors:\n- ${errors.join('\n- ')}`);
    } else {
      logDiagnostic(`[TEST FAILED] System failed to block invalid state internally!`);
      alert('WARNING: Unvalidated state was parsed without errors locally.');
    }
  };

  const attemptUnauthorizedWrite = async () => {
    logDiagnostic('[TESTING] Commencing unauthenticated/wrong-user write security rule validation.');
    const wrongUserId = 'unauthorized_hacker_uid';
    const fakeDate = '2099-12-31';
    
    try {
      const docRef = doc(db, 'users', wrongUserId, 'readiness', fakeDate);
      const fakePayload = {
        readinessId: fakeDate,
        date: fakeDate,
        sleepHours: 8,
        stress: StressLevel.Low,
        energy: EnergyLevel.Medium,
        legFreshness: LegFreshness.Neutral,
        otherSoreness: SorenessLevel.None,
        rideLoadYesterday: RideLoad.None,
        timeAvailableMin: 60,
        trainingLocationId: null,
        trainingLocationNameSnapshot: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(docRef, fakePayload);
      logDiagnostic('[SECURITY CRISIS] Write allowed to unauthorized folder path!');
      alert('SECURITY WARNING: Unauthorized write was allowed! Check security rules.');
    } catch (err: any) {
      logDiagnostic(`[TEST PASSED] Unauthorized write rejected securely. Result: ${err.message}`);
      alert(`Access Blocked as expected by rules: ${err.message}`);
    }
  };

  // Reusable touch-friendly Option Selector Component
  const ChoiceSelector = <T extends string>({
    label,
    value,
    options,
    onChange,
    icon: Icon,
  }: {
    label: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (val: T) => void;
    icon: any;
  }) => {
    return (
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
          {Icon && <Icon className="w-4 h-4 text-zinc-500" />}
          {label}
        </label>
        <div className="grid grid-cols-2 xs:grid-cols-4 sm:grid-cols-2 md:grid-cols-4 gap-2">
          {options.map((opt) => {
            const isActive = value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`py-3 px-3 text-xs font-medium rounded-xl border text-center transition-all duration-150 ${
                  isActive
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold shadow-sm border-zinc-900 dark:border-zinc-100'
                    : 'bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-850/80 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
                style={{ minHeight: '44px' }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  if (!userId) {
    return (
      <div className="min-h-[400px] flex flex-col justify-center items-center text-center p-6 bg-zinc-50 dark:bg-zinc-950 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800">
        <AlertCircle className="w-10 h-10 text-zinc-400 mb-3 animate-pulse" />
        <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Session Resuming...</h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Please sign in or await authentication module handshake.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 dark:border-zinc-800 pb-4 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Daily Readiness</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Complete your readiness metrics daily to align your strength volume and target fatigue thresholds.
          </p>
        </div>

        {/* Sync Status Badge */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isOfflinePending ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-55/60 border border-amber-200/50 dark:bg-amber-950/20 dark:border-amber-900/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
              <CloudOff className="w-3.5 h-3.5 animate-bounce" />
              <span>Offline — changes pending</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-55/60 border border-emerald-200/50 dark:bg-emerald-950/20 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
              <CloudLightning className="w-3.5 h-3.5" />
              <span>Synced with Cloud</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Container */}
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-6">
          <form onSubmit={handleSave} className="space-y-6">
            
            {/* Input Date Picker */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-zinc-500" />
                Select Readiness Day
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={loadingToday || submitting}
                  className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 dark:focus:ring-zinc-50 font-medium"
                  style={{ minHeight: '44px' }}
                />
              </div>
              <p className="text-[11px] text-zinc-400">Loads saved indicators for this date instantly from Firestore.</p>
            </div>

            {loadingToday ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-3">
                <RefreshCw className="w-8 h-8 text-zinc-400 animate-spin" />
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">Fetching entries for {date}...</span>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* Training Location */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-zinc-500" />
                    Training Location
                  </label>
                  <select
                    value={selectedTrainingLocationId}
                    onChange={(e) => setSelectedTrainingLocationId(e.target.value)}
                    disabled={submitting || loadingLocations}
                    className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 dark:focus:ring-zinc-50 font-medium"
                    style={{ minHeight: '44px' }}
                  >
                    <option value="">Select a location</option>
                    {trainingLocations
                      .filter((location) => location.isActive || location.locationId === selectedTrainingLocationId)
                      .map((location) => (
                        <option key={location.locationId} value={location.locationId}>
                          {location.name}{location.isActive ? '' : ' (Inactive)'}
                        </option>
                      ))}
                  </select>
                  {locationsError ? (
                    <p className="text-[11px] text-red-500">Could not load locations: {locationsError}</p>
                  ) : trainingLocations.filter((location) => location.isActive).length === 0 ? (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">Create an active training location in Settings before saving readiness.</p>
                  ) : (
                    <p className="text-[11px] text-zinc-400">New days default to your default location. Existing entries retain their saved location.</p>
                  )}
                </div>

                {/* Numeric Inputs Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Sleep Hours */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                      <Moon className="w-4 h-4 text-zinc-500" />
                      Sleep Hours (0 - 24)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="24"
                      value={sleepHours}
                      onChange={(e) => setSleepHours(parseFloat(e.target.value) || 0)}
                      disabled={submitting}
                      className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 dark:focus:ring-zinc-50 font-mono"
                      style={{ minHeight: '44px' }}
                    />
                    <p className="text-[11px] text-zinc-400">Total hours of sleep last night.</p>
                  </div>

                  {/* Time Available */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-zinc-500" />
                      Time Available (0 - 1440 min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      value={timeAvailableMin}
                      onChange={(e) => setTimeAvailableMin(parseInt(e.target.value) || 0)}
                      disabled={submitting}
                      className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 dark:focus:ring-zinc-50 font-mono"
                      style={{ minHeight: '44px' }}
                    />
                    <p className="text-[11px] text-zinc-400">Your total training minutes window today.</p>
                  </div>
                </div>

                {/* Enums Grid Inputs */}
                <div className="space-y-5">
                  {/* Stress Level */}
                  <ChoiceSelector
                    label="Perceived Stress"
                    value={stress}
                    onChange={(val) => setStress(val)}
                    icon={Activity}
                    options={[
                      { value: StressLevel.Low, label: 'Low' },
                      { value: StressLevel.Medium, label: 'Medium' },
                      { value: StressLevel.High, label: 'High' }
                    ]}
                  />

                  {/* Energy Level */}
                  <ChoiceSelector
                    label="Energy Level"
                    value={energy}
                    onChange={(val) => setEnergy(val)}
                    icon={Zap}
                    options={[
                      { value: EnergyLevel.Low, label: 'Low' },
                      { value: EnergyLevel.Medium, label: 'Medium' },
                      { value: EnergyLevel.High, label: 'High' }
                    ]}
                  />

                  {/* Leg Freshness */}
                  <ChoiceSelector
                    label="Leg Freshness"
                    value={legFreshness}
                    onChange={(val) => setLegFreshness(val)}
                    icon={Flame}
                    options={[
                      { value: LegFreshness.Fresh, label: 'Fresh' },
                      { value: LegFreshness.Neutral, label: 'Neutral' },
                      { value: LegFreshness.Heavy, label: 'Heavy' },
                      { value: LegFreshness.VeryHeavy, label: 'Very Heavy' }
                    ]}
                  />

                  {/* Soreness Level */}
                  <ChoiceSelector
                    label="Other Soreness"
                    value={otherSoreness}
                    onChange={(val) => setOtherSoreness(val)}
                    icon={AlertCircle}
                    options={[
                      { value: SorenessLevel.None, label: 'None' },
                      { value: SorenessLevel.Mild, label: 'Mild' },
                      { value: SorenessLevel.Moderate, label: 'Mod' },
                      { value: SorenessLevel.Severe, label: 'Sev' }
                    ]}
                  />

                  {/* Ride Load Yesterday */}
                  <ChoiceSelector
                    label="Ride Load Yesterday"
                    value={rideLoadYesterday}
                    onChange={(val) => setRideLoadYesterday(val)}
                    icon={Bike}
                    options={[
                      { value: RideLoad.None, label: 'None' },
                      { value: RideLoad.Easy, label: 'Easy' },
                      { value: RideLoad.Moderate, label: 'Mod' },
                      { value: RideLoad.Hard, label: 'Hard' }
                    ]}
                  />
                </div>

                {/* Notes Textarea */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-zinc-500" />
                    Daily Notes (Optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2048}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={submitting}
                    placeholder="Describe injuries, specific muscle tightness, mental focus, or specific constraints..."
                    className="w-full px-4 py-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-800 dark:text-zinc-100 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-950 dark:focus:ring-zinc-50 focus:border-transparent resize-none"
                  />
                  <div className="flex justify-between text-[11px] text-zinc-400">
                    <span>Add context for performance reviews.</span>
                    <span>{notes.length} / 2048 chars</span>
                  </div>
                </div>

                {/* Validation Errors Output Panel */}
                {validationErrors.length > 0 && (
                  <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-xs space-y-2 font-mono">
                    <div className="flex items-center gap-1.5 font-semibold text-red-900 dark:text-red-100 font-sans">
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                      <span>Validation Constraints Violated:</span>
                    </div>
                    <ul className="list-disc list-inside space-y-1">
                      {validationErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Server Error Alerts */}
                {saveError && (
                  <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-xs font-mono break-words">
                    <span className="font-sans font-bold text-red-900 dark:text-red-100 block mb-1">Firestore Error Details:</span>
                    {saveError}
                  </div>
                )}

                {/* Save Status Panels */}
                {saveStatus === 'saved' && (
                  <div className={`flex items-center gap-2 p-3 rounded-xl text-xs font-medium border ${
                    isOfflinePending
                      ? 'bg-amber-55/60 border-amber-200/50 dark:bg-amber-950/20 dark:border-amber-900/30 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border-emerald-100 dark:border-emerald-900/30'
                  }`}>
                    {isOfflinePending ? (
                      <>
                        <CloudOff className="w-4 h-4 text-amber-500 animate-bounce" />
                        <span>Offline — changes pending. Indicators cached locally on this device.</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 animate-pulse" />
                        <span>Daily indicators submitted successfully! Record locked for YYYY-MM-DD ({date}).</span>
                      </>
                    )}
                  </div>
                )}

                {saveStatus === 'offline_pending' && (
                  <div className="flex items-center gap-2 p-3 rounded-xl text-xs font-medium border bg-amber-50 border-amber-200/50 dark:bg-amber-950/20 dark:border-amber-900/30 text-amber-800 dark:text-amber-300">
                    <CloudOff className="w-4 h-4 text-amber-500 animate-bounce" />
                    <span>Offline — entry preserved on this device.</span>
                  </div>
                )}

                {/* Form Controls */}
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3 px-4 bg-zinc-950 hover:bg-zinc-900 dark:bg-zinc-50 dark:hover:bg-zinc-200 text-zinc-50 dark:text-zinc-950 rounded-xl font-medium text-sm flex items-center justify-center space-x-2 transition-all duration-150 disabled:opacity-50"
                    style={{ minHeight: '44px' }}
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Submitting to Database...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Save Indicators for {date}</span>
                      </>
                    )}
                  </button>
                </div>

              </div>
            )}
          </form>
        </div>

        {/* Recent History Sidebar */}
        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
            <History className="w-4 h-4 text-zinc-500" />
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Readiness History</h2>
          </div>

          {loadingHistory ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="w-6 h-6 text-zinc-400 animate-spin" />
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Loading historical stream...</span>
            </div>
          ) : historyError ? (
            <div className="p-3 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 rounded-xl text-xs border border-red-100 dark:border-red-900/20">
              Failed to listen to records: {historyError}
            </div>
          ) : historyList.length === 0 ? (
            <div className="text-center py-12 text-zinc-500 dark:text-zinc-400 text-sm">
              No daily indicators saved yet. Fill out the form to start tracking.
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {historyList.map((rec) => {
                const isCurrentDate = rec.date === date;
                return (
                  <button
                    key={rec.readinessId}
                    type="button"
                    onClick={() => setDate(rec.date)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex flex-col gap-2 ${
                      isCurrentDate
                        ? 'bg-zinc-50 dark:bg-zinc-800/40 border-zinc-950 dark:border-zinc-50 ring-1 ring-zinc-950 dark:ring-zinc-50'
                        : 'bg-zinc-50/50 hover:bg-zinc-50 dark:bg-zinc-950 dark:hover:bg-zinc-900/50 border-zinc-200 dark:border-zinc-850'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs">
                        {formatHistoryDate(rec.date)}
                      </span>
                      <span className="text-[10px] font-mono font-medium text-zinc-400">
                        {rec.date}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                      <div>
                        <span className="block text-zinc-400 text-[9px] uppercase font-bold tracking-wider">Sleep:</span>
                        <span className="font-mono text-zinc-800 dark:text-zinc-200 font-semibold">{rec.sleepHours}h</span>
                      </div>
                      <div>
                        <span className="block text-zinc-400 text-[9px] uppercase font-bold tracking-wider">Time:</span>
                        <span className="font-mono text-zinc-800 dark:text-zinc-200 font-semibold">{rec.timeAvailableMin}m</span>
                      </div>
                      <div>
                        <span className="block text-zinc-400 text-[9px] uppercase font-bold tracking-wider">Stress:</span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-semibold">{rec.stress}</span>
                      </div>
                      <div>
                        <span className="block text-zinc-400 text-[9px] uppercase font-bold tracking-wider">Energy:</span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-semibold">{rec.energy}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="block text-zinc-400 text-[9px] uppercase font-bold tracking-wider">Leg Freshness:</span>
                        <span className="text-zinc-800 dark:text-zinc-200 font-semibold">{rec.legFreshness}</span>
                      </div>
                    </div>

                    {(rec.trainingLocationNameSnapshot || rec.trainingLocationId) && (
                      <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/50 dark:border-zinc-800/50 pt-1 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        <span className="font-medium">{rec.trainingLocationNameSnapshot || rec.trainingLocationId}</span>
                      </div>
                    )}

                    {rec.notes && (
                      <p className="text-[10px] text-zinc-400 italic line-clamp-1 border-t border-zinc-200/50 dark:border-zinc-800/50 pt-1 mt-0.5">
                        {rec.notes}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Development Diagnostic controls - Collapsible */}
      <div className="bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
        <button
          onClick={() => setShowDiagnostics(!showDiagnostics)}
          className="w-full flex items-center justify-between text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500 animate-pulse" />
            Milestone 5 Diagnostic Tests Panel (Development Only)
          </span>
          {showDiagnostics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDiagnostics && (
          <div className="mt-4 space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              <button
                onClick={() => runDiagnosticValidationTest('Sleep hours > 24 limit', { sleepHours: 25 })}
                className="p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 rounded-lg text-left font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                1. Test Sleep Hours &gt; 24
              </button>
              <button
                onClick={() => runDiagnosticValidationTest('Time Available > 1440 limit', { timeAvailableMin: 1500 })}
                className="p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 rounded-lg text-left font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                2. Test Time &gt; 1440 min
              </button>
              <button
                onClick={() => runDiagnosticValidationTest('Notes > 2048 character limit', { notes: 'A'.repeat(2050) })}
                className="p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 rounded-lg text-left font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                3. Test Notes &gt; 2048 chars
              </button>
              <button
                onClick={() => runDiagnosticValidationTest('Invalid enum level', { stress: 'Super High' })}
                className="p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 rounded-lg text-left font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
              >
                4. Test Invalid Enum
              </button>
              <button
                onClick={attemptUnauthorizedWrite}
                className="p-2 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/30 hover:bg-red-100/50 rounded-lg text-left font-semibold transition-colors col-span-1 sm:col-span-2 md:col-span-4"
              >
                🔥 Test Unauthorized Write Attempt (Wrong UID Path)
              </button>
            </div>

            {/* Diagnostic Logs Stream */}
            <div className="space-y-1.5">
              <span className="font-semibold text-zinc-600 dark:text-zinc-400 block">Diagnostic Audit Logs:</span>
              <div className="max-h-40 overflow-y-auto bg-zinc-950 dark:bg-black p-3 rounded-xl border border-zinc-800 text-[10px] font-mono text-zinc-300 space-y-1">
                {diagnosticLogs.length === 0 ? (
                  <span className="text-zinc-600">No logs generated yet. Trigger test actions above to begin auditation.</span>
                ) : (
                  diagnosticLogs.map((log, i) => <div key={i}>{log}</div>)
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
