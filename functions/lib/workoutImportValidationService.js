"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutImportValidationService = void 0;
const workoutImportValidation_1 = require("./shared/workoutImportValidation");
/**
 * Server adapter around the shared authoritative workout-import validator.
 *
 * This service performs no writes. It loads the authorized user's active
 * canonical exercise catalogue, then delegates all structural validation,
 * canonical pair resolution, mapping, set generation, and operation counting
 * to the same pure validator used by the frontend manual importer.
 */
class WorkoutImportValidationService {
    db;
    constructor(db) {
        this.db = db;
    }
    async validate(userId, payload) {
        if (!userId || userId.trim() === '') {
            throw new Error('Authorized user ID is required.');
        }
        const exerciseSnapshot = await this.db
            .collection('users')
            .doc(userId)
            .collection('exercises')
            .where('active', '==', true)
            .get();
        const canonicalExercises = exerciseSnapshot.docs.map(snapshot => {
            const data = snapshot.data();
            return {
                exerciseId: typeof data.exerciseId === 'string'
                    ? data.exerciseId
                    : snapshot.id,
                exerciseName: typeof data.exerciseName === 'string'
                    ? data.exerciseName
                    : '',
                active: typeof data.active === 'boolean'
                    ? data.active
                    : undefined
            };
        });
        return (0, workoutImportValidation_1.validateWorkoutImportPayloadCore)(payload, canonicalExercises);
    }
}
exports.WorkoutImportValidationService = WorkoutImportValidationService;
//# sourceMappingURL=workoutImportValidationService.js.map