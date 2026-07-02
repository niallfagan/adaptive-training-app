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
     * Get recent completed workouts, bounded by a lookback window (days) and maximum count.
     * Only the first 10 completed workouts are fully expanded with exercise and set details;
     * older ones are kept compact (empty exercises array) to control payload size and DB reads.
     */
    async getRecentCompletedWorkouts(userId, lookbackDays, maxCount) {
        try {
            const workoutsRef = this.db.collection('users').doc(userId).collection('workouts');
            // Calculate lookback date threshold YYYY-MM-DD
            const lookbackDate = new Date();
            lookbackDate.setDate(lookbackDate.getDate() - lookbackDays);
            const lookbackDateStr = lookbackDate.toISOString().split('T')[0];
            // Query with status == Completed, date >= lookbackDateStr, ordered by date desc with limit
            const snap = await workoutsRef
                .where('workoutStatus', '==', 'Completed')
                .where('workoutDate', '>=', lookbackDateStr)
                .orderBy('workoutDate', 'desc')
                .limit(maxCount)
                .get();
            if (snap.empty)
                return [];
            const rawWorkouts = snap.docs.map(doc => doc.data());
            // Only fully populate the first 10 completed workouts
            const detailedCount = 10;
            const workoutsToFullyPopulate = rawWorkouts.slice(0, detailedCount);
            const workoutsToKeepCompact = rawWorkouts.slice(detailedCount);
            // Populate exercises and sets
            const populated = await this.populateWorkoutDetails(userId, workoutsToFullyPopulate);
            const compact = workoutsToKeepCompact.map(w => ({
                ...w,
                exercises: []
            }));
            return (0, serialization_1.serializeDocument)([...populated, ...compact]);
        }
        catch (error) {
            console.error(`Error fetching completed workouts for ${userId}:`, error);
            return [];
        }
    }
    /**
     * Get active canonical exercise library sorted by exerciseName ascending
     */
    async getExerciseLibrary() {
        try {
            const snap = await this.db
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
            console.error('Error fetching exercise library:', error);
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