/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  RefreshCw, 
  WifiOff, 
  Check, 
  Info,
  RotateCcw
} from 'lucide-react';
import { writeBatch, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { WorkoutExercise, SetLog, CompletionStatus } from '../types';

interface ExerciseEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  exercise: WorkoutExercise;
  initialSets: SetLog[];
  workoutId: string;
  userId: string;
  workoutStatus: string;
  onSaveSuccess: (updatedExercise: WorkoutExercise, updatedSets: SetLog[]) => void;
}

export default function ExerciseEditModal({
  isOpen,
  onClose,
  exercise,
  initialSets,
  workoutId,
  userId,
  workoutStatus,
  onSaveSuccess
}: ExerciseEditModalProps) {
  // Helper to convert target reps text to clean integer
  const parseUnambiguousReps = (reps: string | number | null | undefined): number | null => {
    if (reps === null || reps === undefined) return null;
    if (typeof reps === 'number') {
      return Number.isInteger(reps) ? reps : null;
    }
    const trimmed = String(reps).trim();
    if (/^\d+$/.test(trimmed)) {
      return parseInt(trimmed, 10);
    }
    return null;
  };

  // Local state
  const [sets, setSets] = useState<SetLog[]>([]);
  const [initialDraftSets, setInitialDraftSets] = useState<SetLog[]>([]);
  const [manuallyEditedFields, setManuallyEditedFields] = useState<Record<string, Record<string, boolean>>>({});
  const restoredFromBackup = useRef(false);

  const [nextSessionAdjustment, setNextSessionAdjustment] = useState<any>('');
  const [substitutionReason, setSubstitutionReason] = useState<string>('');
  
  // Backups and Diagnostics
  const [pendingBackup, setPendingBackup] = useState<any | null>(null);
  const [diagnosticLogs, setDiagnosticLogs] = useState<string[]>([]);
  const [showDiagnosticsConsole, setShowDiagnosticsConsole] = useState(false);
  
  // Status states
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'offline_pending' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Initialize data on open
  useEffect(() => {
    if (isOpen) {
      setNextSessionAdjustment(exercise.nextSessionAdjustment || '');
      setSubstitutionReason(exercise.substitutionReason || '');
      setSaveStatus('idle');
      setErrorMessage(null);
      setValidationErrors({});
      setHasUnsavedChanges(false);
      setManuallyEditedFields({});
      restoredFromBackup.current = false;

      // Initialize sets to EXACTLY match initialSets to prevent preloaded draft defaults from being dirty on open.
      const initialized = initialSets.map(s => ({
        ...s,
        notes: s.notes || '',
        substitutionNotes: s.substitutionNotes || ''
      }));
      
      setSets(initialized);
      setInitialDraftSets(JSON.parse(JSON.stringify(initialized)));

      const storageKey = `offline_edit_backup_${workoutId}_${exercise.workoutExerciseId}`;
      const savedBackupStr = localStorage.getItem(storageKey);
      if (savedBackupStr) {
        try {
          const parsed = JSON.parse(savedBackupStr);
          setPendingBackup(parsed);
        } catch (e) {
          console.error("Failed to parse unsaved backup:", e);
        }
      } else {
        setPendingBackup(null);
      }
    }
  }, [isOpen, exercise, initialSets, workoutId]);

  // Track if changes have occurred
  useEffect(() => {
    if (!isOpen) return;

    const setsChanged = JSON.stringify(sets) !== JSON.stringify(initialDraftSets);
    const adjChanged = (exercise.nextSessionAdjustment || '') !== nextSessionAdjustment;
    const subChanged = (exercise.substitutionReason || '') !== substitutionReason;

    setHasUnsavedChanges(setsChanged || adjChanged || subChanged);
  }, [sets, nextSessionAdjustment, substitutionReason, initialDraftSets, exercise, isOpen]);

  if (!isOpen) return null;

  const isDurationBased = exercise.targetDurationSec !== null && exercise.targetDurationSec > 0;

  // Add a new set row
  const handleAddSet = () => {
    const nextSetNumber = sets.length > 0 ? Math.max(...sets.map(s => s.setNumber)) + 1 : 1;
    const nextSetId = `set_${nextSetNumber}`;

    // Verify no duplicates
    if (sets.some(s => s.setId === nextSetId || s.setNumber === nextSetNumber)) {
      setErrorMessage(`Cannot add set: set ID "${nextSetId}" or set number ${nextSetNumber} already exists.`);
      return;
    }

    const newSet: SetLog = {
      setId: nextSetId,
      setNumber: nextSetNumber,
      completionStatus: CompletionStatus.Pending,
      actualLoadValue: null,
      actualLoadUnit: null,
      actualLoadType: null,
      actualReps: null,
      actualDurationSec: null,
      actualRPE: null,
      substitutionNotes: '',
      notes: '',
      completedAt: null,
      updatedAt: null
    };

    setSets(prev => [...prev, newSet]);
    setErrorMessage(null);
  };

  // Check if a field is still using its inherited draft/prescribed default
  const isFieldInherited = (s: SetLog, field: string) => {
    if (s.completionStatus !== CompletionStatus.Pending) return false;
    
    // It's inherited if its state value is null/undefined AND it hasn't been manually edited
    const value = s[field as keyof SetLog];
    const isValNull = value === null || value === undefined || value === '';
    const hasBeenEdited = manuallyEditedFields[s.setId]?.[field] === true;
    
    return isValNull && !hasBeenEdited;
  };

  // Get the prescribed default target value for a field
  const getPrescribedDefault = (field: string) => {
    const isDuration = exercise.targetDurationSec !== null && exercise.targetDurationSec !== undefined && exercise.targetDurationSec > 0;
    if (isDuration) {
      if (field === 'actualDurationSec') return exercise.targetDurationSec !== undefined && exercise.targetDurationSec !== null ? exercise.targetDurationSec : null;
      if (field === 'actualRPE') return exercise.targetRPE !== undefined && exercise.targetRPE !== null ? exercise.targetRPE : null;
    } else {
      if (field === 'actualLoadValue') return exercise.targetLoadValue !== undefined && exercise.targetLoadValue !== null ? exercise.targetLoadValue : null;
      if (field === 'actualLoadUnit') return exercise.targetLoadUnit || null;
      if (field === 'actualLoadType') return exercise.targetLoadType || null;
      if (field === 'actualReps') return parseUnambiguousReps(exercise.targetReps);
      if (field === 'actualRPE') return exercise.targetRPE !== undefined && exercise.targetRPE !== null ? exercise.targetRPE : null;
    }
    return null;
  };

  const getFieldDisplayValue = (s: SetLog, field: string) => {
    if (isFieldInherited(s, field)) {
      const defaultValue = getPrescribedDefault(field);
      return defaultValue !== null && defaultValue !== undefined ? defaultValue : '';
    }
    const val = s[field as keyof SetLog];
    return val !== null && val !== undefined ? val : '';
  };

  // Confirm suggested draft/prescribed default values for a set explicitly
  const handleConfirmSuggestedValues = (setId: string) => {
    setSets(prevSets => {
      const targetIndex = prevSets.findIndex(s => s.setId === setId);
      if (targetIndex === -1) return prevSets;

      const nextSets = prevSets.map(s => ({ ...s }));
      const s = nextSets[targetIndex];

      if (s.completionStatus !== CompletionStatus.Pending) return prevSets;

      const isDuration = exercise.targetDurationSec !== null && exercise.targetDurationSec !== undefined && exercise.targetDurationSec > 0;
      
      const newManualFields: Record<string, boolean> = { ...(manuallyEditedFields[setId] || {}) };
      
      if (isDuration) {
        if (s.actualDurationSec === null || s.actualDurationSec === undefined) {
          s.actualDurationSec = exercise.targetDurationSec !== undefined ? exercise.targetDurationSec : null;
          newManualFields.actualDurationSec = true;
        }
        if (s.actualRPE === null || s.actualRPE === undefined) {
          s.actualRPE = exercise.targetRPE !== undefined ? exercise.targetRPE : null;
          newManualFields.actualRPE = true;
        }
      } else {
        if (s.actualLoadValue === null || s.actualLoadValue === undefined) {
          s.actualLoadValue = exercise.targetLoadValue !== undefined ? exercise.targetLoadValue : null;
          newManualFields.actualLoadValue = true;
        }
        if (s.actualLoadUnit === null || s.actualLoadUnit === undefined) {
          s.actualLoadUnit = exercise.targetLoadUnit || null;
          newManualFields.actualLoadUnit = true;
        }
        if (s.actualLoadType === null || s.actualLoadType === undefined) {
          s.actualLoadType = exercise.targetLoadType || null;
          newManualFields.actualLoadType = true;
        }
        if (s.actualReps === null || s.actualReps === undefined) {
          s.actualReps = parseUnambiguousReps(exercise.targetReps);
          newManualFields.actualReps = true;
        }
        if (s.actualRPE === null || s.actualRPE === undefined) {
          s.actualRPE = exercise.targetRPE !== undefined ? exercise.targetRPE : null;
          newManualFields.actualRPE = true;
        }
      }

      setManuallyEditedFields(prev => ({
        ...prev,
        [setId]: newManualFields
      }));

      setHasUnsavedChanges(true);
      return nextSets;
    });
  };

  // Handle single input field edits on a set
  const handleFieldChange = (setId: string, field: keyof SetLog, value: any) => {
    // 1. Mark this field as manually edited for this set
    setManuallyEditedFields(prev => ({
      ...prev,
      [setId]: {
        ...(prev[setId] || {}),
        [field]: true
      }
    }));

    setSets(prevSets => {
      const targetIndex = prevSets.findIndex(s => s.setId === setId);
      if (targetIndex === -1) return prevSets;

      const nextSets = prevSets.map(s => ({ ...s }));
      let updated = { ...nextSets[targetIndex], [field]: value };

      // Transition handling if completionStatus is changed
      if (field === 'completionStatus') {
        const nextStatus = value as CompletionStatus;

        if (nextStatus === CompletionStatus.Completed) {
          // Status-transition-generated values: fill in suggested defaults for any fields that are still null
          const isDuration = exercise.targetDurationSec !== null && exercise.targetDurationSec !== undefined && exercise.targetDurationSec > 0;
          const tempEditedFields = { ...(manuallyEditedFields[setId] || {}) };
          
          if (isDuration) {
            if (updated.actualDurationSec === null || updated.actualDurationSec === undefined) {
              updated.actualDurationSec = exercise.targetDurationSec !== undefined ? exercise.targetDurationSec : null;
              tempEditedFields.actualDurationSec = true;
            }
            if (updated.actualRPE === null || updated.actualRPE === undefined) {
              updated.actualRPE = exercise.targetRPE !== undefined ? exercise.targetRPE : null;
              tempEditedFields.actualRPE = true;
            }
          } else {
            if (updated.actualLoadValue === null || updated.actualLoadValue === undefined) {
              updated.actualLoadValue = exercise.targetLoadValue !== undefined ? exercise.targetLoadValue : null;
              tempEditedFields.actualLoadValue = true;
            }
            if (updated.actualLoadUnit === null || updated.actualLoadUnit === undefined) {
              updated.actualLoadUnit = exercise.targetLoadUnit || null;
              tempEditedFields.actualLoadUnit = true;
            }
            if (updated.actualLoadType === null || updated.actualLoadType === undefined) {
              updated.actualLoadType = exercise.targetLoadType || null;
              tempEditedFields.actualLoadType = true;
            }
            if (updated.actualReps === null || updated.actualReps === undefined) {
              updated.actualReps = parseUnambiguousReps(exercise.targetReps);
              tempEditedFields.actualReps = true;
            }
            if (updated.actualRPE === null || updated.actualRPE === undefined) {
              updated.actualRPE = exercise.targetRPE !== undefined ? exercise.targetRPE : null;
              tempEditedFields.actualRPE = true;
            }
          }

          setManuallyEditedFields(prev => ({
            ...prev,
            [setId]: tempEditedFields
          }));

          if (!updated.completedAt) {
            updated.completedAt = new Date();
          }
        } else if (nextStatus === CompletionStatus.Pending) {
          // If moving to Pending:
          updated.completedAt = null;
        } else if (nextStatus === CompletionStatus.Skipped) {
          // If moving to Skipped:
          updated.completedAt = null;
          updated.actualLoadValue = null;
          updated.actualLoadUnit = null;
          updated.actualLoadType = null;
          updated.actualReps = null;
          updated.actualDurationSec = null;
          updated.actualRPE = null;
        }
      }

      nextSets[targetIndex] = updated;

      // 2. Cascade edits to later Pending sets in the same exercise
      const cascadeFields = [
        'actualLoadValue', 'actualLoadUnit', 'actualLoadType',
        'actualReps', 'actualDurationSec', 'actualRPE'
      ];

      if (cascadeFields.includes(String(field))) {
        for (let j = targetIndex + 1; j < nextSets.length; j++) {
          const laterSet = nextSets[j];

          // Do not overwrite Completed, Skipped, or manually customized fields/sets
          if (laterSet.completionStatus !== CompletionStatus.Pending) {
            continue;
          }

          const isLaterFieldEdited = manuallyEditedFields[laterSet.setId]?.[String(field)] === true;
          if (isLaterFieldEdited) {
            continue;
          }

          // Propagate value
          (laterSet as any)[field] = value;
        }
      }

      setHasUnsavedChanges(true);
      return nextSets;
    });
  };

  // Helper to reset a single set back to prescription targets or clear it
  const handleResetSet = (setId: string) => {
    // Clear manually edited fields flags for this set
    setManuallyEditedFields(prev => {
      const next = { ...prev };
      delete next[setId];
      return next;
    });

    setSets(prev => prev.map(s => {
      if (s.setId !== setId) return s;
      
      return {
        ...s,
        actualLoadValue: null,
        actualLoadUnit: null,
        actualLoadType: null,
        actualReps: null,
        actualDurationSec: null,
        actualRPE: null,
        completionStatus: CompletionStatus.Pending,
        completedAt: null
      };
    }));
  };

  // Validate all inputs before save
  const validateInputs = (): boolean => {
    const errors: Record<string, string> = {};
    let isValid = true;

    sets.forEach((s, idx) => {
      const setKey = s.setId;

      // Only validate actual performance fields if status is Completed
      if (s.completionStatus === CompletionStatus.Completed) {
        // actualLoadValue: nonnegative number
        if (s.actualLoadValue !== null && s.actualLoadValue !== undefined) {
          const val = Number(s.actualLoadValue);
          if (isNaN(val) || val < 0) {
            errors[`${setKey}_loadValue`] = 'Load must be a positive number';
            isValid = false;
          }
        }

        // actualReps: nonnegative integer, max 500
        if (s.actualReps !== null && s.actualReps !== undefined) {
          const val = Number(s.actualReps);
          if (isNaN(val) || !Number.isInteger(val) || val < 0 || val > 500) {
            errors[`${setKey}_reps`] = 'Reps must be an integer between 0 and 500';
            isValid = false;
          }
        }

        // actualDurationSec: nonnegative integer
        if (s.actualDurationSec !== null && s.actualDurationSec !== undefined) {
          const val = Number(s.actualDurationSec);
          if (isNaN(val) || !Number.isInteger(val) || val < 0) {
            errors[`${setKey}_duration`] = 'Duration must be a positive integer';
            isValid = false;
          }
        }

        // actualRPE: 1 to 10 or null
        if (s.actualRPE !== null && s.actualRPE !== undefined) {
          const val = Number(s.actualRPE);
          if (isNaN(val) || !Number.isInteger(val) || val < 1 || val > 10) {
            errors[`${setKey}_rpe`] = 'RPE must be an integer between 1 and 10';
            isValid = false;
          }
        }

        // actualLoadUnit check
        if (s.actualLoadUnit && s.actualLoadUnit.length > 20) {
          errors[`${setKey}_loadUnit`] = 'Unit too long (max 20)';
          isValid = false;
        }

        // actualLoadType check
        if (s.actualLoadType && s.actualLoadType.length > 50) {
          errors[`${setKey}_loadType`] = 'Load type too long (max 50)';
          isValid = false;
        }
      }

      // Check text field limits
      if (s.notes && s.notes.length > 1000) {
        errors[`${setKey}_notes`] = 'Notes too long (max 1000)';
        isValid = false;
      }
      if (s.substitutionNotes && s.substitutionNotes.length > 1000) {
        errors[`${setKey}_subNotes`] = 'Substitution notes too long (max 1000)';
        isValid = false;
      }
    });

    if (substitutionReason && substitutionReason.length > 1000) {
      errors[`substitutionReason`] = 'Reason is too long (max 1000)';
      isValid = false;
    }

    setValidationErrors(errors);
    return isValid;
  };

  // Logging diagnostics helpers
  const logDiagnosticInfo = (
    title: string,
    operations: Array<{
      type: 'update' | 'set' | 'merge';
      path: string;
      payload: any;
      docType: 'WorkoutExercise' | 'SetLog';
    }>
  ) => {
    const logs: string[] = [];
    logs.push(`=== DIAGNOSTIC: ${title} ===`);
    logs.push(`Parent Workout Status: ${workoutStatus}`);
    
    operations.forEach((op, index) => {
      logs.push(`[Op #${index + 1}] Type: ${op.type.toUpperCase()}`);
      logs.push(`  Path: ${op.path}`);
      logs.push(`  Doc Type: ${op.docType}`);
      
      const payloadKeys = Object.keys(op.payload);
      logs.push(`  Payload Keys: ${JSON.stringify(payloadKeys)}`);
      
      const fieldTypes: Record<string, string> = {};
      payloadKeys.forEach(k => {
        const val = op.payload[k];
        if (val === null) fieldTypes[k] = 'null';
        else if (Array.isArray(val)) fieldTypes[k] = 'array';
        else fieldTypes[k] = typeof val;
      });
      logs.push(`  Field Types: ${JSON.stringify(fieldTypes)}`);
      
      if (op.docType === 'SetLog') {
        logs.push(`  CompletionStatus: ${op.payload.completionStatus}`);
      }
    });
    
    console.log(logs.join('\n'));
    setDiagnosticLogs(prev => [...prev, ...logs]);
  };

  const handleDiagnosticError = (
    err: any,
    attemptedOperations: Array<{
      type: 'update' | 'set' | 'merge';
      path: string;
      docType: 'WorkoutExercise' | 'SetLog';
    }>
  ) => {
    const logs: string[] = [];
    logs.push(`!!! FIREBASE ERROR !!!`);
    logs.push(`Code: ${err.code || 'N/A'}`);
    logs.push(`Message: ${err.message || String(err)}`);
    
    const paths = attemptedOperations.map(op => op.path);
    logs.push(`Attempted Paths: ${JSON.stringify(paths)}`);
    
    attemptedOperations.forEach((op, index) => {
      logs.push(`  Path #${index + 1}: ${op.path} (${op.docType})`);
    });
    
    const hasWorkoutExercise = attemptedOperations.some(op => op.docType === 'WorkoutExercise');
    const hasSetLog = attemptedOperations.some(op => op.docType === 'SetLog');
    
    logs.push(`Included WorkoutExercise updates: ${hasWorkoutExercise}`);
    logs.push(`Included SetLog updates: ${hasSetLog}`);
    
    console.error(logs.join('\n'));
    setDiagnosticLogs(prev => [...prev, ...logs]);
  };

  const getDirtyOps = () => {
    const ops: any[] = [];

    // 1. Check WorkoutExercise
    const isExDirty = (nextSessionAdjustment || null) !== (exercise.nextSessionAdjustment || null) ||
                      (substitutionReason || null) !== (exercise.substitutionReason || null);

    if (isExDirty) {
      const exerciseRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.workoutExerciseId);
      const changedKeys: string[] = [];
      if ((nextSessionAdjustment || null) !== (exercise.nextSessionAdjustment || null)) changedKeys.push('nextSessionAdjustment');
      if ((substitutionReason || null) !== (exercise.substitutionReason || null)) changedKeys.push('substitutionReason');

      ops.push({
        docType: 'WorkoutExercise',
        path: exerciseRef.path,
        ref: exerciseRef,
        payload: {
          nextSessionAdjustment: nextSessionAdjustment || null,
          substitutionReason: substitutionReason || null
        },
        changedKeys,
        restoredFromBackup: restoredFromBackup.current
      });
    }

    // 2. Check SetLogs
    for (const s of sets) {
      const originalSet = initialSets.find(is => is.setId === s.setId);
      
      let isDirty = false;
      const changedKeys: string[] = [];
      const setPayload: any = {
        setId: s.setId,
        setNumber: s.setNumber,
        updatedAt: serverTimestamp()
      };

      if (!originalSet) {
        // Brand new set, write all fields
        isDirty = true;
        changedKeys.push('new_set');
        
        setPayload.completionStatus = s.completionStatus;
        setPayload.actualLoadValue = s.actualLoadValue !== null ? Number(s.actualLoadValue) : null;
        setPayload.actualLoadUnit = s.actualLoadUnit || null;
        setPayload.actualLoadType = s.actualLoadType || null;
        setPayload.actualReps = s.actualReps !== null ? Number(s.actualReps) : null;
        setPayload.actualDurationSec = s.actualDurationSec !== null ? Number(s.actualDurationSec) : null;
        setPayload.actualRPE = s.actualRPE !== null ? Number(s.actualRPE) : null;
        setPayload.notes = s.notes || '';
        setPayload.substitutionNotes = s.substitutionNotes || '';
        setPayload.completedAt = s.completionStatus === CompletionStatus.Completed ? serverTimestamp() : null;
      } else {
        // Check completionStatus
        if (s.completionStatus !== originalSet.completionStatus) {
          isDirty = true;
          changedKeys.push('completionStatus');
          setPayload.completionStatus = s.completionStatus;
          
          if (s.completionStatus === CompletionStatus.Completed) {
            if (originalSet.completionStatus === CompletionStatus.Completed && originalSet.completedAt) {
              setPayload.completedAt = originalSet.completedAt;
            } else {
              setPayload.completedAt = serverTimestamp();
            }
          } else {
            setPayload.completedAt = null;
          }
        }

        // Only include fields that actually differ from originalSet to achieve precise dirty writes
        const sLoad = s.actualLoadValue !== null ? Number(s.actualLoadValue) : null;
        const oLoad = originalSet.actualLoadValue !== null ? Number(originalSet.actualLoadValue) : null;
        if (sLoad !== oLoad) {
          isDirty = true;
          changedKeys.push('actualLoadValue');
          setPayload.actualLoadValue = sLoad;
        }

        const sLoadUnit = s.actualLoadUnit || null;
        const oLoadUnit = originalSet.actualLoadUnit || null;
        if (sLoadUnit !== oLoadUnit) {
          isDirty = true;
          changedKeys.push('actualLoadUnit');
          setPayload.actualLoadUnit = sLoadUnit;
        }

        const sLoadType = s.actualLoadType || null;
        const oLoadType = originalSet.actualLoadType || null;
        if (sLoadType !== oLoadType) {
          isDirty = true;
          changedKeys.push('actualLoadType');
          setPayload.actualLoadType = sLoadType;
        }

        const sReps = s.actualReps !== null ? Number(s.actualReps) : null;
        const oReps = originalSet.actualReps !== null ? Number(originalSet.actualReps) : null;
        if (sReps !== oReps) {
          isDirty = true;
          changedKeys.push('actualReps');
          setPayload.actualReps = sReps;
        }

        const sDur = s.actualDurationSec !== null ? Number(s.actualDurationSec) : null;
        const oDur = originalSet.actualDurationSec !== null ? Number(originalSet.actualDurationSec) : null;
        if (sDur !== oDur) {
          isDirty = true;
          changedKeys.push('actualDurationSec');
          setPayload.actualDurationSec = sDur;
        }

        const sRPE = s.actualRPE !== null ? Number(s.actualRPE) : null;
        const oRPE = originalSet.actualRPE !== null ? Number(originalSet.actualRPE) : null;
        if (sRPE !== oRPE) {
          isDirty = true;
          changedKeys.push('actualRPE');
          setPayload.actualRPE = sRPE;
        }

        const sNotes = s.notes || '';
        const oNotes = originalSet.notes || '';
        if (sNotes !== oNotes) {
          isDirty = true;
          changedKeys.push('notes');
          setPayload.notes = sNotes;
        }

        const sSubNotes = s.substitutionNotes || '';
        const oSubNotes = originalSet.substitutionNotes || '';
        if (sSubNotes !== oSubNotes) {
          isDirty = true;
          changedKeys.push('substitutionNotes');
          setPayload.substitutionNotes = sSubNotes;
        }
      }

      if (isDirty) {
        const setRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.workoutExerciseId, 'sets', s.setId);
        
        ops.push({
          docType: 'SetLog',
          path: setRef.path,
          ref: setRef,
          payload: setPayload,
          changedKeys,
          completionStatus: s.completionStatus,
          restoredFromBackup: restoredFromBackup.current
        });
      }
    }

    return ops;
  };

  // Development-only diagnostic save tester
  const runDiagnosticTest = async (testKey: string) => {
    setDiagnosticLogs([]);
    setErrorMessage(null);
    setSaveStatus('saving');
    setIsSaving(true);

    const attemptedOps: any[] = [];
    const batch = writeBatch(db);

    try {
      if (testKey === 'set_1' || testKey === 'set_2' || testKey === 'set_3') {
        const index = testKey === 'set_1' ? 0 : testKey === 'set_2' ? 1 : 2;
        if (sets.length <= index) {
          throw new Error(`Cannot run test ${testKey}: set does not exist at index ${index}.`);
        }

        const s = sets[index];
        const originalSet = initialSets.find(is => is.setId === s.setId);
        const setRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.workoutExerciseId, 'sets', s.setId);

        const setPayload: any = {
          setId: s.setId,
          setNumber: s.setNumber,
          completionStatus: s.completionStatus,
          actualLoadValue: s.actualLoadValue !== null ? Number(s.actualLoadValue) : null,
          actualLoadUnit: s.actualLoadUnit || null,
          actualLoadType: s.actualLoadType || null,
          actualReps: s.actualReps !== null ? Number(s.actualReps) : null,
          actualDurationSec: s.actualDurationSec !== null ? Number(s.actualDurationSec) : null,
          actualRPE: s.actualRPE !== null ? Number(s.actualRPE) : null,
          notes: s.notes || '',
          substitutionNotes: s.substitutionNotes || '',
          updatedAt: serverTimestamp()
        };

        if (s.completionStatus === CompletionStatus.Completed) {
          if (originalSet && originalSet.completionStatus === CompletionStatus.Completed && originalSet.completedAt) {
            setPayload.completedAt = originalSet.completedAt;
          } else {
            setPayload.completedAt = serverTimestamp();
          }
        } else {
          setPayload.completedAt = null;
        }

        const opLog = {
          type: 'set' as const,
          path: setRef.path,
          payload: setPayload,
          docType: 'SetLog' as const
        };
        attemptedOps.push(opLog);

        logDiagnosticInfo(`Set ${index + 1} Only Test`, [opLog]);
        
        batch.set(setRef, setPayload, { merge: true });
        await batch.commit();

        setSaveStatus('saved');
        setDiagnosticLogs(prev => [...prev, `✓ Set ${index + 1} Only Save Succeeded!`]);
        onSaveSuccess(exercise, sets);
      }
      else if (testKey === 'workout_exercise_only') {
        const exerciseRef = doc(db, 'users', userId, 'workouts', workoutId, 'exercises', exercise.workoutExerciseId);
        const exUpdatePayload: any = {
          nextSessionAdjustment: nextSessionAdjustment || null,
          substitutionReason: substitutionReason || null
        };

        const opLog = {
          type: 'update' as const,
          path: exerciseRef.path,
          payload: exUpdatePayload,
          docType: 'WorkoutExercise' as const
        };
        attemptedOps.push(opLog);

        logDiagnosticInfo("WorkoutExercise Only Test", [opLog]);

        batch.update(exerciseRef, exUpdatePayload);
        await batch.commit();

        setSaveStatus('saved');
        setDiagnosticLogs(prev => [...prev, "✓ WorkoutExercise Only Update Succeeded!"]);
        const updatedExerciseRecord: WorkoutExercise = {
          ...exercise,
          nextSessionAdjustment: nextSessionAdjustment || null,
          substitutionReason: substitutionReason || null
        };
        onSaveSuccess(updatedExerciseRecord, sets);
      }
      else if (testKey === 'dirty_sets_only') {
        const dirtyOps = getDirtyOps().filter(op => op.docType === 'SetLog');
        if (dirtyOps.length === 0) {
          throw new Error("No sets are dirty/changed. Please edit a set to make it dirty before testing.");
        }

        const logOps = dirtyOps.map(op => ({
          type: 'set' as const,
          path: op.path,
          payload: op.payload,
          docType: 'SetLog' as const
        }));

        logDiagnosticInfo("Dirty Sets Only Test", logOps);

        for (const op of dirtyOps) {
          batch.set(op.ref, op.payload, { merge: true });
          attemptedOps.push({
            type: 'set',
            path: op.path,
            payload: op.payload,
            docType: 'SetLog'
          });
        }

        await batch.commit();

        setSaveStatus('saved');
        setDiagnosticLogs(prev => [...prev, "✓ Dirty Sets Only Save Succeeded!"]);
        onSaveSuccess(exercise, sets);
      }
      else if (testKey === 'full_dirty_batch') {
        const dirtyOps = getDirtyOps();
        if (dirtyOps.length === 0) {
          throw new Error("No elements are dirty/changed. Please edit something before testing.");
        }

        const logOps = dirtyOps.map(op => ({
          type: (op.docType === 'WorkoutExercise' ? 'update' : 'set') as 'update' | 'set',
          path: op.path,
          payload: op.payload,
          docType: op.docType
        }));

        logDiagnosticInfo("Full Dirty Batch Test", logOps);

        for (const op of dirtyOps) {
          if (op.docType === 'WorkoutExercise') {
            batch.update(op.ref, op.payload);
            attemptedOps.push({
              type: 'update',
              path: op.path,
              payload: op.payload,
              docType: 'WorkoutExercise'
            });
          } else {
            batch.set(op.ref, op.payload, { merge: true });
            attemptedOps.push({
              type: 'set',
              path: op.path,
              payload: op.payload,
              docType: 'SetLog'
            });
          }
        }

        await batch.commit();

        setSaveStatus('saved');
        setDiagnosticLogs(prev => [...prev, "✓ Full Dirty Batch Save Succeeded!"]);
        
        const updatedExerciseRecord: WorkoutExercise = {
          ...exercise,
          nextSessionAdjustment: nextSessionAdjustment || null,
          substitutionReason: substitutionReason || null
        };
        onSaveSuccess(updatedExerciseRecord, sets);
      }
    } catch (err: any) {
      handleDiagnosticError(err, attemptedOps.length > 0 ? attemptedOps : getDirtyOps().map(op => ({
        type: (op.docType === 'WorkoutExercise' ? 'update' : 'set') as 'update' | 'set',
        path: op.path,
        docType: op.docType
      })));
      setSaveStatus('error');
      
      const isPermissionDenied = err.code === 'permission-denied' || (err.message && err.message.toLowerCase().includes('permission'));
      if (isPermissionDenied) {
        setErrorMessage(`Firestore Write Rejected: Permission Denied. Exact paths: ${JSON.stringify(attemptedOps.map(o => o.path))}`);
      } else {
        setErrorMessage(`Diagnostic Save Failed: ${err.message || String(err)}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Perform Firestore batch write
  const handleSave = async () => {
    if (!validateInputs()) {
      setErrorMessage('Please resolve the validation errors listed below.');
      return;
    }

    setIsSaving(true);
    setSaveStatus('saving');
    setErrorMessage(null);

    const storageKey = `offline_edit_backup_${workoutId}_${exercise.workoutExerciseId}`;
    try {
      const serializedSets = sets.map(s => ({
        setId: s.setId,
        setNumber: s.setNumber,
        completionStatus: s.completionStatus,
        actualLoadValue: s.actualLoadValue,
        actualLoadUnit: s.actualLoadUnit,
        actualLoadType: s.actualLoadType,
        actualReps: s.actualReps,
        actualDurationSec: s.actualDurationSec,
        actualRPE: s.actualRPE,
        notes: s.notes || '',
        substitutionNotes: s.substitutionNotes || ''
      }));

      localStorage.setItem(storageKey, JSON.stringify({
        sets: serializedSets,
        nextSessionAdjustment,
        substitutionReason
      }));
    } catch (e) {
      console.warn("Durable storage write failed:", e);
    }

    const dirtyOps = getDirtyOps();

    if (dirtyOps.length === 0) {
      setSaveStatus('saved');
      setIsSaving(false);
      localStorage.removeItem(storageKey);
      onClose();
      return;
    }

    try {
      const batch = writeBatch(db);

      for (const op of dirtyOps) {
        if (op.docType === 'WorkoutExercise') {
          batch.update(op.ref, op.payload);
        } else if (op.docType === 'SetLog') {
          batch.set(op.ref, op.payload, { merge: true });
        }
      }

      const logOps = dirtyOps.map(op => ({
        type: (op.docType === 'WorkoutExercise' ? 'update' : 'set') as 'update' | 'set',
        path: op.path,
        payload: op.payload,
        docType: op.docType
      }));

      logDiagnosticInfo("Normal Combined Batch Save", logOps);

      const savePromise = batch.commit();

      let resolved = false;
      let rejected = false;

      const actualSavePromise = savePromise.then(() => {
        resolved = true;
        setSaveStatus('saved');
        setIsSaving(false);
        
        localStorage.removeItem(storageKey);
        
        const updatedExerciseRecord: WorkoutExercise = {
          ...exercise,
          nextSessionAdjustment: nextSessionAdjustment || null,
          substitutionReason: substitutionReason || null
        };
        onSaveSuccess(updatedExerciseRecord, sets);
        onClose();
        return 'success';
      }).catch((err: any) => {
        rejected = true;
        setIsSaving(false);
        setSaveStatus('error');
        
        const isPermissionDenied = err.code === 'permission-denied' || (err.message && err.message.toLowerCase().includes('permission'));
        if (isPermissionDenied) {
          setErrorMessage(`Firestore Write Rejected: Missing or insufficient permissions. Exact paths: ${JSON.stringify(dirtyOps.map(o => o.path))}`);
        } else {
          setErrorMessage(`Firestore Write Rejected: ${err.message || String(err)}`);
        }
        
        handleDiagnosticError(err, logOps);
        throw err;
      });

      const timeoutPromise = new Promise((resolve) => {
        setTimeout(() => {
          resolve('timeout');
        }, 1200);
      });

      const result = await Promise.race([actualSavePromise, timeoutPromise]);

      if (result === 'timeout') {
        if (!resolved && !rejected) {
          setSaveStatus('offline_pending');
          setIsSaving(false);
          const updatedExerciseRecord: WorkoutExercise = {
            ...exercise,
            nextSessionAdjustment: nextSessionAdjustment || null,
            substitutionReason: substitutionReason || null
          };
          onSaveSuccess(updatedExerciseRecord, sets);
          onClose();
        }
      }

    } catch (err: any) {
      // Handled in promise chain or error block
    }
  };

  const handleCloseRequest = () => {
    if (hasUnsavedChanges && saveStatus !== 'saved' && saveStatus !== 'offline_pending') {
      const confirmDiscard = window.confirm("You have unsaved changes. Are you sure you want to discard them?");
      if (!confirmDiscard) return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div 
        id="exercise-edit-modal-content"
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-2xl shadow-xl flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400 font-mono">
              Exercise Editor
            </span>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
              {exercise.exerciseNameSnapshot}
            </h2>
          </div>
          <button 
            onClick={handleCloseRequest}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Status Message */}
          {errorMessage && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-xl flex items-start gap-2 text-xs text-red-800 dark:text-red-400">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {pendingBackup && (
            <div className="p-4 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl space-y-3">
              <div className="flex items-start gap-2 text-xs text-zinc-800 dark:text-zinc-200">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
                <div>
                  <p className="font-bold">Unsaved Backup Found</p>
                  <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">We found unsaved edits from a previous session for this exercise.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    // Overlay only the backed-up editable values onto the latest initialSets
                    const restoredSets = initialSets.map(liveSet => {
                      const backedSet = pendingBackup.sets.find((b: any) => b.setId === liveSet.setId);
                      if (backedSet) {
                        return {
                          ...liveSet,
                          completionStatus: backedSet.completionStatus,
                          actualLoadValue: backedSet.actualLoadValue,
                          actualLoadUnit: backedSet.actualLoadUnit,
                          actualLoadType: backedSet.actualLoadType,
                          actualReps: backedSet.actualReps,
                          actualDurationSec: backedSet.actualDurationSec,
                          actualRPE: backedSet.actualRPE,
                          notes: backedSet.notes,
                          substitutionNotes: backedSet.substitutionNotes,
                        };
                      }
                      return liveSet;
                    });

                    // Keep any newly added sets from backup that are not in initialSets
                    const extraBackupSets = pendingBackup.sets.filter((b: any) => !initialSets.some(liveSet => liveSet.setId === b.setId));
                    const finalSets = [...restoredSets, ...extraBackupSets];

                    setSets(finalSets);
                    setNextSessionAdjustment(pendingBackup.nextSessionAdjustment || '');
                    setSubstitutionReason(pendingBackup.substitutionReason || '');
                    setPendingBackup(null);
                    setSaveStatus('idle');
                    setHasUnsavedChanges(true);
                    restoredFromBackup.current = true;
                  }}
                  className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors"
                >
                  Restore edits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const storageKey = `offline_edit_backup_${workoutId}_${exercise.workoutExerciseId}`;
                    localStorage.removeItem(storageKey);
                    setPendingBackup(null);
                  }}
                  className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-700 dark:hover:bg-zinc-650 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-bold transition-colors"
                >
                  Discard backup
                </button>
              </div>
            </div>
          )}

          {/* Firestore Diagnostic Tools (Development Only) */}
          <div className="p-4 bg-zinc-50 dark:bg-zinc-950 border border-zinc-250 dark:border-zinc-800 rounded-xl space-y-3">
            <button
              type="button"
              onClick={() => setShowDiagnosticsConsole(!showDiagnosticsConsole)}
              className="flex items-center justify-between w-full text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Firestore Diagnostic Tools</span>
              </span>
              <span className="text-[10px] text-zinc-400 font-mono font-normal">
                {showDiagnosticsConsole ? '[ Hide ]' : '[ Show ]'}
              </span>
            </button>

            {showDiagnosticsConsole && (
              <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <p className="text-[10px] text-zinc-500">
                  Select a test save method to execute individual operations and inspect logs below.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('set_1')}
                    className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    Set 1 Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('set_2')}
                    className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    Set 2 Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('set_3')}
                    className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    Set 3 Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('dirty_sets_only')}
                    className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    Dirty Sets Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('workout_exercise_only')}
                    className="py-1.5 px-3 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    WorkoutExercise Only
                  </button>
                  <button
                    type="button"
                    onClick={() => runDiagnosticTest('full_dirty_batch')}
                    className="py-1.5 px-3 bg-zinc-950 hover:bg-zinc-900 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-100 text-zinc-50 rounded-lg text-[10px] font-bold transition-colors font-mono"
                  >
                    Full Dirty Batch
                  </button>
                </div>

                {diagnosticLogs.length > 0 && (
                  <div className="space-y-1">
                    <span className="block text-[9px] font-bold text-zinc-400 font-mono">CONSOLE LOGS:</span>
                    <div className="p-3 bg-zinc-900 text-zinc-200 font-mono text-[10px] rounded-lg overflow-x-auto max-h-[150px] space-y-1 border border-zinc-800">
                      {diagnosticLogs.map((log, idx) => {
                        let colorClass = 'text-zinc-300';
                        if (log.startsWith('✓')) colorClass = 'text-emerald-400 font-bold';
                        else if (log.startsWith('!!!') || log.includes('Failed')) colorClass = 'text-red-400 font-bold';
                        else if (log.startsWith('===')) colorClass = 'text-blue-400 font-bold';
                        return (
                          <div key={idx} className={colorClass}>
                            {log}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {hasUnsavedChanges && saveStatus !== 'saving' && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-900/20 rounded-xl text-[11px] font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              <span>You have unsaved changes. Tap Save Changes below to apply.</span>
            </div>
          )}

          {/* Next Session Adjustment */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-zinc-50 dark:bg-zinc-950 p-4 rounded-xl border border-zinc-200/50 dark:border-zinc-850">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Next Session Adjustment
              </label>
              <select
                value={nextSessionAdjustment || ''}
                onChange={(e) => setNextSessionAdjustment(e.target.value)}
                className="w-full text-xs font-semibold p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:ring-1 focus:ring-zinc-950"
              >
                <option value="">-- No Selection --</option>
                <option value="Increase">Increase</option>
                <option value="Keep Same">Keep Same</option>
                <option value="Decrease">Decrease</option>
                <option value="Technique Focus">Technique Focus</option>
                <option value="Pain / Caution">Pain / Caution</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                Substitution Reason (if substituted)
              </label>
              <input
                type="text"
                placeholder="e.g. equipment unavailable"
                value={substitutionReason}
                onChange={(e) => setSubstitutionReason(e.target.value)}
                className="w-full text-xs p-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:ring-1 focus:ring-zinc-950"
              />
              {validationErrors.substitutionReason && (
                <span className="text-[10px] text-red-500 font-mono block">{validationErrors.substitutionReason}</span>
              )}
            </div>

            {exercise.substitutedFromExerciseId && (
              <div className="md:col-span-2 text-[10px] font-mono font-bold text-zinc-500 flex items-center gap-1 mt-1">
                <span>Substituted from Canonical ID:</span>
                <span className="bg-zinc-200 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-700 dark:text-zinc-300">
                  {exercise.substitutedFromExerciseId}
                </span>
              </div>
            )}
          </div>

          {/* Sets Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-1 border-b border-zinc-150 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Set & Round Logs ({sets.length})
              </h3>
              <button
                type="button"
                onClick={handleAddSet}
                className="py-1 px-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-800 dark:text-zinc-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors border border-zinc-200/60 dark:border-zinc-750"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Set</span>
              </button>
            </div>

            <div className="space-y-4">
              {sets.map((s, idx) => {
                const showLoadFields = !isDurationBased || s.actualLoadValue !== null || s.actualReps !== null;
                const showDurationFields = isDurationBased || s.actualDurationSec !== null;
                const isCompleted = s.completionStatus === CompletionStatus.Completed;
                const isSkipped = s.completionStatus === CompletionStatus.Skipped;

                return (
                  <div 
                    key={s.setId}
                    className={`p-4 rounded-xl border space-y-3.5 transition-all ${
                      isCompleted 
                        ? 'bg-zinc-50/50 border-zinc-200/60 dark:bg-zinc-950/10 dark:border-zinc-800/60' 
                        : isSkipped
                        ? 'bg-zinc-100/30 border-dashed border-zinc-200 dark:bg-zinc-950/5 dark:border-zinc-800'
                        : 'bg-white border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800'
                    }`}
                  >
                    {/* Set Row Header */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                          {exercise.blockType === 'Superset' ? 'Round' : 'Set'} {s.setNumber}
                        </span>
                        
                        <span className="text-[10px] text-zinc-400 font-mono">
                          ID: {s.setId}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={s.completionStatus}
                          onChange={(e) => handleFieldChange(s.setId, 'completionStatus', e.target.value as CompletionStatus)}
                          className="text-xs font-bold p-1 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:ring-1 focus:ring-zinc-950"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Completed">Completed</option>
                          <option value="Skipped">Skipped</option>
                        </select>


                        <button
                          type="button"
                          onClick={() => handleResetSet(s.setId)}
                          title="Reset performance inputs to blank"
                          className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
 
                    {/* Numeric actual performance fields */}
                    {!isSkipped && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {showLoadFields && (
                          <div className="space-y-1">
                            <label className="block text-[10px] font-bold text-zinc-500">
                              Load Value
                            </label>
                            <input
                              type="number"
                              step="any"
                              disabled={isSaving}
                              placeholder="Load"
                              value={getFieldDisplayValue(s, 'actualLoadValue')}
                              onChange={(e) => handleFieldChange(s.setId, 'actualLoadValue', e.target.value !== '' ? Number(e.target.value) : null)}
                              className={`w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border rounded-lg disabled:opacity-50 focus:ring-1 focus:ring-zinc-950 outline-none transition-colors ${
                                isFieldInherited(s, 'actualLoadValue')
                                  ? 'border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700/80'
                                  : 'border-zinc-200 text-zinc-900 dark:border-zinc-800'
                              }`}
                            />
                            {validationErrors[`${s.setId}_loadValue`] && (
                              <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_loadValue`]}</span>
                            )}
                          </div>
                        )}
 
                        {showLoadFields && (
                          <div className="space-y-1">
                            <label className="block text-[10px] font-bold text-zinc-500">
                              Load Unit
                            </label>
                            <select
                              disabled={isSaving}
                              value={getFieldDisplayValue(s, 'actualLoadUnit')}
                              onChange={(e) => handleFieldChange(s.setId, 'actualLoadUnit', e.target.value || null)}
                              className={`w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border rounded-lg disabled:opacity-50 focus:ring-1 focus:ring-zinc-950 outline-none transition-colors ${
                                isFieldInherited(s, 'actualLoadUnit')
                                  ? 'border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700/80'
                                  : 'border-zinc-200 text-zinc-900 dark:border-zinc-800'
                              }`}
                            >
                              <option value="">--</option>
                              <option value="lb">lb</option>
                              <option value="kg">kg</option>
                            </select>
                            {validationErrors[`${s.setId}_loadUnit`] && (
                              <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_loadUnit`]}</span>
                            )}
                          </div>
                        )}
 
                        {showLoadFields && (
                          <div className="space-y-1">
                            <label className="block text-[10px] font-bold text-zinc-500">
                              Actual Reps
                            </label>
                            <input
                              type="number"
                              disabled={isSaving}
                              placeholder="Reps"
                              value={getFieldDisplayValue(s, 'actualReps')}
                              onChange={(e) => handleFieldChange(s.setId, 'actualReps', e.target.value !== '' ? Number(e.target.value) : null)}
                              className={`w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border rounded-lg disabled:opacity-50 focus:ring-1 focus:ring-zinc-950 outline-none transition-colors ${
                                isFieldInherited(s, 'actualReps')
                                  ? 'border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700/80'
                                  : 'border-zinc-200 text-zinc-900 dark:border-zinc-800'
                              }`}
                            />
                            {validationErrors[`${s.setId}_reps`] && (
                              <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_reps`]}</span>
                            )}
                          </div>
                        )}
 
                        {showDurationFields && (
                          <div className="space-y-1 col-span-1">
                            <label className="block text-[10px] font-bold text-zinc-500">
                              Duration (sec)
                            </label>
                            <input
                              type="number"
                              disabled={isSaving}
                              placeholder="Sec"
                              value={getFieldDisplayValue(s, 'actualDurationSec')}
                              onChange={(e) => handleFieldChange(s.setId, 'actualDurationSec', e.target.value !== '' ? Number(e.target.value) : null)}
                              className={`w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border rounded-lg disabled:opacity-50 focus:ring-1 focus:ring-zinc-950 outline-none transition-colors ${
                                isFieldInherited(s, 'actualDurationSec')
                                  ? 'border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700/80'
                                  : 'border-zinc-200 text-zinc-900 dark:border-zinc-800'
                              }`}
                            />
                            {validationErrors[`${s.setId}_duration`] && (
                              <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_duration`]}</span>
                            )}
                          </div>
                        )}
 
                        <div className="space-y-1">
                          <label className="block text-[10px] font-bold text-zinc-500">
                            Actual RPE
                          </label>
                          <select
                            disabled={isSaving}
                            value={getFieldDisplayValue(s, 'actualRPE')}
                            onChange={(e) => handleFieldChange(s.setId, 'actualRPE', e.target.value !== '' ? Number(e.target.value) : null)}
                            className={`w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border rounded-lg disabled:opacity-50 focus:ring-1 focus:ring-zinc-950 outline-none transition-colors ${
                              isFieldInherited(s, 'actualRPE')
                                ? 'border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700/80'
                                : 'border-zinc-200 text-zinc-900 dark:border-zinc-800'
                            }`}
                          >
                            <option value="">--</option>
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                          {validationErrors[`${s.setId}_rpe`] && (
                            <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_rpe`]}</span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Text notes & Substitution notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-zinc-500">
                          Set Logs Note
                        </label>
                        <input
                          type="text"
                          placeholder="How did this set feel?"
                          value={s.notes || ''}
                          onChange={(e) => handleFieldChange(s.setId, 'notes', e.target.value)}
                          className="w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border border-zinc-250 dark:border-zinc-800 rounded-lg focus:ring-1 focus:ring-zinc-950"
                        />
                        {validationErrors[`${s.setId}_notes`] && (
                          <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_notes`]}</span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-zinc-500">
                          Substitution Notes
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. used dumbbells instead"
                          value={s.substitutionNotes || ''}
                          onChange={(e) => handleFieldChange(s.setId, 'substitutionNotes', e.target.value)}
                          className="w-full text-xs p-1.5 bg-white dark:bg-zinc-950 border border-zinc-250 dark:border-zinc-800 rounded-lg focus:ring-1 focus:ring-zinc-950"
                        />
                        {validationErrors[`${s.setId}_subNotes`] && (
                          <span className="text-[9px] text-red-500 font-mono block">{validationErrors[`${s.setId}_subNotes`]}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 flex-wrap bg-zinc-50 dark:bg-zinc-950 rounded-b-2xl">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider">
            {saveStatus === 'saving' && (
              <span className="text-zinc-500 flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Saving to Cloud...</span>
              </span>
            )}
            {saveStatus === 'offline_pending' && (
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/20 px-2 py-1 rounded-lg">
                <WifiOff className="w-3.5 h-3.5 animate-bounce" />
                <span>Offline — Sync Pending</span>
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-1 rounded-lg">
                <Check className="w-3.5 h-3.5" />
                <span>Saved Successfully</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCloseRequest}
              className="py-2.5 px-4 bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-250 dark:border-zinc-800 rounded-xl font-bold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              id="btn-save-exercise-edits"
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className={`py-2.5 px-5 rounded-xl font-bold text-xs shadow-sm flex items-center gap-1.5 transition-all focus:ring-2 focus:ring-zinc-950 active:scale-95 ${
                isSaving 
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed'
                  : 'bg-zinc-950 text-zinc-50 hover:bg-zinc-900 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200'
              }`}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
