"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProtocolRuntimeService = void 0;
const protocols_1 = require("./shared/protocols");
const apiErrors_1 = require("./apiErrors");
const validId = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
function toAttempt(data) {
    return {
        attemptId: String(data.attemptId),
        scope: data.scope,
        ownerId: String(data.ownerId),
        state: data.state,
        startedAtMs: Number(data.startedAtMs),
        pausedAtMs: data.pausedAtMs === null || data.pausedAtMs === undefined ? null : Number(data.pausedAtMs),
        accumulatedPauseMs: Number(data.accumulatedPauseMs ?? 0),
        boundaryAtMs: data.boundaryAtMs === null || data.boundaryAtMs === undefined ? null : Number(data.boundaryAtMs),
        resolvedAtMs: data.resolvedAtMs === null || data.resolvedAtMs === undefined ? null : Number(data.resolvedAtMs),
        cancelledAtMs: data.cancelledAtMs === null || data.cancelledAtMs === undefined ? null : Number(data.cancelledAtMs),
        manualPosition: data.manualPosition === null || data.manualPosition === undefined ? null : Number(data.manualPosition),
    };
}
function ownerIdentity(owner) {
    if (owner.scope === 'Block')
        return owner.blockId;
    return `${owner.blockId}/${owner.exerciseId}/${owner.setId}`;
}
function ownerReference(workoutRef, owner) {
    if (!validId(owner.blockId))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'owner.blockId is invalid.');
    const blockRef = workoutRef.collection('blocks').doc(owner.blockId);
    if (owner.scope === 'Block')
        return blockRef;
    if (!validId(owner.exerciseId) || !validId(owner.setId))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Set protocol owners require valid exerciseId and setId values.');
    return blockRef.collection('exercises').doc(owner.exerciseId).collection('sets').doc(owner.setId);
}
function validateActuals(actuals) {
    if (actuals === undefined || actuals === null)
        return [];
    if (!Array.isArray(actuals) || actuals.length > 50)
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'actuals must be an array with at most 50 entries.');
    return actuals.map((raw, index) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}] must be an object.`);
        const item = raw;
        if (!Number.isInteger(item.exerciseOrderInBlock) || Number(item.exerciseOrderInBlock) < 1)
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].exerciseOrderInBlock is invalid.`);
        for (const key of ['actualReps', 'actualDurationSec'])
            if (item[key] !== undefined && item[key] !== null && (!Number.isInteger(item[key]) || Number(item[key]) < 0))
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].${key} must be a non-negative integer.`);
        if (item.actualLoadValue !== undefined && item.actualLoadValue !== null && (typeof item.actualLoadValue !== 'number' || !Number.isFinite(item.actualLoadValue)))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualLoadValue must be numeric.`);
        if (item.actualRPE !== undefined && item.actualRPE !== null && (typeof item.actualRPE !== 'number' || item.actualRPE < 1 || item.actualRPE > 10))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualRPE must be from 1 through 10.`);
        if (item.notes !== undefined && (typeof item.notes !== 'string' || item.notes.length > 2048))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].notes is too long.`);
        return item;
    });
}
function resultPayload(category, attempt, protocol, exerciseCount, nowMs, actuals) {
    const view = attempt ? (0, protocols_1.deriveProtocolView)(protocol, attempt, exerciseCount, nowMs) : null;
    return {
        category,
        attemptId: attempt?.attemptId ?? null,
        resolvedAtMs: nowMs,
        boundary: view ? (0, protocols_1.boundaryFromView)(view) : null,
        actuals,
        unitStatuses: category === 'AsPrescribed' ? ['Recorded'] : category === 'Skipped' ? ['Skipped'] : ['Recorded', 'Unrecorded'],
    };
}
class ProtocolRuntimeService {
    db;
    constructor(db) {
        this.db = db;
    }
    async startWorkout(userId, workoutId) {
        if (!validId(workoutId))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'workoutId is invalid.');
        const workoutRef = this.db.doc(`users/${userId}/workouts/${workoutId}`);
        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(workoutRef);
            if (!snapshot.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'Workout was not found.');
            const workout = snapshot.data() ?? {};
            if (workout.schemaVersion !== '4.0')
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This callable only starts schema-4 workouts.');
            if (workout.workoutStatus === 'In Progress')
                return { workoutStatus: 'In Progress', startedAtMs: Number(workout.startedAtMs ?? Date.now()) };
            if (workout.workoutStatus !== 'Planned')
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Only a Planned workout can be started.');
            const nowMs = Date.now();
            transaction.update(workoutRef, { workoutStatus: 'In Progress', startedAtMs: nowMs, startedAt: new Date(nowMs), updatedAt: new Date(nowMs) });
            return { workoutStatus: 'In Progress', startedAtMs: nowMs };
        });
    }
    async command(userId, input) {
        if (!validId(input.workoutId) || !input.owner || !['Block', 'Set'].includes(input.owner.scope))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'A valid workout and owner are required.');
        const actuals = validateActuals(input.actuals);
        const workoutRef = this.db.doc(`users/${userId}/workouts/${input.workoutId}`);
        const ownerRef = ownerReference(workoutRef, input.owner);
        const ownerId = ownerIdentity(input.owner);
        const attemptsRef = workoutRef.collection('protocolAttempts');
        return this.db.runTransaction(async (transaction) => {
            const [workoutSnapshot, ownerSnapshot] = await Promise.all([transaction.get(workoutRef), transaction.get(ownerRef)]);
            if (!workoutSnapshot.exists || !ownerSnapshot.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'Workout protocol owner was not found.');
            const workout = workoutSnapshot.data() ?? {};
            const owner = ownerSnapshot.data() ?? {};
            if (workout.schemaVersion !== '4.0')
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Protocol runtime commands require schema version 4.0.');
            if (workout.workoutStatus !== 'In Progress')
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Start the workout before controlling a protocol.');
            const protocol = owner.protocol;
            if (!protocol)
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'The selected owner has no protocol prescription.');
            const exerciseCount = input.owner.scope === 'Block'
                ? (await transaction.get(ownerRef.collection('exercises'))).size
                : 1;
            const nowMs = Date.now();
            const claim = (workout.activeProtocolClaim ?? null);
            const currentAttemptId = typeof owner.currentAttemptId === 'string' ? owner.currentAttemptId : null;
            const attemptRef = currentAttemptId ? attemptsRef.doc(currentAttemptId) : null;
            const attemptSnapshot = attemptRef ? await transaction.get(attemptRef) : null;
            const attempt = attemptSnapshot?.exists ? toAttempt(attemptSnapshot.data() ?? {}) : null;
            const clockOwning = (0, protocols_1.isClockOwningProtocol)(protocol);
            if (input.command === 'start') {
                if (attempt && !['CancelledReset', 'Resolved'].includes(attempt.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol already has an active or unresolved attempt.');
                if (clockOwning && claim && claim.ownerId !== ownerId)
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Another protocol owns the workout clock.');
                const newAttemptRef = attemptsRef.doc();
                const nextGeneration = Number(claim?.generation ?? workout.protocolClaimGeneration ?? 0) + 1;
                const newAttempt = { attemptId: newAttemptRef.id, scope: input.owner.scope, ownerId, state: 'Running', startedAtMs: nowMs, pausedAtMs: null, accumulatedPauseMs: 0, boundaryAtMs: null, resolvedAtMs: null, cancelledAtMs: null, manualPosition: null };
                transaction.set(newAttemptRef, { ...newAttempt, createdAt: new Date(nowMs), updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'Running', currentAttemptId: newAttemptRef.id, result: null, updatedAt: new Date(nowMs) });
                if (clockOwning)
                    transaction.update(workoutRef, { activeProtocolClaim: { scope: input.owner.scope, ownerId, attemptId: newAttemptRef.id, acquiredAtMs: nowMs, generation: nextGeneration }, protocolClaimGeneration: nextGeneration, updatedAt: new Date(nowMs) });
                return { attempt: newAttempt, result: null, activeProtocolClaim: clockOwning ? { scope: input.owner.scope, ownerId, attemptId: newAttemptRef.id, acquiredAtMs: nowMs, generation: nextGeneration } : claim };
            }
            if (!attempt || !attemptRef)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol has no current attempt.');
            if (clockOwning && (!claim || claim.ownerId !== ownerId || claim.attemptId !== attempt.attemptId))
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol does not own the workout clock.');
            const view = (0, protocols_1.deriveProtocolView)(protocol, attempt, Math.max(1, exerciseCount), nowMs);
            if (input.command === 'pause') {
                if (attempt.state !== 'Running' || view.state === 'AwaitingResolution')
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Only a running, unexpired protocol can be paused.');
                const updated = { ...attempt, state: 'Paused', pausedAtMs: nowMs };
                transaction.update(attemptRef, { state: updated.state, pausedAtMs: nowMs, updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'Paused', updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: claim };
            }
            if (input.command === 'resume') {
                if (attempt.state !== 'Paused')
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Only a paused protocol can be resumed.');
                const updated = { ...attempt, state: 'Running', accumulatedPauseMs: attempt.accumulatedPauseMs + nowMs - (attempt.pausedAtMs ?? nowMs), pausedAtMs: null };
                transaction.update(attemptRef, { state: updated.state, accumulatedPauseMs: updated.accumulatedPauseMs, pausedAtMs: null, updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'Running', updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: claim };
            }
            if (input.command === 'advance') {
                if (!['Running', 'Paused'].includes(attempt.state) || !Number.isInteger(input.manualPosition) || Number(input.manualPosition) < 1)
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'advance requires a running or paused manual protocol and a positive manualPosition.');
                const updated = { ...attempt, manualPosition: Number(input.manualPosition) };
                transaction.update(attemptRef, { manualPosition: updated.manualPosition, updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: claim };
            }
            if (input.command === 'cancel') {
                if (!['Running', 'Paused', 'AwaitingResolution'].includes(view.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol cannot be cancelled from its current state.');
                const updated = { ...attempt, state: 'CancelledReset', cancelledAtMs: nowMs, boundaryAtMs: nowMs, pausedAtMs: null };
                transaction.update(attemptRef, { state: updated.state, cancelledAtMs: nowMs, boundaryAtMs: nowMs, pausedAtMs: null, updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'CancelledReset', currentAttemptId: null, result: null, updatedAt: new Date(nowMs) });
                if (clockOwning)
                    transaction.update(workoutRef, { activeProtocolClaim: null, updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: clockOwning ? null : claim };
            }
            let category;
            if (input.command === 'resolve_as_prescribed') {
                const manuallyFinishable = ['ForTime', 'FixedRounds', 'Ladder', 'Chipper', 'Cluster', 'RestPause'].includes(protocol.kind) && ['Running', 'Paused'].includes(attempt.state);
                if (view.state !== 'AwaitingResolution' && !manuallyFinishable)
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'As-prescribed completion is not available from the current protocol state.');
                category = 'AsPrescribed';
            }
            else if (input.command === 'finish_early') {
                if (attempt.state !== 'Paused')
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Early finish is available only while paused.');
                category = 'EarlyPartial';
            }
            else if (input.command === 'record_exception') {
                if (!['Paused', 'AwaitingResolution'].includes(view.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Exceptions can be recorded only while paused or awaiting resolution.');
                category = 'Exception';
            }
            else if (input.command === 'skip') {
                if (!['CancelledReset', 'AwaitingResolution'].includes(view.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Only cancelled or unresolved protocol work can be skipped.');
                category = 'Skipped';
            }
            else {
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Unsupported protocol command.');
            }
            const resolvedAttempt = { ...attempt, state: 'Resolved', boundaryAtMs: attempt.pausedAtMs ?? nowMs, resolvedAtMs: nowMs, pausedAtMs: null };
            const result = resultPayload(category, resolvedAttempt, protocol, Math.max(1, exerciseCount), nowMs, actuals);
            transaction.update(attemptRef, { state: 'Resolved', boundaryAtMs: resolvedAttempt.boundaryAtMs, resolvedAtMs: nowMs, pausedAtMs: null, resultCategory: category, updatedAt: new Date(nowMs) });
            transaction.update(ownerRef, { lifecycleState: 'Resolved', currentAttemptId: attempt.attemptId, result, updatedAt: new Date(nowMs) });
            if (clockOwning)
                transaction.update(workoutRef, { activeProtocolClaim: null, updatedAt: new Date(nowMs) });
            return { attempt: resolvedAttempt, result, activeProtocolClaim: clockOwning ? null : claim };
        });
    }
    async recordExerciseNotes(userId, workoutId, blockId, exerciseId, exerciseNotes) {
        if (![workoutId, blockId, exerciseId].every(validId) || typeof exerciseNotes !== 'string' || exerciseNotes.length > 4096)
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Exercise note input is invalid.');
        const workoutRef = this.db.doc(`users/${userId}/workouts/${workoutId}`);
        const exerciseRef = workoutRef.collection('blocks').doc(blockId).collection('exercises').doc(exerciseId);
        return this.db.runTransaction(async (transaction) => {
            const [workoutSnapshot, exerciseSnapshot] = await Promise.all([transaction.get(workoutRef), transaction.get(exerciseRef)]);
            if (!workoutSnapshot.exists || !exerciseSnapshot.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'Workout exercise was not found.');
            if (workoutSnapshot.data()?.schemaVersion !== '4.0')
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Schema-4 exercise notes require a schema-4 workout.');
            transaction.update(exerciseRef, { exerciseNotes, updatedAt: new Date() });
            return { exerciseNotes };
        });
    }
    async finishWorkout(userId, workoutId, skipUnresolved, feedback) {
        if (!validId(workoutId))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'workoutId is invalid.');
        const workoutRef = this.db.doc(`users/${userId}/workouts/${workoutId}`);
        return this.db.runTransaction(async (transaction) => {
            const workoutSnapshot = await transaction.get(workoutRef);
            if (!workoutSnapshot.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'Workout was not found.');
            const workout = workoutSnapshot.data() ?? {};
            if (workout.schemaVersion !== '4.0' || workout.workoutStatus !== 'In Progress')
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Only an in-progress schema-4 workout can be finished.');
            const blocksSnapshot = await transaction.get(workoutRef.collection('blocks'));
            const unresolved = blocksSnapshot.docs.filter(block => {
                const data = block.data();
                return data.protocol && data.lifecycleState !== 'Resolved' && data.lifecycleState !== 'Skipped';
            });
            const unresolvedSets = [];
            for (const block of blocksSnapshot.docs) {
                const exercisesSnapshot = await transaction.get(block.ref.collection('exercises'));
                for (const exercise of exercisesSnapshot.docs) {
                    const setsSnapshot = await transaction.get(exercise.ref.collection('sets'));
                    unresolvedSets.push(...setsSnapshot.docs.filter(setDocument => {
                        const set = setDocument.data();
                        return set.protocol && set.lifecycleState !== 'Resolved' && set.lifecycleState !== 'Skipped';
                    }));
                }
            }
            const unresolvedAttemptRefs = [...unresolved, ...unresolvedSets]
                .map(document => document.data().currentAttemptId)
                .filter((attemptId) => typeof attemptId === 'string')
                .map(attemptId => workoutRef.collection('protocolAttempts').doc(attemptId));
            const unresolvedAttemptSnapshots = [];
            for (const attemptRef of unresolvedAttemptRefs)
                unresolvedAttemptSnapshots.push(await transaction.get(attemptRef));
            if ((unresolved.length || unresolvedSets.length) && !skipUnresolved)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Unresolved protocol work must be reviewed before finishing.', [
                    ...unresolved.map(block => ({ path: `blocks/${block.id}`, message: 'Resolve this protocol or explicitly mark it skipped.' })),
                    ...unresolvedSets.map(setDocument => ({ path: setDocument.ref.path, message: 'Resolve this set protocol or explicitly mark it skipped.' })),
                ]);
            const nowMs = Date.now();
            for (const attemptSnapshot of unresolvedAttemptSnapshots)
                if (attemptSnapshot.exists)
                    transaction.update(attemptSnapshot.ref, { state: 'Resolved', resolvedAtMs: nowMs, resultCategory: 'Skipped', updatedAt: new Date(nowMs) });
            for (const block of unresolved) {
                const data = block.data();
                transaction.update(block.ref, { lifecycleState: 'Skipped', currentAttemptId: null, result: { category: 'Skipped', attemptId: data.currentAttemptId ?? null, resolvedAtMs: nowMs, boundary: null, actuals: [], unitStatuses: ['Skipped'] }, updatedAt: new Date(nowMs) });
            }
            for (const setDocument of unresolvedSets) {
                const data = setDocument.data();
                transaction.update(setDocument.ref, { lifecycleState: 'Skipped', currentAttemptId: null, unitStatus: 'Skipped', result: { category: 'Skipped', attemptId: data.currentAttemptId ?? null, resolvedAtMs: nowMs, boundary: null, actuals: [], unitStatuses: ['Skipped'] }, updatedAt: new Date(nowMs) });
            }
            const sessionRPE = feedback.sessionRPE ?? null;
            if (sessionRPE !== null && (typeof sessionRPE !== 'number' || sessionRPE < 1 || sessionRPE > 10))
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'sessionRPE must be from 1 through 10.');
            transaction.update(workoutRef, { workoutStatus: 'Completed', completedAt: new Date(nowMs), completedAtMs: nowMs, activeProtocolClaim: null, sessionRPE, howFeltPainIssues: String(feedback.howFeltPainIssues ?? '').slice(0, 4096), workoutNotes: String(feedback.workoutNotes ?? '').slice(0, 4096), updatedAt: new Date(nowMs) });
            return { workoutStatus: 'Completed', completedAtMs: nowMs, skippedProtocolCount: unresolved.length + unresolvedSets.length };
        });
    }
}
exports.ProtocolRuntimeService = ProtocolRuntimeService;
//# sourceMappingURL=protocolRuntimeService.js.map