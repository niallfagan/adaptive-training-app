/**
 * Bounded data coverage metadata
 */
export interface DataCoverage {
  lookbackDays: number;
  completedWorkoutLimit: number;
  hasCurrentReadinessToday: boolean;
  dedicatedCyclingData: 'deferred';
  ouraData: 'deferred';
}

/**
 * Placeholder for future CoachingContext (durable derived insights)
 * Declared as a lightweight placeholder structure that makes the future direction clear.
 */
export interface CoachingContextPlaceholder {
  insightsSummary?: string | null;
  notableModalityBalance?: string | null;
  fatigueTrendScore?: number | null;
  unresolvedPainAlerts?: string[] | null;
}

/**
 * Placeholder for future TrainingPlanState (durable active program state)
 * Declared as a lightweight placeholder structure that makes the future direction clear.
 */
export interface TrainingPlanStatePlaceholder {
  activeMesocycle?: string | null;
  currentMicrocycle?: string | null;
  progressionTargets?: any[] | null;
  deloadTriggers?: string[] | null;
}

/**
 * Current training-location context used to constrain session design.
 */
export interface TrainingLocationContext {
  selectionSource: 'current_readiness' | 'default_location' | 'none';
  locationId: string | null;
  name: string | null;
  isActive: boolean | null;
  equipmentIds: string[];
  loadCapabilities: {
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
  } | null;
}

/**
 * Versioned Coaching Context response structure
 */
export interface CoachingContextResponse {
  schemaVersion: string;
  generatedAt: string;
  integrationMode: 'read-only';
  dataCoverage: DataCoverage;
  readiness: {
    latest: any | null;
    isCurrentForToday: boolean;
  };
  trainingLocation: TrainingLocationContext;
  programState: any | null;
  coachingContext: CoachingContextPlaceholder | null;
  trainingPlanState: TrainingPlanStatePlaceholder | null;
  activeWorkouts: any[];
  recentWorkouts: any[];
}

export type ExerciseCategory =
  | 'Strength'
  | 'Conditioning'
  | 'Warm-Up'
  | 'Mobility'
  | 'Stretch'
  | 'Prehab'
  | 'Recovery';

/**
 * Approved public runtime shape for one canonical exercise.
 */
export interface ExerciseLibraryItem {
  exerciseId: string;
  exerciseName: string;
  exerciseCategory: ExerciseCategory;
  movementPattern: string;
  exercisePurpose: string;
  unilateral: boolean;
  requiredEquipmentIds: string[];
  active: boolean;
  catalogVersion: string;
  defaultRepRange?: string;
  fatigueCost?: string;
  progressionType?: string;
  defaultLoadUnit?: string;
  defaultLoadType?: string;
  techniqueCues?: string[];
  programmingIntent?: string;
  notes?: string;
}

/**
 * Exercise Library response structure
 */
export interface ExerciseLibraryResponse {
  schemaVersion: '1.2';
  generatedAt: string;
  exercises: ExerciseLibraryItem[];
  exerciseAlternatives: any[];
  metadata: {
    catalogVersion: string | null;
    totalExercises: number;
    totalAlternatives: number;
    returnedExercises: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    activeOnly: true;
  };
}

export interface ExerciseLibraryStatusResponse {
  schemaVersion: '1.2';
  generatedAt: string;
  metadata: {
    catalogVersion: string | null;
    totalExercises: number;
    totalAlternatives: number;
    activeOnly: true;
  };
  validation: {
    requiredEquipmentIdsStructured: boolean;
    legacyFieldsPresent: boolean;
  };
  sampleExercises: Array<{
    exerciseId: string;
    exerciseName: string;
  }>;
  dataState: {
    workouts: number;
    readiness: number;
    workoutImports: number;
  };
  trainingLocations: Array<{
    locationId: string;
    name: string;
    isActive: boolean;
    isDefault: boolean;
  }>;
}

/**
 * Standard API machine-readable error response
 */
export interface ApiErrorResponse {
  error: {
    code: 'INVALID_REQUEST' | 'UNAUTHENTICATED' | 'UNAUTHORIZED' | 'METHOD_NOT_ALLOWED' | 'INTERNAL_ERROR';
    message: string;
  };
}

export interface WorkoutWriteOperations {
  workoutsCreated: number;
  exercisesCreated: number;
  setsCreated: number;
  receiptsCreated: number;
  total: number;
}

export interface WorkoutCreateSuccessResponse {
  success: true;
  status: 'created' | 'already_created';
  schemaVersion: '1.0';
  importRequestId: string;
  workoutId: string;
  payloadHash: string;
  workoutStatus: 'Planned';
  operations: WorkoutWriteOperations;
  createdAt: string;
}

export interface WorkoutRevisionSuccessResponse {
  success: true;
  status: 'revised' | 'already_revised';
  schemaVersion: '1.0';
  revisionRequestId: string;
  workoutId: string;
  payloadHash: string;
  workoutStatus: 'Planned';
  previousPlanVersion: number;
  planVersion: number;
  operations: {
    exercisesDeleted: number;
    setsDeleted: number;
    exercisesCreated: number;
    setsCreated: number;
    revisionReceiptsCreated: number;
    total: number;
  };
  revisedAt: string;
}

export interface WorkoutRevisionRequest {
  revisionRequestId: string;
  expectedPlanVersion: number;
  workout: unknown;
}
