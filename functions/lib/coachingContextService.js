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
     * Get active canonical exercise library sorted by exerciseName ascending (user-scoped)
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
            const data = snap.docs.map(doc => doc.data());
            data.sort((a, b) => (a.exerciseName || '').localeCompare(b.exerciseName || ''));
            return (0, serialization_1.serializeDocument)(data);
        }
        catch (error) {
            console.error(`Error fetching exercise library for user ${userId}:`, error);
            return [];
        }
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