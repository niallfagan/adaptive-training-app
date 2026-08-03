"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CoachingContextService = void 0;
const serialization_1 = require("./serialization");
/**
 * Service to retrieve the Coaching Context data from Firestore
 */
class CoachingContextService {
    db;
    constructor(db) {
        this.db = db;
    }
    /**
     * Fetch the user's profile to obtain timezone information
     */
    async getUserProfile(userId) {
        try {
            const docSnap = await this.db.collection('users').doc(userId).get();
            if (!docSnap.exists)
                return null;
            return (0, serialization_1.serializeDocument)(docSnap.data());
        }
        catch (error) {
            console.error(`Error fetching user profile for ${userId}:`, error);
            return null;
        }
    }
    /**
     * Get the single most recent readiness record
     */
    async getLatestReadiness(userId) {
        try {
            const snap = await this.db
                .collection('users')
                .doc(userId)
                .collection('readiness')
                .orderBy('date', 'desc')
                .limit(1)
                .get();
            if (snap.empty)
                return null;
            return (0, serialization_1.serializeDocument)(snap.docs[0].data());
        }
        catch (error) {
            console.error(`Error fetching latest readiness for ${userId}:`, error);
            return null;
        }
    }
    /**
     * Resolve the current actionable training location.
     *
     * Current-day readiness takes priority. Otherwise the active default location
     * is used. A stale readiness record never overrides the current default.
     */
    async getTrainingLocationContext(userId, latestReadiness, isCurrentForToday) {
        const none = this.emptyTrainingLocationContext();
        try {
            if (isCurrentForToday && latestReadiness?.trainingLocationId) {
                const readinessLocation = await this.getTrainingLocationById(userId, latestReadiness.trainingLocationId);
                if (readinessLocation) {
                    return this.toTrainingLocationContext(readinessLocation, 'current_readiness');
                }
            }
            const settingsSnap = await this.db
                .collection('users')
                .doc(userId)
                .collection('settings')
                .doc('training')
                .get();
            if (!settingsSnap.exists)
                return none;
            const settings = settingsSnap.data();
            const defaultLocationId = settings?.defaultTrainingLocationId;
            if (typeof defaultLocationId !== 'string' || defaultLocationId.length === 0) {
                return none;
            }
            const defaultLocation = await this.getTrainingLocationById(userId, defaultLocationId);
            if (!defaultLocation || defaultLocation.isActive !== true)
                return none;
            return this.toTrainingLocationContext(defaultLocation, 'default_location');
        }
        catch (error) {
            console.error(`Error resolving training location for ${userId}:`, error);
            return none;
        }
    }
    async getTrainingLocationById(userId, locationId) {
        const docSnap = await this.db
            .collection('users')
            .doc(userId)
            .collection('trainingLocations')
            .doc(locationId)
            .get();
        if (!docSnap.exists)
            return null;
        return (0, serialization_1.serializeDocument)(docSnap.data());
    }
    toTrainingLocationContext(location, selectionSource) {
        const equipmentIds = Array.isArray(location.equipmentIds)
            ? location.equipmentIds.filter((value) => typeof value === 'string')
            : [];
        const dumbbells = location.loadCapabilities?.dumbbells ?? {};
        const kettlebells = location.loadCapabilities?.kettlebells ?? {};
        const weightPlates = location.loadCapabilities?.weightPlates ?? {};
        return {
            selectionSource,
            locationId: typeof location.locationId === 'string' ? location.locationId : null,
            name: typeof location.name === 'string' ? location.name : null,
            isActive: typeof location.isActive === 'boolean' ? location.isActive : null,
            equipmentIds,
            loadCapabilities: {
                dumbbells: {
                    minLb: typeof dumbbells.minLb === 'number' ? dumbbells.minLb : null,
                    maxLb: typeof dumbbells.maxLb === 'number' ? dumbbells.maxLb : null,
                    incrementLb: typeof dumbbells.incrementLb === 'number' ? dumbbells.incrementLb : null,
                },
                kettlebells: {
                    weightsKg: Array.isArray(kettlebells.weightsKg)
                        ? kettlebells.weightsKg.filter((value) => typeof value === 'number')
                        : [],
                },
                weightPlates: {
                    maxTotalLoadLb: typeof weightPlates.maxTotalLoadLb === 'number'
                        ? weightPlates.maxTotalLoadLb
                        : null,
                },
            },
        };
    }
    emptyTrainingLocationContext() {
        return {
            selectionSource: 'none',
            locationId: null,
            name: null,
            isActive: null,
            equipmentIds: [],
            loadCapabilities: null,
        };
    }
    /**
     * Get the single most recent program state
     */
    async getLatestProgramState(userId) {
        try {
            const snap = await this.db
                .collection('users')
                .doc(userId)
                .collection('programState')
                .orderBy('updatedAt', 'desc')
                .limit(1)
                .get();
            if (snap.empty)
                return null;
            return (0, serialization_1.serializeDocument)(snap.docs[0].data());
        }
        catch (error) {
            console.error(`Error fetching latest program state for ${userId}:`, error);
            return null;
        }
    }
    /**
     * Get active workouts (Planned or In Progress)
     * We run separate queries for Planned and In Progress and merge them in-memory
     * to avoid requiring complex composite indexes.
     */
    async getActiveWorkouts(userId) {
        try {
            const workoutsRef = this.db.collection('users').doc(userId).collection('workouts');
            const [plannedSnap, inProgressSnap] = await Promise.all([
                workoutsRef.where('workoutStatus', '==', 'Planned').orderBy('workoutDate', 'asc').limit(20).get(),
                workoutsRef.where('workoutStatus', '==', 'In Progress').orderBy('workoutDate', 'asc').limit(20).get()
            ]);
            const rawPlanned = plannedSnap.docs.map(doc => doc.data());
            const rawInProgress = inProgressSnap.docs.map(doc => doc.data());
            // Merge and sort by workoutDate ascending
            const merged = [...rawPlanned, ...rawInProgress].sort((a, b) => {
                return (a.workoutDate || '').localeCompare(b.workoutDate || '');
            });
            // Populate exercises and sets
            const populated = await this.populateWorkoutDetails(userId, merged);
            return (0, serialization_1.serializeDocument)(populated);
        }
        catch (error) {
            console.error(`Error fetching active workouts for ${userId}:`, error);
            return [];
        }
    }
    /**
     * Get recent closed workouts (Completed or Cancelled), bounded by a lookback
     * window and maximum combined count.
     *
     * Separate status queries avoid requiring a more complex composite index.
     * Only the first 10 merged workouts are fully expanded with exercise and set
     * details; older ones remain compact to control payload size and DB reads.
     */
    async getRecentWorkouts(userId, lookbackDays, maxCount) {
        try {
            const workoutsRef = this.db.collection('users').doc(userId).collection('workouts');
            // Calculate lookback date threshold YYYY-MM-DD.
            const lookbackDate = new Date();
            lookbackDate.setDate(lookbackDate.getDate() - lookbackDays);
            const lookbackDateStr = lookbackDate.toISOString().split('T')[0];
            const [completedSnap, cancelledSnap] = await Promise.all([
                workoutsRef
                    .where('workoutStatus', '==', 'Completed')
                    .where('workoutDate', '>=', lookbackDateStr)
                    .orderBy('workoutDate', 'desc')
                    .limit(maxCount)
                    .get(),
                workoutsRef
                    .where('workoutStatus', '==', 'Cancelled')
                    .where('workoutDate', '>=', lookbackDateStr)
                    .orderBy('workoutDate', 'desc')
                    .limit(maxCount)
                    .get()
            ]);
            const merged = [
                ...completedSnap.docs.map(doc => doc.data()),
                ...cancelledSnap.docs.map(doc => doc.data())
            ]
                .sort((a, b) => {
                const dateComparison = (b.workoutDate || '').localeCompare(a.workoutDate || '');
                if (dateComparison !== 0)
                    return dateComparison;
                const aUpdated = a.updatedAt?.toMillis?.() ?? a.updatedAt?.seconds ?? 0;
                const bUpdated = b.updatedAt?.toMillis?.() ?? b.updatedAt?.seconds ?? 0;
                return bUpdated - aUpdated;
            })
                .slice(0, maxCount);
            if (merged.length === 0)
                return [];
            const detailedCount = 10;
            const workoutsToFullyPopulate = merged.slice(0, detailedCount);
            const workoutsToKeepCompact = merged.slice(detailedCount);
            const populated = await this.populateWorkoutDetails(userId, workoutsToFullyPopulate);
            const compact = workoutsToKeepCompact.map(w => ({
                ...w,
                exercises: []
            }));
            return (0, serialization_1.serializeDocument)([...populated, ...compact]);
        }
        catch (error) {
            console.error(`Error fetching recent workouts for ${userId}:`, error);
            return [];
        }
    }
    /**
     * Get active canonical exercise library sorted by exerciseName ascending.
     *
     * The mapper is intentionally explicit: only approved Catalog v1.1 runtime
     * fields can leave the API, even if a Firestore document contains extra data.
     */
    async getExerciseLibrary(userId) {
        try {
            const snap = await this.db
                .collection('users')
                .doc(userId)
                .collection('exercises')
                .where('active', '==', true)
                .get();
            if (snap.empty)
                return [];
            const exercises = snap.docs.map(doc => this.toExerciseLibraryItem(doc.id, doc.data()));
            exercises.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
            return exercises;
        }
        catch (error) {
            console.error(`Error fetching exercise library for user ${userId}:`, error);
            throw error;
        }
    }
    toExerciseLibraryItem(documentId, data) {
        const requiredString = (field) => {
            const value = data[field];
            if (typeof value !== 'string' || value.trim() === '') {
                throw new Error(`Exercise ${documentId} has invalid required field ${field}.`);
            }
            return value;
        };
        if (typeof data.unilateral !== 'boolean') {
            throw new Error(`Exercise ${documentId} has invalid required field unilateral.`);
        }
        if (data.active !== true) {
            throw new Error(`Exercise ${documentId} is not an active canonical exercise.`);
        }
        if (!Array.isArray(data.requiredEquipmentIds) ||
            !data.requiredEquipmentIds.every((value) => typeof value === 'string' && value.trim() !== '')) {
            throw new Error(`Exercise ${documentId} has invalid requiredEquipmentIds.`);
        }
        const category = requiredString('exerciseCategory');
        const allowedCategories = new Set([
            'Strength',
            'Conditioning',
            'Warm-Up',
            'Mobility',
            'Stretch',
            'Prehab',
            'Recovery'
        ]);
        if (!allowedCategories.has(category)) {
            throw new Error(`Exercise ${documentId} has invalid exerciseCategory.`);
        }
        const exercise = {
            exerciseId: requiredString('exerciseId'),
            exerciseName: requiredString('exerciseName'),
            exerciseCategory: category,
            movementPattern: requiredString('movementPattern'),
            exercisePurpose: requiredString('exercisePurpose'),
            unilateral: data.unilateral,
            requiredEquipmentIds: [...data.requiredEquipmentIds],
            active: true,
            catalogVersion: requiredString('catalogVersion')
        };
        const optionalStrings = [
            'defaultRepRange',
            'fatigueCost',
            'progressionType',
            'defaultLoadUnit',
            'defaultLoadType',
            'programmingIntent',
            'notes'
        ];
        for (const field of optionalStrings) {
            const value = data[field];
            if (typeof value === 'string' && value.trim() !== '') {
                exercise[field] = value;
            }
        }
        if (Array.isArray(data.techniqueCues) &&
            data.techniqueCues.every((value) => typeof value === 'string') &&
            data.techniqueCues.length > 0) {
            exercise.techniqueCues = [...data.techniqueCues];
        }
        return exercise;
    }
    /**
     * Get active exercise alternatives
     */
    async getExerciseAlternatives() {
        try {
            const snap = await this.db
                .collection('exerciseAlternatives')
                .where('active', '==', true)
                .get();
            if (snap.empty)
                return [];
            const data = snap.docs.map(doc => doc.data());
            data.sort((a, b) => (a.alternativeId || '').localeCompare(b.alternativeId || ''));
            return (0, serialization_1.serializeDocument)(data);
        }
        catch (error) {
            console.error('Error fetching exercise alternatives:', error);
            return [];
        }
    }
    /**
     * Helper to populate nested exercises and sets in parallel
     */
    async populateWorkoutDetails(userId, workouts) {
        if (workouts.length === 0)
            return [];
        return Promise.all(workouts.map(async (workout) => {
            const workoutId = workout.workoutId;
            const workoutDocRef = this.db
                .collection('users')
                .doc(userId)
                .collection('workouts')
                .doc(workoutId);
            if (workout.schemaVersion === '4.0') {
                const blocksSnap = await workoutDocRef.collection('blocks').orderBy('blockOrder', 'asc').get();
                const blocks = await Promise.all(blocksSnap.docs.map(async (blockDocument) => {
                    const block = blockDocument.data();
                    const exercisesSnap = await blockDocument.ref.collection('exercises').orderBy('exerciseOrderInBlock', 'asc').get();
                    const exercises = await Promise.all(exercisesSnap.docs.map(async (exerciseDocument) => {
                        const exercise = exerciseDocument.data();
                        const setsSnap = await exerciseDocument.ref.collection('sets').orderBy('setNumber', 'asc').get();
                        return {
                            workoutExerciseId: exercise.workoutExerciseId,
                            exerciseId: exercise.exerciseId,
                            exerciseNameSnapshot: exercise.exerciseNameSnapshot,
                            exerciseOrderInBlock: exercise.exerciseOrderInBlock,
                            targetSets: exercise.targetSets,
                            targetReps: exercise.targetReps,
                            targetDurationSec: exercise.targetDurationSec ?? null,
                            targetLoadValue: exercise.targetLoadValue ?? null,
                            targetLoadUnit: exercise.targetLoadUnit ?? null,
                            targetLoadType: exercise.targetLoadType ?? null,
                            targetRPE: exercise.targetRPE ?? null,
                            coachingCues: exercise.coachingCues,
                            exerciseNotes: exercise.exerciseNotes ?? '',
                            sets: setsSnap.docs.map(setDocument => {
                                const set = setDocument.data();
                                return {
                                    setId: set.setId,
                                    setNumber: set.setNumber,
                                    protocol: set.protocol ?? null,
                                    lifecycleState: set.lifecycleState ?? null,
                                    unitStatus: set.unitStatus,
                                    result: set.result ? {
                                        category: set.result.category,
                                        note: set.result.note ?? '',
                                        boundary: set.result.boundary ?? null,
                                        aggregate: set.result.aggregate ?? null,
                                        prescribedUnitCount: set.result.prescribedUnitCount ?? null,
                                        unitResults: set.result.unitResults ?? [],
                                        actuals: set.result.actuals ?? []
                                    } : null
                                };
                            })
                        };
                    }));
                    return {
                        blockId: block.blockId,
                        blockOrder: block.blockOrder,
                        blockLabel: block.blockLabel ?? null,
                        blockTitle: block.blockTitle ?? null,
                        blockType: block.blockType,
                        protocol: block.protocol ?? null,
                        lifecycleState: block.lifecycleState,
                        result: block.result ? {
                            category: block.result.category,
                            note: block.result.note ?? '',
                            boundary: block.result.boundary ?? null,
                            aggregate: block.result.aggregate ?? null,
                            prescribedUnitCount: block.result.prescribedUnitCount ?? null,
                            unitResults: block.result.unitResults ?? [],
                            actuals: block.result.actuals ?? []
                        } : null,
                        exercises
                    };
                }));
                return { ...workout, blocks };
            }
            // Fetch exercises
            const exercisesSnap = await workoutDocRef
                .collection('exercises')
                .orderBy('exerciseOrder', 'asc')
                .get();
            const exercises = exercisesSnap.docs.map(doc => doc.data());
            // Populate sets for each exercise in parallel
            const exercisesWithSets = await Promise.all(exercises.map(async (exercise) => {
                const workoutExerciseId = exercise.workoutExerciseId;
                const setsSnap = await workoutDocRef
                    .collection('exercises')
                    .doc(workoutExerciseId)
                    .collection('sets')
                    .orderBy('setNumber', 'asc')
                    .get();
                return {
                    ...exercise,
                    sets: setsSnap.docs.map(doc => doc.data())
                };
            }));
            return {
                ...workout,
                exercises: exercisesWithSets
            };
        }));
    }
}
exports.CoachingContextService = CoachingContextService;
//# sourceMappingURL=coachingContextService.js.map