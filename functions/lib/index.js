"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = exports.coachingApi = void 0;
exports.setTestDb = setTestDb;
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const admin = __importStar(require("firebase-admin"));
const express_1 = __importDefault(require("express"));
const auth_1 = require("./auth");
const coachingContextService_1 = require("./coachingContextService");
const workoutImportValidationService_1 = require("./workoutImportValidationService");
const workoutCreateService_1 = require("./workoutCreateService");
const apiErrors_1 = require("./apiErrors");
// Define secrets to be securely managed by GCP Secret Manager in production
const coachApiKey = (0, params_1.defineSecret)('COACH_API_KEY');
const authorizedUserUid = (0, params_1.defineSecret)('AUTHORIZED_USER_UID');
// Initialize Firebase Admin SDK
if (admin.apps.length === 0) {
    admin.initializeApp();
}
let db = admin.firestore();
function setTestDb(testDb) {
    db = testDb;
}
const app = (0, express_1.default)();
exports.app = app;
// Enable JSON body parser (No permissive CORS is used since this is private server-to-server)
app.use(express_1.default.json());
// 1. GET /api/v1/coaching-context
app.get('/api/v1/coaching-context', auth_1.authenticateApiKey, async (req, res) => {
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
        const service = new coachingContextService_1.CoachingContextService(db);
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
        const trainingLocation = await service.getTrainingLocationContext(userId, latestReadiness, isCurrentForToday);
        // Fetch deterministic latest ProgramState
        const programState = await service.getLatestProgramState(userId);
        // Fetch separate, bounded, deterministically ordered Active workouts (Planned/In Progress)
        const activeWorkouts = await service.getActiveWorkouts(userId);
        // Fetch separate, bounded, deterministically ordered recent closed workouts
        // (Completed or Cancelled; 42 days lookback, max 50 combined)
        const recentWorkouts = await service.getRecentWorkouts(userId, 42, 50);
        // Compose structured response payload
        const response = {
            schemaVersion: '1.1',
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
    }
    catch (error) {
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
// 2. GET /api/v1/exercise-library
app.get('/api/v1/exercise-library', auth_1.authenticateApiKey, async (req, res) => {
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
        const service = new coachingContextService_1.CoachingContextService(db);
        // Fetch active canonical exercise library scoped to the authorized user
        const exercises = await service.getExerciseLibrary(userId);
        // Fetch active exercise alternatives (returns empty array for now)
        const exerciseAlternatives = await service.getExerciseAlternatives();
        // Compose response payload
        const response = {
            schemaVersion: '1.0',
            generatedAt: new Date().toISOString(),
            exercises,
            exerciseAlternatives,
            metadata: {
                totalExercises: exercises.length,
                totalAlternatives: exerciseAlternatives.length,
                activeOnly: true,
            }
        };
        res.json(response);
    }
    catch (error) {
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
app.post('/api/v1/workouts/import', auth_1.authenticateApiKey, async (req, res) => {
    try {
        const userId = res.locals.authorizedUid;
        if (!userId) {
            (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.'));
            return;
        }
        const service = new workoutImportValidationService_1.WorkoutImportValidationService(db);
        const validation = await service.validate(userId, req.body);
        if (!validation.valid) {
            (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'The workout payload failed validation.', (0, apiErrors_1.validationErrorsToDetails)(validation.errors)));
            return;
        }
        if (!validation.mappedPayload) {
            throw new apiErrors_1.ApiError(500, 'INTERNAL_ERROR', 'Validated workout payload was not mapped.');
        }
        const createService = new workoutCreateService_1.WorkoutCreateService(db);
        const result = await createService.create(userId, validation.mappedPayload);
        res
            .status(result.status === 'created' ? 201 : 200)
            .json(result);
    }
    catch (error) {
        if (error instanceof apiErrors_1.ApiError) {
            (0, apiErrors_1.sendApiError)(res, error);
            return;
        }
        console.error('Unexpected API error in POST /api/v1/workouts/import:', error);
        (0, apiErrors_1.sendUnexpectedError)(res, 'An internal error occurred while creating the workout.');
    }
});
app.all('/api/v1/workouts/import', (req, res) => {
    (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed. Use POST.'));
});
// 4. PUT /api/v1/workouts/:workoutId/plan
// Validation-only route skeleton. No Firestore writes occur in this slice.
app.put('/api/v1/workouts/:workoutId/plan', auth_1.authenticateApiKey, async (req, res) => {
    try {
        const userId = res.locals.authorizedUid;
        if (!userId) {
            (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.'));
            return;
        }
        const body = req.body && typeof req.body === 'object'
            ? req.body
            : {};
        const allowedKeys = new Set([
            'revisionRequestId',
            'expectedPlanVersion',
            'workout'
        ]);
        const unknownKeys = Object.keys(body).filter(key => !allowedKeys.has(key));
        const requestErrors = unknownKeys.map(key => ({
            path: key,
            message: `Unknown revision request field "${key}".`,
            value: body[key]
        }));
        if (typeof body.revisionRequestId !== 'string' ||
            body.revisionRequestId.length === 0 ||
            body.revisionRequestId.length > 128 ||
            !/^[a-zA-Z0-9_-]+$/.test(body.revisionRequestId)) {
            requestErrors.push({
                path: 'revisionRequestId',
                message: 'revisionRequestId must be a non-empty alphanumeric/dash/underscore string under 128 characters.',
                value: body.revisionRequestId
            });
        }
        if (!Number.isInteger(body.expectedPlanVersion) ||
            Number(body.expectedPlanVersion) < 1) {
            requestErrors.push({
                path: 'expectedPlanVersion',
                message: 'expectedPlanVersion must be a positive integer.',
                value: body.expectedPlanVersion
            });
        }
        if (!('workout' in body)) {
            requestErrors.push({
                path: 'workout',
                message: 'Missing required field "workout".'
            });
        }
        if (requestErrors.length > 0) {
            (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'The workout revision request failed validation.', requestErrors));
            return;
        }
        const service = new workoutImportValidationService_1.WorkoutImportValidationService(db);
        const validation = await service.validate(userId, body.workout);
        if (!validation.valid) {
            (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'The replacement workout payload failed validation.', (0, apiErrors_1.validationErrorsToDetails)(validation.errors)));
            return;
        }
        (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(501, 'WRITE_NOT_IMPLEMENTED', `Workout ${req.params.workoutId} revision validated successfully, but write execution is not implemented yet.`));
    }
    catch (error) {
        console.error('API Error in PUT /api/v1/workouts/:workoutId/plan:', error);
        (0, apiErrors_1.sendUnexpectedError)(res, 'An internal error occurred while validating the workout revision request.');
    }
});
app.all('/api/v1/workouts/:workoutId/plan', (req, res) => {
    (0, apiErrors_1.sendApiError)(res, new apiErrors_1.ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed. Use PUT.'));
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
// Expose HTTPS Cloud Function trigger with cost controls (maxInstances) and disabled CORS (server-to-server)
exports.coachingApi = (0, https_1.onRequest)({
    cors: false, // Server-to-server integration only, no browser CORS required
    maxInstances: 2, // Cost control scaling limit
    secrets: [coachApiKey, authorizedUserUid], // Bind the secrets to the Cloud Function
}, app);
/**
 * Formats standard date in user timezone as YYYY-MM-DD
 */
function getTodayInTimezone(timezone) {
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
    }
    catch (e) {
        return new Date().toISOString().split('T')[0];
    }
}
//# sourceMappingURL=index.js.map