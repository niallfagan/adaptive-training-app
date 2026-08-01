import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import * as admin from 'firebase-admin';
import express from 'express';
import { authenticateApiKey } from './auth';
import { CoachingContextService } from './coachingContextService';
import {
  CoachingContextResponse,
  ExerciseLibraryResponse,
  ExerciseLibraryStatusResponse
} from './contracts';
import { WorkoutImportValidationService } from './workoutImportValidationService';
import { WorkoutCreateService } from './workoutCreateService';
import { WorkoutRevisionService } from './workoutRevisionService';
import { ProtocolRuntimeService, type ProtocolCommandInput } from './protocolRuntimeService';
import { ApiError, sendApiError, sendUnexpectedError, validationErrorsToDetails } from './apiErrors';
import {
  validateWorkoutId,
  validateWorkoutRevisionEnvelope
} from './workoutRevisionValidation';
import { assertSafeFunctionsEmulatorEnvironment } from './localEmulatorSafety';

// Define secrets to be securely managed by GCP Secret Manager in production
const coachApiKey = defineSecret('COACH_API_KEY');
const authorizedUserUid = defineSecret('AUTHORIZED_USER_UID');

// Initialize Firebase Admin SDK
assertSafeFunctionsEmulatorEnvironment(process.env);
if (admin.apps.length === 0) {
  admin.initializeApp();
}

let db = admin.firestore();

export function setTestDb(testDb: any) {
  db = testDb;
}

const app = express();

// Enable JSON body parser (No permissive CORS is used since this is private server-to-server)
app.use(express.json());

// 1. GET /api/v1/coaching-context
app.get('/api/v1/coaching-context', authenticateApiKey, async (req, res) => {
  try {
    const userId = res.locals.authorizedUid;
    if (!userId) {
      res.status(403).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authorized for this operation.'
        }
      });
      return;
    }

    const service = new CoachingContextService(db);

    // Fetch user profile to get their configured timezone
    const profile = await service.getUserProfile(userId);
    const timezone = profile?.timezone || 'America/Los_Angeles';

    // Fetch latest readiness record
    const latestReadiness = await service.getLatestReadiness(userId);

    // Determine if readiness is current for today in user's timezone
    let isCurrentForToday = false;
    if (latestReadiness && latestReadiness.date) {
      const todayStr = getTodayInTimezone(timezone);
      isCurrentForToday = latestReadiness.date === todayStr;
    }

    // Resolve the current actionable training location. Current-day readiness
    // takes priority; otherwise the active default location is used.
    const trainingLocation = await service.getTrainingLocationContext(
      userId,
      latestReadiness,
      isCurrentForToday
    );

    // Fetch deterministic latest ProgramState
    const programState = await service.getLatestProgramState(userId);

    // Fetch separate, bounded, deterministically ordered Active workouts (Planned/In Progress)
    const activeWorkouts = await service.getActiveWorkouts(userId);

    // Fetch separate, bounded, deterministically ordered recent closed workouts
    // (Completed or Cancelled; 42 days lookback, max 50 combined)
    const recentWorkouts = await service.getRecentWorkouts(userId, 42, 50);

    // Compose structured response payload
    const response: CoachingContextResponse = {
      schemaVersion: '1.2',
      generatedAt: new Date().toISOString(),
      integrationMode: 'read-only',
      dataCoverage: {
        lookbackDays: 42,
        completedWorkoutLimit: 50,
        hasCurrentReadinessToday: isCurrentForToday,
        dedicatedCyclingData: 'deferred',
        ouraData: 'deferred',
      },
      readiness: {
        latest: latestReadiness,
        isCurrentForToday,
      },
      trainingLocation,
      programState,
      coachingContext: null, // Nullable stable placeholder for future derived intelligence
      trainingPlanState: null, // Nullable stable placeholder for future active microcycle plan
      activeWorkouts,
      recentWorkouts,
    };

    res.json(response);
  } catch (error) {
    console.error('API Error in GET /api/v1/coaching-context:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred while assembling coaching context.'
      }
    });
  }
});

// Enforce GET method only for coaching-context, returning 405 Method Not Allowed otherwise
app.all('/api/v1/coaching-context', (req, res) => {
  res.status(405).json({
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed. Use GET.'
    }
  });
});

// 2. GET /api/v1/exercise-library/status
// Compact read-only acceptance endpoint for GPT Actions.
app.get('/api/v1/exercise-library/status', authenticateApiKey, async (req, res) => {
  try {
    const userId = res.locals.authorizedUid;
    if (!userId) {
      res.status(403).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authorized for this operation.'
        }
      });
      return;
    }

    const service = new CoachingContextService(db);
    const exercises = await service.getExerciseLibrary(userId);
    const exerciseAlternatives = await service.getExerciseAlternatives();

    const catalogVersions = [
      ...new Set(exercises.map(exercise => exercise.catalogVersion))
    ];

    if (catalogVersions.length > 1) {
      throw new Error(
        `Exercise library contains mixed catalog versions: ${catalogVersions.join(', ')}`
      );
    }

    const userRef = db.collection('users').doc(userId);
    const [
      workoutsSnap,
      readinessSnap,
      workoutImportsSnap,
      trainingLocationsSnap,
      settingsSnap
    ] = await Promise.all([
      userRef.collection('workouts').get(),
      userRef.collection('readiness').get(),
      userRef.collection('workoutImports').get(),
      userRef.collection('trainingLocations').get(),
      userRef.collection('settings').get()
    ]);

    const settingsData =
      settingsSnap.docs.length > 0
        ? settingsSnap.docs[0].data()
        : {};

    const defaultLocationId =
      typeof settingsData.defaultTrainingLocationId === 'string'
        ? settingsData.defaultTrainingLocationId
        : null;

    const trainingLocations = trainingLocationsSnap.docs
      .map(doc => {
        const data = doc.data();
        return {
          locationId:
            typeof data.locationId === 'string' && data.locationId.trim() !== ''
              ? data.locationId
              : doc.id,
          name:
            typeof data.name === 'string' && data.name.trim() !== ''
              ? data.name
              : doc.id,
          isActive: data.isActive === true,
          isDefault: doc.id === defaultLocationId
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const response: ExerciseLibraryStatusResponse = {
      schemaVersion: '1.2',
      generatedAt: new Date().toISOString(),
      metadata: {
        catalogVersion:
          catalogVersions.length === 1
            ? catalogVersions[0]
            : null,
        totalExercises: exercises.length,
        totalAlternatives: exerciseAlternatives.length,
        activeOnly: true
      },
      validation: {
        requiredEquipmentIdsStructured: exercises.every(
          exercise =>
            Array.isArray(exercise.requiredEquipmentIds) &&
            exercise.requiredEquipmentIds.every(
              equipmentId =>
                typeof equipmentId === 'string' &&
                equipmentId.trim() !== ''
            )
        ),
        legacyFieldsPresent: exercises.some(
          exercise =>
            Object.prototype.hasOwnProperty.call(exercise, 'exerciseTier') ||
            Object.prototype.hasOwnProperty.call(exercise, 'equipment')
        )
      },
      sampleExercises: exercises.slice(0, 5).map(exercise => ({
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.exerciseName
      })),
      dataState: {
        workouts: workoutsSnap.size,
        readiness: readinessSnap.size,
        workoutImports: workoutImportsSnap.size
      },
      trainingLocations
    };

    res.json(response);
  } catch (error) {
    console.error(
      'API Error in GET /api/v1/exercise-library/status:',
      error
    );
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred while fetching integration status.'
      }
    });
  }
});

// Enforce GET method only for exercise-library status.
app.all('/api/v1/exercise-library/status', (req, res) => {
  res.status(405).json({
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed. Use GET.'
    }
  });
});

// 3. GET /api/v1/exercise-library
// Bounded response for GPT Actions. Defaults to 50 records and never returns
// more than 50 exercises in one response.
app.get('/api/v1/exercise-library', authenticateApiKey, async (req, res) => {
  try {
    const userId = res.locals.authorizedUid;
    if (!userId) {
      res.status(403).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authorized for this operation.'
        }
      });
      return;
    }

    const rawLimit = Array.isArray(req.query.limit)
      ? req.query.limit[0]
      : req.query.limit;
    const parsedLimit =
      typeof rawLimit === 'string'
        ? Number.parseInt(rawLimit, 10)
        : 50;

    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > 50
    ) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'limit must be an integer from 1 through 50.'
        }
      });
      return;
    }

    const cursor =
      typeof req.query.cursor === 'string'
        ? req.query.cursor.trim()
        : '';

    const exerciseIdsParam =
      typeof req.query.exerciseIds === 'string'
        ? req.query.exerciseIds
        : '';

    const requestedExerciseIds = exerciseIdsParam
      .split(',')
      .map(value => value.trim())
      .filter(Boolean);

    if (requestedExerciseIds.length > 50) {
      res.status(400).json({
        error: {
          code: 'INVALID_REQUEST',
          message: 'exerciseIds may contain at most 50 IDs.'
        }
      });
      return;
    }

    const service = new CoachingContextService(db);
    const allExercises = await service.getExerciseLibrary(userId);
    const exerciseAlternatives = await service.getExerciseAlternatives();

    const catalogVersions = [
      ...new Set(allExercises.map(exercise => exercise.catalogVersion))
    ];

    if (catalogVersions.length > 1) {
      throw new Error(
        `Exercise library contains mixed catalog versions: ${catalogVersions.join(', ')}`
      );
    }

    let candidateExercises = allExercises;

    if (requestedExerciseIds.length > 0) {
      const byId = new Map(
        allExercises.map(exercise => [exercise.exerciseId, exercise])
      );
      candidateExercises = requestedExerciseIds
        .map(exerciseId => byId.get(exerciseId))
        .filter(
          (exercise): exercise is NonNullable<typeof exercise> =>
            exercise !== undefined
        );
    } else if (cursor !== '') {
      const cursorIndex = allExercises.findIndex(
        exercise => exercise.exerciseId === cursor
      );

      if (cursorIndex < 0) {
        res.status(400).json({
          error: {
            code: 'INVALID_REQUEST',
            message: 'cursor must match a current exerciseId.'
          }
        });
        return;
      }

      candidateExercises = allExercises.slice(cursorIndex + 1);
    }

    const exercises = candidateExercises.slice(0, parsedLimit);
    const hasMore =
      requestedExerciseIds.length === 0 &&
      candidateExercises.length > exercises.length;
    const nextCursor =
      hasMore && exercises.length > 0
        ? exercises[exercises.length - 1].exerciseId
        : null;

    const response: ExerciseLibraryResponse = {
      schemaVersion: '1.2',
      generatedAt: new Date().toISOString(),
      exercises,
      exerciseAlternatives,
      metadata: {
        catalogVersion:
          catalogVersions.length === 1
            ? catalogVersions[0]
            : null,
        totalExercises: allExercises.length,
        totalAlternatives: exerciseAlternatives.length,
        returnedExercises: exercises.length,
        limit: parsedLimit,
        hasMore,
        nextCursor,
        activeOnly: true
      }
    };

    res.json(response);
  } catch (error) {
    console.error('API Error in GET /api/v1/exercise-library:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred while fetching exercise library.'
      }
    });
  }
});

// Enforce GET method only for exercise-library, returning 405 Method Not Allowed otherwise
app.all('/api/v1/exercise-library', (req, res) => {
  res.status(405).json({
    error: {
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed. Use GET.'
    }
  });
});


// 3. POST /api/v1/workouts/import
// Validation-only route skeleton. No Firestore writes occur in this slice.
app.post('/api/v1/workouts/import', authenticateApiKey, async (req, res) => {
  try {
    const userId = res.locals.authorizedUid;

    if (!userId) {
      sendApiError(
        res,
        new ApiError(
          403,
          'UNAUTHORIZED',
          'Not authorized for this operation.'
        )
      );
      return;
    }

    const service = new WorkoutImportValidationService(db);
    const validation = await service.validate(userId, req.body);

    if (!validation.valid) {
      sendApiError(
        res,
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'The workout payload failed validation.',
          validationErrorsToDetails(validation.errors)
        )
      );
      return;
    }

    if (!validation.mappedPayload) {
      throw new ApiError(
        500,
        'INTERNAL_ERROR',
        'Validated workout payload was not mapped.'
      );
    }

    const createService = new WorkoutCreateService(db);
    const result = await createService.create(
      userId,
      validation.mappedPayload
    );

    res
      .status(result.status === 'created' ? 201 : 200)
      .json(result);
  } catch (error) {
    if (error instanceof ApiError) {
      sendApiError(res, error);
      return;
    }

    console.error(
      'Unexpected API error in POST /api/v1/workouts/import:',
      error
    );

    sendUnexpectedError(
      res,
      'An internal error occurred while creating the workout.'
    );
  }
});

app.all('/api/v1/workouts/import', (req, res) => {
  sendApiError(
    res,
    new ApiError(
      405,
      'METHOD_NOT_ALLOWED',
      'Method not allowed. Use POST.'
    )
  );
});

// 4. PUT /api/v1/workouts/:workoutId/plan
// Validation-only route skeleton. No Firestore writes occur in this slice.
app.put(
  '/api/v1/workouts/:workoutId/plan',
  authenticateApiKey,
  async (req, res) => {
    try {
      const userId = res.locals.authorizedUid;

      if (!userId) {
        sendApiError(
          res,
          new ApiError(
            403,
            'UNAUTHORIZED',
            'Not authorized for this operation.'
          )
        );
        return;
      }

      const workoutIdErrors = validateWorkoutId(
        req.params.workoutId
      );

      const envelopeValidation =
        validateWorkoutRevisionEnvelope(req.body);

      const requestErrors = [
        ...workoutIdErrors,
        ...envelopeValidation.errors
      ];

      if (requestErrors.length > 0) {
        sendApiError(
          res,
          new ApiError(
            400,
            'VALIDATION_ERROR',
            'The workout revision request failed validation.',
            requestErrors
          )
        );
        return;
      }

      const revisionRequest =
        envelopeValidation.value!;

      const service = new WorkoutImportValidationService(db);
      const validation = await service.validate(
        userId,
        revisionRequest.workout
      );

      if (!validation.valid) {
        sendApiError(
          res,
          new ApiError(
            400,
            'VALIDATION_ERROR',
            'The replacement workout payload failed validation.',
            validationErrorsToDetails(validation.errors)
          )
        );
        return;
      }

      if (!validation.mappedPayload) {
        throw new ApiError(
          500,
          'INTERNAL_ERROR',
          'Validated replacement workout payload was not mapped.'
        );
      }

      const revisionService = new WorkoutRevisionService(db);
      const result = await revisionService.revise(
        userId,
        req.params.workoutId,
        revisionRequest.revisionRequestId,
        revisionRequest.expectedPlanVersion,
        validation.mappedPayload
      );

      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ApiError) {
        sendApiError(res, error);
        return;
      }

      console.error(
        'Unexpected API error in PUT /api/v1/workouts/:workoutId/plan:',
        error
      );

      sendUnexpectedError(
        res,
        'An internal error occurred while revising the workout.'
      );
    }
  }
);

app.all('/api/v1/workouts/:workoutId/plan', (req, res) => {
  sendApiError(
    res,
    new ApiError(
      405,
      'METHOD_NOT_ALLOWED',
      'Method not allowed. Use PUT.'
    )
  );
});

// Fallback for other unmatched endpoints
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'INVALID_REQUEST',
      message: 'Resource not found.'
    }
  });
});

function requireAuthorizedCallableUser(request: { auth?: { uid: string; token: Record<string, unknown> } | null }): string {
  const email = request.auth?.token.email;
  const emailVerified = request.auth?.token.email_verified;
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in is required.');
  if (email !== 'njfagan@gmail.com' || emailVerified !== true) throw new HttpsError('permission-denied', 'This account is not authorized.');
  return request.auth.uid;
}

function callableError(error: unknown): never {
  if (error instanceof HttpsError) throw error;
  if (error instanceof ApiError) {
    const code = error.statusCode === 400 ? 'invalid-argument'
      : error.statusCode === 403 ? 'permission-denied'
      : error.statusCode === 404 ? 'not-found'
      : error.statusCode === 409 ? 'failed-precondition'
      : 'internal';
    throw new HttpsError(code, error.message, { errorCode: error.code, details: error.details });
  }
  console.error('Unexpected structured protocol callable error:', error);
  throw new HttpsError('internal', 'The structured protocol operation failed.');
}

const runtimeCallableOptions = { cors: true, maxInstances: 2 } as const;

export const startStructuredWorkout = onCall(runtimeCallableOptions, async request => {
  try {
    const userId = requireAuthorizedCallableUser(request);
    const workoutId = (request.data as { workoutId?: unknown })?.workoutId;
    if (typeof workoutId !== 'string') throw new ApiError(400, 'VALIDATION_ERROR', 'workoutId is required.');
    return await new ProtocolRuntimeService(db).startWorkout(userId, workoutId);
  } catch (error) {
    callableError(error);
  }
});

export const controlStructuredProtocol = onCall(runtimeCallableOptions, async request => {
  try {
    const userId = requireAuthorizedCallableUser(request);
    return await new ProtocolRuntimeService(db).command(userId, request.data as ProtocolCommandInput);
  } catch (error) {
    callableError(error);
  }
});

export const saveStructuredExerciseNotes = onCall(runtimeCallableOptions, async request => {
  try {
    const userId = requireAuthorizedCallableUser(request);
    const data = request.data as Record<string, unknown>;
    return await new ProtocolRuntimeService(db).recordExerciseNotes(userId, String(data.workoutId ?? ''), String(data.blockId ?? ''), String(data.exerciseId ?? ''), String(data.exerciseNotes ?? ''));
  } catch (error) {
    callableError(error);
  }
});

export const finishStructuredWorkout = onCall(runtimeCallableOptions, async request => {
  try {
    const userId = requireAuthorizedCallableUser(request);
    const data = request.data as Record<string, unknown>;
    return await new ProtocolRuntimeService(db).finishWorkout(userId, String(data.workoutId ?? ''), data.skipUnresolved === true, {
      sessionRPE: data.sessionRPE as number | null | undefined,
      howFeltPainIssues: typeof data.howFeltPainIssues === 'string' ? data.howFeltPainIssues : '',
      workoutNotes: typeof data.workoutNotes === 'string' ? data.workoutNotes : '',
    });
  } catch (error) {
    callableError(error);
  }
});

// Expose HTTPS Cloud Function trigger with cost controls (maxInstances) and disabled CORS (server-to-server)
export const coachingApi = onRequest(
  {
    cors: false, // Server-to-server integration only, no browser CORS required
    maxInstances: 2, // Cost control scaling limit
    serviceAccount: 'coaching-api-runtime@adaptive-training-app-48892.iam.gserviceaccount.com',
    secrets: [coachApiKey, authorizedUserUid], // Bind the secrets to the Cloud Function
  },
  app
);

// Export app for local integration testing
export { app };

/**
 * Formats standard date in user timezone as YYYY-MM-DD
 */
function getTodayInTimezone(timezone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(new Date());
    const year = parts.find(p => p.type === 'year')?.value;
    const month = parts.find(p => p.type === 'month')?.value;
    const day = parts.find(p => p.type === 'day')?.value;
    return `${year}-${month}-${day}`;
  } catch (e) {
    return new Date().toISOString().split('T')[0];
  }
}
