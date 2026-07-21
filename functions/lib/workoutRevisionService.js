"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkoutRevisionService = void 0;
const firestore_1 = require("firebase-admin/firestore");
const workoutImportCore_1 = require("./shared/workoutImportCore");
const apiErrors_1 = require("./apiErrors");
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
function toIsoString(value, fallback) {
    if (value &&
        typeof value.toDate === 'function') {
        return value.toDate().toISOString();
    }
    return fallback;
}
class WorkoutRevisionService {
    db;
    constructor(db) {
        this.db = db;
    }
    async revise(userId, workoutId, revisionRequestId, expectedPlanVersion, payload) {
        if (!userId || userId.trim() === '') {
            throw new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.');
        }
        const normalizedWorkoutId = normalizeString(workoutId);
        const normalizedRevisionRequestId = normalizeString(revisionRequestId);
        if (!normalizedWorkoutId) {
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid workoutId.');
        }
        if (!normalizedRevisionRequestId) {
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid revisionRequestId.');
        }
        if (!Number.isInteger(expectedPlanVersion) ||
            expectedPlanVersion < 1) {
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'expectedPlanVersion must be a positive integer.');
        }
        const canonicalPayload = (0, workoutImportCore_1.sanitizeAndSerializePayload)(payload);
        const payloadHash = await (0, workoutImportCore_1.computeSha256)((0, workoutImportCore_1.stableSerialize)({
            workoutId: normalizedWorkoutId,
            expectedPlanVersion,
            workout: canonicalPayload
        }));
        const revisedAtIso = new Date().toISOString();
        return this.db.runTransaction(async (transaction) => {
            const userRef = this.db.collection('users').doc(userId);
            const receiptRef = userRef
                .collection('workoutRevisions')
                .doc(normalizedRevisionRequestId);
            const workoutRef = userRef
                .collection('workouts')
                .doc(normalizedWorkoutId);
            const workoutSnapshot = await transaction.get(workoutRef);
            if (!workoutSnapshot.exists) {
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'The workout to revise was not found.', [
                    {
                        path: 'workoutId',
                        message: 'Workout does not exist.',
                        value: normalizedWorkoutId
                    }
                ]);
            }
            const currentWorkout = workoutSnapshot.data() ?? {};
            if (currentWorkout.schemaVersion === '4.0') {
                throw new apiErrors_1.ApiError(409, 'VALIDATION_ERROR', 'Schema-4 workouts must be revised with a schema-4 replacement plan.');
            }
            if (currentWorkout.schemaVersion !== '3.0') {
                throw new apiErrors_1.ApiError(409, 'VALIDATION_ERROR', 'Workout has an unsupported schema version and cannot be revised.');
            }
            const receiptSnapshot = await transaction.get(receiptRef);
            if (receiptSnapshot.exists) {
                const receipt = receiptSnapshot.data() ?? {};
                if (receipt.payloadHash === payloadHash) {
                    return {
                        success: true,
                        status: 'already_revised',
                        schemaVersion: '1.0',
                        revisionRequestId: normalizedRevisionRequestId,
                        workoutId: String(receipt.workoutId),
                        payloadHash,
                        workoutStatus: 'Planned',
                        previousPlanVersion: Number(receipt.previousPlanVersion),
                        planVersion: Number(receipt.planVersion),
                        operations: {
                            exercisesDeleted: 0,
                            setsDeleted: 0,
                            exercisesCreated: 0,
                            setsCreated: 0,
                            revisionReceiptsCreated: 0,
                            total: 0
                        },
                        revisedAt: toIsoString(receipt.revisedAt, revisedAtIso)
                    };
                }
                throw new apiErrors_1.ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This revisionRequestId has already been used with a different workout revision payload.');
            }
            if (currentWorkout.workoutStatus !== 'Planned') {
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Only Planned workouts may be revised.', [
                    {
                        path: 'workoutStatus',
                        message: 'Workout status must be Planned before revision.',
                        value: currentWorkout.workoutStatus
                    }
                ]);
            }
            const currentPlanVersion = Number(currentWorkout.planVersion);
            if (!Number.isInteger(currentPlanVersion) ||
                currentPlanVersion !== expectedPlanVersion) {
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'The workout plan has changed since this revision was prepared.', [
                    {
                        path: 'expectedPlanVersion',
                        message: 'Expected plan version does not match the current workout plan version.',
                        value: expectedPlanVersion,
                        candidates: [
                            String(currentWorkout.planVersion)
                        ]
                    }
                ]);
            }
            const plannedSameDayQuery = userRef
                .collection('workouts')
                .where('workoutStatus', '==', 'Planned')
                .where('workoutDate', '==', payload.workoutDate)
                .limit(10);
            const plannedSameDaySnapshot = await transaction.get(plannedSameDayQuery);
            const conflictingWorkoutIds = plannedSameDaySnapshot.docs
                .map(snapshot => snapshot.id)
                .filter(id => id !== normalizedWorkoutId);
            if (conflictingWorkoutIds.length > 0) {
                throw new apiErrors_1.ApiError(409, 'DUPLICATE_RISK', 'Another Planned workout already exists for this date.', [
                    {
                        path: 'workoutDate',
                        message: 'Existing same-day Planned workout detected.',
                        value: payload.workoutDate,
                        candidates: conflictingWorkoutIds
                    }
                ]);
            }
            const exercisesRef = workoutRef.collection('exercises');
            const existingExercisesSnapshot = await transaction.get(exercisesRef);
            const existingExerciseDocuments = existingExercisesSnapshot.docs;
            const existingSetDocuments = [];
            for (const exerciseDocument of existingExerciseDocuments) {
                const setsSnapshot = await transaction.get(exerciseDocument.ref.collection('sets'));
                for (const setDocument of setsSnapshot.docs) {
                    existingSetDocuments.push({
                        ref: setDocument.ref
                    });
                }
            }
            const readinessId = normalizeString(payload.readinessId);
            const locationSnapshot = await this.resolveLocationSnapshot(transaction, userId, readinessId);
            const exercisesDeleted = existingExerciseDocuments.length;
            const setsDeleted = existingSetDocuments.length;
            const exercisesCreated = payload.exercises.length;
            const setsCreated = payload.exercises.reduce((sum, exercise) => sum + (exercise.sets?.length ?? 0), 0);
            const totalOperations = setsDeleted +
                exercisesDeleted +
                1 +
                exercisesCreated +
                setsCreated +
                1;
            if (totalOperations > 500) {
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`);
            }
            for (const setDocument of existingSetDocuments) {
                transaction.delete(setDocument.ref);
            }
            for (const exerciseDocument of existingExerciseDocuments) {
                transaction.delete(exerciseDocument.ref);
            }
            const nextPlanVersion = currentPlanVersion + 1;
            transaction.set(workoutRef, {
                ...currentWorkout,
                workoutId: normalizedWorkoutId,
                workoutName: payload.workoutName,
                workoutDate: payload.workoutDate,
                workoutType: payload.workoutType,
                workoutStatus: 'Planned',
                planVersion: nextPlanVersion,
                readinessId,
                trainingLocationId: locationSnapshot.trainingLocationId,
                trainingLocationNameSnapshot: locationSnapshot.trainingLocationNameSnapshot,
                equipmentIdsSnapshot: locationSnapshot.equipmentIdsSnapshot,
                loadCapabilitiesSnapshot: locationSnapshot.loadCapabilitiesSnapshot,
                coachSummary: payload.coachSummary || '',
                warmupPlan: normalizeString(payload.warmupPlan),
                cooldownPlan: normalizeString(payload.cooldownPlan),
                source: normalizeSource(payload.source),
                schemaVersion: '3.0',
                updatedAt: firestore_1.FieldValue.serverTimestamp()
            });
            payload.exercises.forEach((exercise, exerciseIndex) => {
                const workoutExerciseId = `ex_${exercise.exerciseId}_${exerciseIndex}`;
                const exerciseRef = exercisesRef.doc(workoutExerciseId);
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
                revisionRequestId: normalizedRevisionRequestId,
                workoutId: normalizedWorkoutId,
                payloadHash,
                previousPlanVersion: currentPlanVersion,
                planVersion: nextPlanVersion,
                status: 'Completed',
                schemaVersion: '1.0',
                revisedAt: firestore_1.FieldValue.serverTimestamp()
            });
            return {
                success: true,
                status: 'revised',
                schemaVersion: '1.0',
                revisionRequestId: normalizedRevisionRequestId,
                workoutId: normalizedWorkoutId,
                payloadHash,
                workoutStatus: 'Planned',
                previousPlanVersion: currentPlanVersion,
                planVersion: nextPlanVersion,
                operations: {
                    exercisesDeleted,
                    setsDeleted,
                    exercisesCreated,
                    setsCreated,
                    revisionReceiptsCreated: 1,
                    total: totalOperations
                },
                revisedAt: revisedAtIso
            };
        });
    }
    /** Full-replacement revision for the authoritative nested schema-4 plan. */
    async reviseSchema4(userId, workoutId, revisionRequestId, expectedPlanVersion, plan) {
        const normalizedWorkoutId = normalizeString(workoutId), requestId = normalizeString(revisionRequestId);
        if (!userId?.trim())
            throw new apiErrors_1.ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.');
        if (!normalizedWorkoutId || !requestId || !Number.isInteger(expectedPlanVersion) || expectedPlanVersion < 1)
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid schema-4 revision request.');
        const payloadHash = await (0, workoutImportCore_1.computeSha256)((0, workoutImportCore_1.stableSerialize)({ workoutId: normalizedWorkoutId, expectedPlanVersion, workout: (0, workoutImportCore_1.sanitizeAndSerializeSchema4MappedPlan)(plan) }));
        const revisedAtIso = new Date().toISOString();
        return this.db.runTransaction(async (transaction) => {
            const userRef = this.db.collection('users').doc(userId), workoutRef = userRef.collection('workouts').doc(normalizedWorkoutId), receiptRef = userRef.collection('workoutRevisions').doc(requestId);
            const workout = await transaction.get(workoutRef);
            if (!workout.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'The workout to revise was not found.');
            const current = workout.data() ?? {};
            const version = Number(current.planVersion);
            if (current.schemaVersion !== '4.0')
                throw new apiErrors_1.ApiError(409, 'VALIDATION_ERROR', 'Schema-3 workouts must be revised with a schema-3 replacement plan.');
            const receipt = await transaction.get(receiptRef);
            if (receipt.exists) {
                const data = receipt.data() ?? {};
                if (data.payloadHash === payloadHash && data.schemaVersion === '4.0')
                    return { success: true, status: 'already_revised', schemaVersion: '1.0', workoutSchemaVersion: '4.0', revisionRequestId: requestId, workoutId: normalizedWorkoutId, payloadHash, workoutStatus: 'Planned', previousPlanVersion: Number(data.previousPlanVersion), planVersion: Number(data.planVersion), operations: { workoutsUpdated: 0, blocksDeleted: 0, blocksCreated: 0, exercisesDeleted: 0, setsDeleted: 0, exercisesCreated: 0, setsCreated: 0, revisionReceiptsCreated: 0, total: 0 }, revisedAt: toIsoString(data.revisedAt, revisedAtIso) };
                throw new apiErrors_1.ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This revisionRequestId has already been used with a different workout revision payload.');
            }
            if (current.workoutStatus !== 'Planned')
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Only Planned workouts may be revised.');
            if (version !== expectedPlanVersion)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'The workout plan has changed since this revision was prepared.');
            const others = await transaction.get(userRef.collection('workouts').where('workoutStatus', '==', 'Planned').where('workoutDate', '==', plan.workoutDate).limit(10));
            if (others.docs.some(d => d.id !== normalizedWorkoutId))
                throw new apiErrors_1.ApiError(409, 'DUPLICATE_RISK', 'Another Planned workout already exists for this date.');
            const blocks = await transaction.get(workoutRef.collection('blocks')), exercises = await transaction.get(workoutRef.collection('exercises'));
            const sets = [];
            for (const exercise of exercises.docs) {
                const snap = await transaction.get(exercise.ref.collection('sets'));
                sets.push(...snap.docs);
            }
            const location = await this.resolveLocationSnapshot(transaction, userId, plan.readinessId);
            const exercisesCreated = plan.blocks.reduce((n, b) => n + b.exercises.length, 0), setsCreated = plan.blocks.reduce((n, b) => n + b.exercises.reduce((m, e) => m + e.targetSets, 0), 0);
            const total = blocks.docs.length + sets.length + exercises.docs.length + 1 + plan.blocks.length + exercisesCreated + setsCreated + 1;
            if (total > 500)
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${total}) exceeds the Firestore limit of 500.`);
            for (const set of sets)
                transaction.delete(set.ref);
            for (const exercise of exercises.docs)
                transaction.delete(exercise.ref);
            for (const block of blocks.docs)
                transaction.delete(block.ref);
            transaction.set(workoutRef, { ...current, workoutName: plan.workoutName, workoutDate: plan.workoutDate, workoutType: plan.workoutType, planVersion: version + 1, readinessId: plan.readinessId, trainingLocationId: location.trainingLocationId, trainingLocationNameSnapshot: location.trainingLocationNameSnapshot, equipmentIdsSnapshot: location.equipmentIdsSnapshot, loadCapabilitiesSnapshot: location.loadCapabilitiesSnapshot, coachSummary: plan.coachSummary, warmupPlan: plan.warmupPlan, cooldownPlan: plan.cooldownPlan, source: normalizeSource(plan.source), schemaVersion: '4.0', activeProtocolOwner: null, updatedAt: firestore_1.FieldValue.serverTimestamp() });
            let order = 1;
            for (const block of plan.blocks) {
                const blockId = `block_${block.blockOrder}`;
                transaction.set(workoutRef.collection('blocks').doc(blockId), { blockId, blockOrder: block.blockOrder, blockLabel: block.blockLabel, blockType: block.blockType, restBetweenExercisesSec: block.restBetweenExercisesSec, restBetweenRoundsSec: block.restBetweenRoundsSec, protocol: block.protocol, ...(block.protocol ? { execution: { status: 'NotStarted', startedAt: null, pausedAt: null, accumulatedPausedMs: 0, reviewRequiredAt: null, endedAt: null, stopReason: null } } : {}), createdAt: firestore_1.FieldValue.serverTimestamp(), updatedAt: firestore_1.FieldValue.serverTimestamp() });
                for (const ex of block.exercises) {
                    const id = `ex_${block.blockOrder}_${ex.exerciseOrderInBlock}_${ex.exerciseId}`, ref = workoutRef.collection('exercises').doc(id);
                    transaction.set(ref, { workoutExerciseId: id, blockId, exerciseId: ex.exerciseId, exerciseNameSnapshot: ex.exerciseNameSnapshot, exerciseOrder: order++, exerciseOrderInBlock: ex.exerciseOrderInBlock, targetSets: ex.targetSets, targetReps: ex.targetReps, targetDurationSec: ex.targetDurationSec, targetLoadValue: ex.targetLoadValue, targetLoadUnit: ex.targetLoadUnit, targetLoadType: ex.targetLoadType, targetRPE: ex.targetRPE, recommendedRestSec: ex.recommendedRestSec, restAfterExerciseSec: ex.restAfterExerciseSec, coachingCues: ex.coachingCues, exerciseNotes: '', lifecycle: { status: 'NotStarted' }, substitutedFromExerciseId: null, substitutionReason: null });
                    for (let n = 1; n <= ex.targetSets; n++) {
                        const p = ex.setPrescriptions.find(x => x.setNumber === n);
                        transaction.set(ref.collection('sets').doc(`set_${n}`), { setId: `set_${n}`, setNumber: n, intraSetProtocol: p?.protocol ?? null, ...(p ? { intraSetExecution: { status: 'NotStarted', startedAt: null, pausedAt: null, accumulatedPausedMs: 0, reviewRequiredAt: null, endedAt: null, stopReason: null } } : {}), actualLoadValue: null, actualLoadUnit: null, actualLoadType: null, actualReps: null, actualDurationSec: null, actualRPE: null, updatedAt: firestore_1.FieldValue.serverTimestamp() });
                    }
                }
            }
            transaction.set(receiptRef, { revisionRequestId: requestId, workoutId: normalizedWorkoutId, payloadHash, previousPlanVersion: version, planVersion: version + 1, status: 'Completed', schemaVersion: '4.0', revisedAt: firestore_1.FieldValue.serverTimestamp() });
            return { success: true, status: 'revised', schemaVersion: '1.0', workoutSchemaVersion: '4.0', revisionRequestId: requestId, workoutId: normalizedWorkoutId, payloadHash, workoutStatus: 'Planned', previousPlanVersion: version, planVersion: version + 1, operations: { workoutsUpdated: 1, blocksDeleted: blocks.docs.length, blocksCreated: plan.blocks.length, exercisesDeleted: exercises.docs.length, setsDeleted: sets.length, exercisesCreated, setsCreated, revisionReceiptsCreated: 1, total }, revisedAt: revisedAtIso };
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
exports.WorkoutRevisionService = WorkoutRevisionService;
//# sourceMappingURL=workoutRevisionService.js.map