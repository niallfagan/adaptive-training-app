/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  timezone: string;
  preferredUnits: 'lb' | 'kg' | 'mixed';
  schemaVersion: string;
  createdAt: any; // Firestore Timestamp
  updatedAt: any; // Firestore Timestamp
}

export type ExerciseCategory =
  | 'Strength'
  | 'Conditioning'
  | 'Warm-Up'
  | 'Mobility'
  | 'Stretch'
  | 'Prehab'
  | 'Recovery';

export interface Exercise {
  exerciseId: string;
  exerciseName: string;
  exerciseCategory: ExerciseCategory;
  movementPattern: string;
  exercisePurpose: string;
  unilateral: boolean;
  requiredEquipmentIds: string[];
  active: boolean;
  catalogVersion: string;

  // Optional runtime enrichment. Omitted when no trusted value exists.
  defaultRepRange?: string;
  fatigueCost?: string;
  progressionType?: string;
  defaultLoadUnit?: string;
  defaultLoadType?: string;
  techniqueCues?: string[];
  programmingIntent?: string;
  notes?: string;

  createdAt?: any;
  updatedAt?: any;
}

export type ExerciseAliasType =
  | 'Exact Alias'
  | 'Legacy Name'
  | 'Abbreviation'
  | 'Common Name'
  | 'Search Term';

export interface ExerciseAlias {
  aliasId: string;
  aliasText: string;
  normalizedAlias: string;
  aliasType: ExerciseAliasType;
  targetExerciseId: string;
  targetCanonicalName: string;
  autoResolve: boolean;
  active: boolean;
  catalogVersion: string;
  source?: string;
  notes?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface CatalogState {
  exerciseCatalogVersion: string;
  equipmentCatalogVersion: string;
  aliasCatalogVersion: string;
  migrationId: string;
  releaseChecksum: string;
  activeExerciseCount: number;
  equipmentCount: number;
  aliasRecordCount: number;
  releasedAt: any;
  releasedBy: string;
}

export interface ExerciseAlternative {
  alternativeId: string; // Document ID
  exerciseId: string; // Original exercise canonical ID (e.g. EX0001)
  alternativeExerciseId: string; // Canonical alternative ID (e.g. EX0002)
  alternativeReason: string;
  priority: number; // Lower is preferred alternative
  notes: string;
  active: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export enum StressLevel {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High'
}

export enum EnergyLevel {
  Low = 'Low',
  Medium = 'Medium',
  High = 'High'
}

export enum LegFreshness {
  Fresh = 'Fresh',
  Neutral = 'Neutral',
  Heavy = 'Heavy',
  VeryHeavy = 'Very Heavy'
}

export enum SorenessLevel {
  None = 'None',
  Mild = 'Mild',
  Moderate = 'Moderate',
  Severe = 'Severe'
}

export enum RideLoad {
  None = 'None',
  Easy = 'Easy',
  Moderate = 'Moderate',
  Hard = 'Hard'
}

export interface ReadinessRecord {
  readinessId: string; // YYYY-MM-DD local date
  date: string; // YYYY-MM-DD
  sleepHours: number; // default 6.5
  stress: StressLevel;
  energy: EnergyLevel;
  legFreshness: LegFreshness;
  otherSoreness: SorenessLevel;
  rideLoadYesterday: RideLoad;
  timeAvailableMin: number; // default 55
  trainingLocationId?: string | null;
  trainingLocationNameSnapshot?: string | null;
  notes: string;
  createdAt: any;
  updatedAt: any;
}

export enum WorkoutType {
  Strength = 'Strength',
  Bike = 'Bike',
  Mobility = 'Mobility',
  Recovery = 'Recovery',
  Other = 'Other'
}

export enum WorkoutStatus {
  Planned = 'Planned',
  InProgress = 'In Progress',
  Completed = 'Completed',
  Cancelled = 'Cancelled'
}

export interface WorkoutRecord {
  workoutId: string; // Document ID
  workoutName: string;
  workoutDate: string; // YYYY-MM-DD
  workoutType: WorkoutType;
  workoutStatus: WorkoutStatus;
  startedAt: any | null;
  completedAt: any | null;
  readinessId: string | null; // linked daily readiness
  trainingLocationId?: string | null;
  trainingLocationNameSnapshot?: string | null;
  equipmentIdsSnapshot?: string[];
  loadCapabilitiesSnapshot?: TrainingLocationLoadCapabilities | null;
  sessionRPE: number | null; // 1-10 rating on completion
  howFeltPainIssues: string; // combined post-session feedback
  workoutNotes: string; // user adjustments notes
  coachSummary: string; // GPT coach high level context
  warmupPlan?: string | null; // read-only workout-level warm-up prescriptions
  cooldownPlan?: string | null; // read-only workout-level cooldown prescriptions
  source: 'Custom GPT' | 'Manual' | 'Imported' | 'Other';
  schemaVersion: string;
  planVersion?: number;
  createdAt: any;
  updatedAt: any;
}

export enum BlockType {
  Straight = 'Straight',
  Superset = 'Superset',
  Circuit = 'Circuit'
}


export type ClockOwnerProtocolType =
  | 'RepeatingInterval'
  | 'WorkRecovery'
  | 'AMRAP'
  | 'ForTime';

export type WorkoutProtocolType =
  | ClockOwnerProtocolType
  | 'FixedRounds'
  | 'Ladder'
  | 'Chipper';

export interface ProtocolUnit {
  unitId: string;
  order: number;
  exerciseRef: string;
  prescription: string;
  reps?: string | null;
  durationSec?: number | null;
}

export interface ProtocolSegment {
  segmentId: string;
  order: number;
  segmentType: 'Work' | 'Recovery' | 'Round' | 'Movement';
  durationSec?: number | null;
  target?: string | null;
  unitRefs?: string[];
}

export type WorkoutProtocol =
  | {
      type: 'RepeatingInterval';
      intervalCount: number;
      intervalDurationSec: number;
      units: ProtocolUnit[];
    }
  | {
      type: 'WorkRecovery';
      rounds: number;
      workDurationSec: number;
      recoveryDurationSec: number;
      units: ProtocolUnit[];
      segments: ProtocolSegment[];
    }
  | {
      type: 'AMRAP';
      durationSec: number;
      units: ProtocolUnit[];
    }
  | {
      type: 'ForTime';
      target: string;
      timeCapSec?: number | null;
      units: ProtocolUnit[];
    }
  | {
      type: 'FixedRounds';
      rounds: number;
      units: ProtocolUnit[];
    }
  | {
      type: 'Ladder';
      rounds: number;
      progression: string;
      units: ProtocolUnit[];
    }
  | {
      type: 'Chipper';
      units: ProtocolUnit[];
    };

export type WorkoutSetMethod =
  | {
      type: 'Cluster';
      clusters: number;
      repsPerCluster: number;
      intraClusterRestSec: number;
    }
  | {
      type: 'RestPause';
      activationReps: string;
      miniSets: number;
      restPauseRestSec: number;
    };

export interface WorkoutExercise {
  workoutExerciseId: string; // Document ID
  exerciseId: string; // references canonical EXxxxx ID
  exerciseNameSnapshot: string; // captures display name at creation
  exerciseOrder: number; // overall sequence

  // Prescription targets
  targetSets: number;
  targetReps: string; // exact text (e.g., "8", "6-10", "30-60 sec")
  targetDurationSec: number | null;
  recommendedRestSec: number | null; // displayed as static "Rest: XX sec"
  restBetweenExercisesSec?: number | null;
  restBetweenRoundsSec?: number | null;
  restAfterExerciseSec?: number | null;
  targetLoadValue: number;
  targetLoadUnit: string;
  targetLoadType: string;
  targetRPE: number | null;

  // Structured coaching guidance
  coachingCues: string; // GPT-authored technique and execution cues, read-only in UI
  exerciseNotes: string; // user-authored notes, editable only while In Progress
  protocol?: WorkoutProtocol | null;
  setMethod?: WorkoutSetMethod | null;

  // Grouping metadata
  blockLabel: string; // e.g. "A", "B", "C"
  blockType: BlockType;
  blockOrder: number;
  exerciseOrderInBlock: number;

  // Progression & substitutes
  nextSessionAdjustment: 'Increase' | 'Keep Same' | 'Decrease' | 'Technique Focus' | 'Pain / Caution' | '' | null;
  substitutedFromExerciseId: string | null;
  substitutionReason: string | null;
}

export enum CompletionStatus {
  Pending = 'Pending',
  Completed = 'Completed',
  Skipped = 'Skipped'
}

export interface SetLog {
  setId: string; // Document ID (e.g. setNumber as string or generated)
  setNumber: number; // 1-indexed

  // Actual logs (copied from target when DONE, editable)
  actualLoadValue: number | null;
  actualLoadUnit: string | null;
  actualLoadType: string | null;
  actualReps: number | null;
  actualDurationSec: number | null;
  actualRPE: number | null;

  completionStatus: CompletionStatus;
  /** Retired schema-3 fields: ignored by schema-4 write paths/UI. */
  substitutionNotes?: string;
  notes?: string;

  completedAt: any | null;
  updatedAt: any;
}

export interface ProgramState {
  stateId: string;
  currentTrainingPhase: string;
  deloadNeeded: boolean;
  currentCycleFocus: string;
  currentFatigueLevel: string;
  notes: string;
  updatedAt: any;
}

export interface WorkoutImportReceipt {
  importRequestId: string;
  workoutId: string;
  payloadHash: string;
  status: 'Completed';
  schemaVersion: '1.0';
  createdAt: Timestamp;
}

export interface TrainingLocationLoadCapabilities {
  dumbbells: {
    minLb: number | null;
    maxLb: number | null;
    incrementLb: number | null;
  };
  kettlebells: {
    weightsKg: number[];
  };
  weightPlates: {
    maxTotalLoadLb: number | null;
  };
}

export interface TrainingLocation {
  locationId: string;
  name: string;
  normalizedName: string;
  isActive: boolean;
  equipmentIds: string[];
  loadCapabilities: TrainingLocationLoadCapabilities;
  notes: string;
  schemaVersion: '1.0';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TrainingSettings {
  defaultTrainingLocationId: string | null;
  schemaVersion: '1.0';
  updatedAt: Timestamp;
}
