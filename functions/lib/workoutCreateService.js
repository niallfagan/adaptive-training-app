"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutCreateService = void 0;
const firestore_1 = require("firebase-admin/firestore");
const workoutImportCore_1 = require("./shared/workoutImportCore");
const apiErrors_1 = require("./apiErrors");
const initialBlockExecution = () => ({ status: 'NotStarted', startedAt: null, pausedAt: null, accumulatedPausedMs: 0, reviewRequiredAt: null, endedAt: null, stopReason: null });
const initialFixedIntraSetExecution = () => ({ status: 'NotStarted', startedAt: null, pausedAt: null, accumulatedPausedMs: 0, reviewRequiredAt: null, endedAt: null, stopReason: null });
function normalizeString(value) {
    if (value === null || value === undefined) {
        return null;
    }
    const normalized = String(value).trim();
    return normalized === '' ? null : normalized;
}
function normalizeSource(source) {
    const normalized = normalizeString(source);
    if (normalized === 'Custom GPT' ||
        normalized === 'Manual' ||
        normalized === 'Imported' ||
        normalized === 'Other') {
        return normalized;
    }
    return 'Imported';
}
function createWorkoutId() {
    const randomSuffix = Math.random()
        .toString(36)
        .substring(2, 8);
    return `imported_workout_${Date.now()}_${randomSuffix}`;
}
class WorkoutCreateService {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(userId, payload) {
        if (!userId || userId.trim() === '') {
            throw new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.');
        }
        const importRequestId = normalizeString(payload.importRequestId);
        if (!importRequestId) {
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid importRequestId.');
        }
        const serialized = (0, workoutImportCore_1.sanitizeAndSerializePayload)(payload);
        const payloadHash = await (0, workoutImportCore_1.computeSha256)(serialized);
        const proposedWorkoutId = createWorkoutId();
        const createdAtIso = new Date().toISOString();
        return this.db.runTransaction(async (transaction) => {
            const userRef = this.db.collection('users').doc(userId);
            const receiptRef = userRef
                .collection('workoutImports')
                .doc(importRequestId);
            const receiptSnapshot = await transaction.get(receiptRef);
            if (receiptSnapshot.exists) {
                const receipt = receiptSnapshot.data() ?? {};
                if (receipt.payloadHash === payloadHash) {
                    return {
                        success: true,
                        status: 'already_created',
                        schemaVersion: '1.0',
                        importRequestId,
                        workoutId: String(receipt.workoutId),
                        payloadHash,
                        workoutStatus: 'Planned',
                        operations: {
                            workoutsCreated: 0,
                            exercisesCreated: 0,
                            setsCreated: 0,
                            receiptsCreated: 0,
                            total: 0
                        },
                        createdAt: typeof receipt.createdAt?.toDate === 'function'
                            ? receipt.createdAt.toDate().toISOString()
                            : createdAtIso
                    };
                }
                throw new apiErrors_1.ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This importRequestId has already been used with a different workout payload.');
            }
            const plannedSameDayQuery = userRef
                .collection('workouts')
                .where('workoutStatus', '==', 'Planned')
                .where('workoutDate', '==', payload.workoutDate)
                .limit(10);
            const plannedSameDaySnapshot = await transaction.get(plannedSameDayQuery);
            if (!plannedSameDaySnapshot.empty) {
                const existingWorkoutIds = plannedSameDaySnapshot.docs.map(snapshot => snapshot.id);
                throw new apiErrors_1.ApiError(409, 'DUPLICATE_RISK', 'A Planned workout already exists for this date. Revise the existing Planned workout instead of creating another one.', [
                    {
                        path: 'workoutDate',
                        message: 'Existing same-day Planned workout detected.',
                        value: payload.workoutDate,
                        candidates: existingWorkoutIds
                    }
                ]);
            }
            const readinessId = normalizeString(payload.readinessId);
            const locationSnapshot = await this.resolveLocationSnapshot(transaction, userId, readinessId);
            const exerciseCount = payload.exercises.length;
            const setCount = payload.exercises.reduce((sum, exercise) => sum + (exercise.sets?.length ?? 0), 0);
            const totalOperations = 1 + exerciseCount + setCount + 1;
            if (totalOperations > 500) {
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`);
            }
            const workoutId = proposedWorkoutId;
            const workoutRef = userRef
                .collection('workouts')
                .doc(workoutId);
            transaction.set(workoutRef, {
                workoutId,
                workoutName: payload.workoutName,
                workoutDate: payload.workoutDate,
                workoutType: payload.workoutType,
                workoutStatus: 'Planned',
                planVersion: 1,
                startedAt: null,
                completedAt: null,
                readinessId,
                trainingLocationId: locationSnapshot.trainingLocationId,
                trainingLocationNameSnapshot: locationSnapshot.trainingLocationNameSnapshot,
                equipmentIdsSnapshot: locationSnapshot.equipmentIdsSnapshot,
                loadCapabilitiesSnapshot: locationSnapshot.loadCapabilitiesSnapshot,
                sessionRPE: null,
                howFeltPainIssues: '',
                workoutNotes: '',
                coachSummary: payload.coachSummary || '',
                warmupPlan: normalizeString(payload.warmupPlan),
                cooldownPlan: normalizeString(payload.cooldownPlan),
                source: normalizeSource(payload.source),
                schemaVersion: '3.0',
                createdAt: firestore_1.FieldValue.serverTimestamp(),
                updatedAt: firestore_1.FieldValue.serverTimestamp()
            });
            payload.exercises.forEach((exercise, exerciseIndex) => {
                const workoutExerciseId = `ex_${exercise.exerciseId}_${exerciseIndex}`;
                const exerciseRef = workoutRef
                    .collection('exercises')
                    .doc(workoutExerciseId);
                transaction.set(exerciseRef, {
                    workoutExerciseId,
                    exerciseId: exercise.exerciseId,
                    exerciseNameSnapshot: exercise.exerciseNameSnapshot,
                    exerciseOrder: exercise.exerciseOrder,
                    targetSets: exercise.targetSets ?? null,
                    targetReps: exercise.targetReps
                        ? String(exercise.targetReps)
                        : null,
                    targetDurationSec: exercise.targetDurationSec ?? null,
                    recommendedRestSec: exercise.recommendedRestSec ?? null,
                    restBetweenExercisesSec: exercise.restBetweenExercisesSec ?? null,
                    restBetweenRoundsSec: exercise.restBetweenRoundsSec ?? null,
                    restAfterExerciseSec: exercise.restAfterExerciseSec ?? null,
                    targetLoadValue: exercise.targetLoadValue ?? null,
                    targetLoadUnit: exercise.targetLoadUnit ?? null,
                    targetLoadType: exercise.targetLoadType ?? null,
                    targetRPE: exercise.targetRPE ?? null,
                    displayedTechniqueCue: exercise.displayedTechniqueCue ?? null,
                    sessionCoaching: exercise.sessionCoaching ?? null,
                    blockLabel: exercise.blockLabel ?? null,
                    blockType: exercise.blockType ?? null,
                    blockOrder: exercise.blockOrder ?? null,
                    exerciseOrderInBlock: exercise.exerciseOrderInBlock ?? null,
                    nextSessionAdjustment: exercise.nextSessionAdjustment ?? null,
                    substitutedFromExerciseId: exercise.substitutedFromExerciseId ?? null,
                    substitutionReason: exercise.substitutionReason ?? null,
                    legacyCoachNotes: exercise.legacyCoachNotes ?? null
                });
                for (const set of exercise.sets ?? []) {
                    const setId = `set_${set.setNumber}`;
                    const setRef = exerciseRef
                        .collection('sets')
                        .doc(setId);
                    transaction.set(setRef, {
                        setId,
                        setNumber: set.setNumber,
                        actualLoadValue: set.actualLoadValue ?? null,
                        actualLoadUnit: set.actualLoadUnit ?? null,
                        actualLoadType: set.actualLoadType ?? null,
                        actualReps: set.actualReps ?? null,
                        actualDurationSec: set.actualDurationSec ?? null,
                        actualRPE: set.actualRPE ?? null,
                        completionStatus: set.completionStatus || 'Pending',
                        substitutionNotes: set.substitutionNotes ?? '',
                        notes: set.notes ?? '',
                        completedAt: null,
                        updatedAt: firestore_1.FieldValue.serverTimestamp()
                    });
                }
            });
            transaction.set(receiptRef, {
                importRequestId,
                workoutId,
                payloadHash,
                status: 'Completed',
                schemaVersion: '1.0',
                createdAt: firestore_1.FieldValue.serverTimestamp()
            });
            return {
                success: true,
                status: 'created',
                schemaVersion: '1.0',
                importRequestId,
                workoutId,
                payloadHash,
                workoutStatus: 'Planned',
                operations: {
                    workoutsCreated: 1,
                    exercisesCreated: exerciseCount,
                    setsCreated: setCount,
                    receiptsCreated: 1,
                    total: totalOperations
                },
                createdAt: createdAtIso
            };
        });
    }
    /** Persists a validated nested schema-4 prescription without legacy flattening. */
    async createSchema4(userId, plan) {
        if (!userId || userId.trim() === '')
            throw new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.');
        const importRequestId = normalizeString(plan.importRequestId);
        if (!importRequestId)
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid importRequestId.');
        const payloadHash = await (0, workoutImportCore_1.computeSha256)((0, workoutImportCore_1.sanitizeAndSerializeSchema4MappedPlan)(plan));
        const proposedWorkoutId = createWorkoutId();
        const createdAtIso = new Date().toISOString();
        return this.db.runTransaction(async (transaction) => {
            const userRef = this.db.collection('users').doc(userId);
            const receiptRef = userRef.collection('workoutImports').doc(importRequestId);
            const receiptSnapshot = await transaction.get(receiptRef);
            if (receiptSnapshot.exists) {
                const receipt = receiptSnapshot.data() ?? {};
                if (receipt.payloadHash === payloadHash && receipt.schemaVersion === '4.0')
                    return { success: true, status: 'already_created', schemaVersion: '1.0', workoutSchemaVersion: '4.0', importRequestId, workoutId: String(receipt.workoutId), payloadHash, workoutStatus: 'Planned', operations: { workoutsCreated: 0, blocksCreated: 0, exercisesCreated: 0, setsCreated: 0, receiptsCreated: 0, total: 0 }, createdAt: typeof receipt.createdAt?.toDate === 'function' ? receipt.createdAt.toDate().toISOString() : createdAtIso };
                throw new apiErrors_1.ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This importRequestId has already been used with a different workout payload.');
            }
            const sameDay = await transaction.get(userRef.collection('workouts').where('workoutStatus', '==', 'Planned').where('workoutDate', '==', plan.workoutDate).limit(10));
            if (!sameDay.empty)
                throw new apiErrors_1.ApiError(409, 'DUPLICATE_RISK', 'A Planned workout already exists for this date. Revise the existing Planned workout instead of creating another one.', [{ path: 'workoutDate', message: 'Existing same-day Planned workout detected.', value: plan.workoutDate, candidates: sameDay.docs.map(snapshot => snapshot.id) }]);
            const locationSnapshot = await this.resolveLocationSnapshot(transaction, userId, plan.readinessId);
            const exerciseCount = plan.blocks.reduce((sum, block) => sum + block.exercises.length, 0);
            const setCount = plan.blocks.reduce((sum, block) => sum + block.exercises.reduce((inner, exercise) => inner + exercise.targetSets, 0), 0);
            const totalOperations = 1 + plan.blocks.length + exerciseCount + setCount + 1;
            if (totalOperations > 500)
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`);
            const workoutId = proposedWorkoutId;
            const workoutRef = userRef.collection('workouts').doc(workoutId);
            const workoutDocument = { workoutId, workoutName: plan.workoutName, workoutDate: plan.workoutDate, workoutType: plan.workoutType, workoutStatus: 'Planned', planVersion: 1, startedAt: null, completedAt: null, readinessId: plan.readinessId, trainingLocationId: locationSnapshot.trainingLocationId, trainingLocationNameSnapshot: locationSnapshot.trainingLocationNameSnapshot, equipmentIdsSnapshot: locationSnapshot.equipmentIdsSnapshot, loadCapabilitiesSnapshot: locationSnapshot.loadCapabilitiesSnapshot, sessionRPE: null, howFeltPainIssues: '', workoutNotes: '', coachSummary: plan.coachSummary, warmupPlan: plan.warmupPlan, cooldownPlan: plan.cooldownPlan, source: normalizeSource(plan.source), schemaVersion: '4.0', activeProtocolOwner: null, createdAt: firestore_1.FieldValue.serverTimestamp(), updatedAt: firestore_1.FieldValue.serverTimestamp() };
            transaction.set(workoutRef, workoutDocument);
            let globalExerciseOrder = 1;
            for (const block of plan.blocks) {
                const blockId = `block_${block.blockOrder}`;
                const blockDocument = { blockId, blockOrder: block.blockOrder, blockLabel: block.blockLabel, blockType: block.blockType, restBetweenExercisesSec: block.restBetweenExercisesSec, restBetweenRoundsSec: block.restBetweenRoundsSec, protocol: block.protocol, ...(block.protocol ? { execution: initialBlockExecution() } : {}), createdAt: firestore_1.FieldValue.serverTimestamp(), updatedAt: firestore_1.FieldValue.serverTimestamp() };
                transaction.set(workoutRef.collection('blocks').doc(blockId), blockDocument);
                for (const exercise of block.exercises) {
                    const workoutExerciseId = `ex_${block.blockOrder}_${exercise.exerciseOrderInBlock}_${exercise.exerciseId}`;
                    const exerciseRef = workoutRef.collection('exercises').doc(workoutExerciseId);
                    const exerciseDocument = { workoutExerciseId, blockId, exerciseId: exercise.exerciseId, exerciseNameSnapshot: exercise.exerciseNameSnapshot, exerciseOrder: globalExerciseOrder++, exerciseOrderInBlock: exercise.exerciseOrderInBlock, targetSets: exercise.targetSets, targetReps: exercise.targetReps, targetDurationSec: exercise.targetDurationSec, targetLoadValue: exercise.targetLoadValue, targetLoadUnit: exercise.targetLoadUnit, targetLoadType: exercise.targetLoadType, targetRPE: exercise.targetRPE, recommendedRestSec: exercise.recommendedRestSec, restAfterExerciseSec: exercise.restAfterExerciseSec, coachingCues: exercise.coachingCues, exerciseNotes: '', lifecycle: { status: 'NotStarted' }, substitutedFromExerciseId: null, substitutionReason: null };
                    transaction.set(exerciseRef, exerciseDocument);
                    for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber++) {
                        const prescription = exercise.setPrescriptions.find(item => item.setNumber === setNumber) ?? null;
                        const setDocument = { setId: `set_${setNumber}`, setNumber, intraSetProtocol: prescription?.protocol ?? null, ...(prescription ? { intraSetExecution: initialFixedIntraSetExecution() } : {}), actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, updatedAt: firestore_1.FieldValue.serverTimestamp() };
                        transaction.set(exerciseRef.collection('sets').doc(`set_${setNumber}`), setDocument);
                    }
                }
            }
            transaction.set(receiptRef, { importRequestId, workoutId, payloadHash, status: 'Completed', schemaVersion: '4.0', createdAt: firestore_1.FieldValue.serverTimestamp() });
            return { success: true, status: 'created', schemaVersion: '1.0', workoutSchemaVersion: '4.0', importRequestId, workoutId, payloadHash, workoutStatus: 'Planned', operations: { workoutsCreated: 1, blocksCreated: plan.blocks.length, exercisesCreated: exerciseCount, setsCreated: setCount, receiptsCreated: 1, total: totalOperations }, createdAt: createdAtIso };
        });
    }
    async resolveLocationSnapshot(transaction, userId, readinessId) {
        const userRef = this.db.collection('users').doc(userId);
        let locationId = null;
        if (readinessId) {
            const readinessRef = userRef
                .collection('readiness')
                .doc(readinessId);
            const readinessSnapshot = await transaction.get(readinessRef);
            if (readinessSnapshot.exists) {
                locationId = normalizeString(readinessSnapshot.data()?.trainingLocationId);
            }
        }
        if (!locationId) {
            const settingsRef = userRef
                .collection('settings')
                .doc('training');
            const settingsSnapshot = await transaction.get(settingsRef);
            if (settingsSnapshot.exists) {
                locationId = normalizeString(settingsSnapshot.data()
                    ?.defaultTrainingLocationId);
            }
        }
        if (!locationId) {
            throw new apiErrors_1.ApiError(400, 'LOCATION_REQUIRED', 'No training location is available. Select a location in Readiness or configure a default location in Settings.');
        }
        const locationRef = userRef
            .collection('trainingLocations')
            .doc(locationId);
        const locationSnapshot = await transaction.get(locationRef);
        if (!locationSnapshot.exists) {
            throw new apiErrors_1.ApiError(400, 'LOCATION_INVALID', 'The selected training location no longer exists.');
        }
        const location = locationSnapshot.data() ?? {};
        if (location.isActive === false) {
            throw new apiErrors_1.ApiError(400, 'LOCATION_INVALID', 'The selected training location is inactive.');
        }
        return {
            trainingLocationId: normalizeString(location.locationId) ??
                locationRef.id,
            trainingLocationNameSnapshot: normalizeString(location.name) ??
                'Unnamed Location',
            equipmentIdsSnapshot: Array.isArray(location.equipmentIds)
                ? [...location.equipmentIds]
                : [],
            loadCapabilitiesSnapshot: {
                dumbbells: {
                    minLb: location.loadCapabilities?.dumbbells
                        ?.minLb ?? null,
                    maxLb: location.loadCapabilities?.dumbbells
                        ?.maxLb ?? null,
                    incrementLb: location.loadCapabilities?.dumbbells
                        ?.incrementLb ?? null
                },
                kettlebells: {
                    weightsKg: Array.isArray(location.loadCapabilities?.kettlebells
                        ?.weightsKg)
                        ? [
                            ...location.loadCapabilities
                                .kettlebells.weightsKg
                        ]
                        : []
                },
                weightPlates: {
                    maxTotalLoadLb: location.loadCapabilities?.weightPlates
                        ?.maxTotalLoadLb ?? null
                }
            }
        };
    }
}
exports.WorkoutCreateService = WorkoutCreateService;
//# sourceMappingURL=workoutCreateService.js.map