"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProtocolRuntimeService = void 0;
const protocols_1 = require("./shared/protocols");
const apiErrors_1 = require("./apiErrors");
const validId = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const isRecord = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const COMMANDS = ['start', 'pause', 'resume', 'cancel', 'resolve_as_prescribed', 'finish_early', 'record_exception', 'skip', 'advance', 'record_unit', 'record_note'];
const UNIT_STATUSES = ['Recorded', 'Missed', 'Skipped', 'Unrecorded'];
function rejectUnknownKeys(value, allowed, label) {
    const unknown = Object.keys(value).filter(key => !allowed.includes(key));
    if (unknown.length)
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${label} contains unsupported field${unknown.length === 1 ? '' : 's'}: ${unknown.join(', ')}.`);
}
function toUnitResults(value) {
    if (!Array.isArray(value))
        return [];
    return value.filter(isRecord).map(item => ({
        position: Number(item.position),
        kind: item.kind,
        status: item.status,
        exerciseOrderInBlock: item.exerciseOrderInBlock === null || item.exerciseOrderInBlock === undefined ? null : Number(item.exerciseOrderInBlock),
        actuals: Array.isArray(item.actuals) ? item.actuals : [],
        recordedAtMs: item.recordedAtMs === null || item.recordedAtMs === undefined ? null : Number(item.recordedAtMs),
    }));
}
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
        confirmedThroughPosition: Number(data.confirmedThroughPosition ?? 0),
        phaseStartedAtMs: Number(data.phaseStartedAtMs ?? data.startedAtMs),
        unitResults: toUnitResults(data.unitResults),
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
function validateInputShape(input) {
    if (!isRecord(input))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Protocol command input must be an object.');
    rejectUnknownKeys(input, ['workoutId', 'owner', 'command', 'expectedAttemptId', 'manualPosition', 'unitStatus', 'actuals', 'aggregate', 'note'], 'Protocol command');
    if (!validId(input.workoutId) || !isRecord(input.owner) || !['Block', 'Set'].includes(String(input.owner.scope)) || !COMMANDS.includes(input.command))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'A valid workout, owner, and command are required.');
    rejectUnknownKeys(input.owner, input.owner.scope === 'Block' ? ['scope', 'blockId'] : ['scope', 'blockId', 'exerciseId', 'setId'], 'Protocol owner');
    if (input.command !== 'start' && !validId(input.expectedAttemptId))
        throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'expectedAttemptId is required for stateful protocol commands.');
    const allowedByCommand = {
        start: [], pause: [], resume: [], cancel: [], skip: [],
        advance: ['manualPosition', 'unitStatus', 'actuals'],
        record_unit: ['manualPosition', 'unitStatus', 'actuals'],
        record_note: ['note'],
        resolve_as_prescribed: ['aggregate', 'note'],
        finish_early: ['aggregate', 'note'],
        record_exception: ['actuals', 'aggregate', 'note'],
    };
    const supplied = ['manualPosition', 'unitStatus', 'actuals', 'aggregate', 'note'].filter(key => input[key] !== undefined);
    const incompatible = supplied.filter(key => !allowedByCommand[input.command].includes(key));
    if (incompatible.length)
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${input.command} does not accept: ${incompatible.join(', ')}.`);
    if (input.note !== undefined && (typeof input.note !== 'string' || input.note.length > 2000))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'Protocol notes must be a string of at most 2000 characters.');
}
function validateActuals(actuals, exercises, protocol, allowedOrders) {
    if (actuals === undefined || actuals === null)
        return [];
    if (!Array.isArray(actuals) || actuals.length > exercises.length)
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals must contain at most ${exercises.length} selected exercise entries.`);
    const seen = new Set();
    return actuals.map((raw, index) => {
        if (!isRecord(raw))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}] must be an object.`);
        rejectUnknownKeys(raw, ['exerciseOrderInBlock', 'actualReps', 'actualLoadValue', 'actualLoadUnit', 'actualDurationSec', 'actualRPE'], `actuals[${index}]`);
        const order = Number(raw.exerciseOrderInBlock);
        const exercise = exercises.find(item => item.order === order);
        if (!Number.isInteger(order) || !exercise || seen.has(order) || (allowedOrders && !allowedOrders.includes(order)))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].exerciseOrderInBlock is duplicate, nonexistent, or not valid for this protocol position.`);
        seen.add(order);
        for (const key of ['actualReps', 'actualDurationSec'])
            if (raw[key] !== undefined && raw[key] !== null && (!Number.isInteger(raw[key]) || Number(raw[key]) < 0))
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].${key} must be a non-negative integer.`);
        if ((protocol.kind === 'Cluster' || protocol.kind === 'RestPause') && raw.actualDurationSec !== undefined)
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${protocol.kind} segment actuals do not accept actualDurationSec.`);
        if (raw.actualLoadValue !== undefined && raw.actualLoadValue !== null && (typeof raw.actualLoadValue !== 'number' || !Number.isFinite(raw.actualLoadValue) || raw.actualLoadValue < 0))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualLoadValue must be a non-negative finite number.`);
        if (raw.actualRPE !== undefined && raw.actualRPE !== null && (typeof raw.actualRPE !== 'number' || !Number.isFinite(raw.actualRPE) || raw.actualRPE < 1 || raw.actualRPE > 10))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualRPE must be from 1 through 10.`);
        const loadUnit = raw.actualLoadUnit === undefined || raw.actualLoadUnit === null ? null : String(raw.actualLoadUnit);
        if (raw.actualLoadValue !== undefined && raw.actualLoadValue !== null) {
            if (!exercise.targetLoadUnit || loadUnit !== exercise.targetLoadUnit)
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualLoadUnit must match the prescribed load unit.`);
        }
        else if (loadUnit !== null) {
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}].actualLoadUnit requires actualLoadValue.`);
        }
        if (!['actualReps', 'actualLoadValue', 'actualDurationSec', 'actualRPE'].some(key => raw[key] !== undefined && raw[key] !== null))
            throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `actuals[${index}] must contain at least one numeric actual field.`);
        return {
            exerciseOrderInBlock: order,
            ...(raw.actualReps === undefined ? {} : { actualReps: raw.actualReps }),
            ...(raw.actualLoadValue === undefined ? {} : { actualLoadValue: raw.actualLoadValue }),
            ...(raw.actualLoadValue === undefined ? {} : { actualLoadUnit: loadUnit }),
            ...(raw.actualDurationSec === undefined ? {} : { actualDurationSec: raw.actualDurationSec }),
            ...(raw.actualRPE === undefined ? {} : { actualRPE: raw.actualRPE }),
        };
    });
}
function validateAggregate(value, protocol, exercises) {
    if (value === undefined || value === null)
        return null;
    if (protocol.kind !== 'AMRAP' || !isRecord(value))
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'aggregate is accepted only for AMRAP results.');
    rejectUnknownKeys(value, ['completedRounds', 'partialRoundActuals'], 'AMRAP aggregate');
    if (!Number.isInteger(value.completedRounds) || Number(value.completedRounds) < 0 || Number(value.completedRounds) > 10000)
        throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'AMRAP completedRounds must be an integer from 0 through 10000.');
    return { completedRounds: Number(value.completedRounds), partialRoundActuals: validateActuals(value.partialRoundActuals, exercises, protocol) };
}
function upsertUnitResult(existing, next) {
    return [...existing.filter(item => item.position !== next.position), next].sort((left, right) => left.position - right.position);
}
function completeUnitResults(protocol, exerciseCount, existing, category, nowMs) {
    if (!(0, protocols_1.supportsManualProgression)(protocol))
        return [];
    const count = (0, protocols_1.protocolUnitCount)(protocol, exerciseCount);
    if (count === null)
        return existing;
    const kind = (0, protocols_1.protocolUnitKind)(protocol);
    return Array.from({ length: count }, (_, index) => {
        const position = index + 1;
        const saved = existing.find(item => item.position === position);
        if (saved)
            return saved;
        const status = category === 'AsPrescribed' ? 'Recorded' : category === 'Skipped' ? 'Skipped' : 'Unrecorded';
        const orders = (0, protocols_1.expectedExerciseOrders)(protocol, position, exerciseCount);
        return { position, kind, status, exerciseOrderInBlock: orders.length === 1 ? orders[0] : null, actuals: [], recordedAtMs: status === 'Unrecorded' ? null : nowMs };
    });
}
function setUnitStatusFromResults(category, results) {
    if (results.length && results.every(result => result.status === 'Recorded'))
        return 'Recorded';
    if (results.some(result => result.status === 'Missed'))
        return 'Missed';
    if (category === 'Skipped' || (results.length && results.every(result => result.status === 'Skipped')))
        return 'Skipped';
    return 'Unrecorded';
}
function correctedCategory(current, results) {
    if (results.length && results.every(result => result.status === 'Recorded'))
        return 'AsPrescribed';
    if (results.length && results.every(result => result.status === 'Skipped'))
        return 'Skipped';
    if (current === 'EarlyPartial' && results.some(result => result.status === 'Unrecorded'))
        return 'EarlyPartial';
    return 'Exception';
}
function unresolvedFinishCategory(protocol, completedUnits, hadUnresolvedRemainder, boundary) {
    if ((0, protocols_1.supportsManualProgression)(protocol)) {
        if (completedUnits.length && completedUnits.every(result => result.status === 'Recorded'))
            return 'AsPrescribed';
        if (completedUnits.length && completedUnits.every(result => result.status === 'Skipped'))
            return 'Skipped';
        if (hadUnresolvedRemainder) {
            const performed = completedUnits.some(result => result.status === 'Recorded' || result.status === 'Missed' || result.actuals.length > 0);
            return performed ? 'EarlyPartial' : 'Skipped';
        }
        return 'Exception';
    }
    if ((boundary?.elapsedSec ?? 0) > 0 || (boundary?.confirmedThroughPosition ?? 0) > 0)
        return 'EarlyPartial';
    return 'Skipped';
}
function makeAggregate(protocol, input, elapsedSec) {
    return {
        completedRounds: protocol.kind === 'AMRAP' ? input?.completedRounds ?? null : null,
        partialRoundActuals: protocol.kind === 'AMRAP' ? input?.partialRoundActuals ?? [] : [],
        finishTimeSec: protocol.kind === 'ForTime' ? elapsedSec : null,
    };
}
function resultPayload(category, attempt, protocol, exerciseCount, nowMs, boundary, actuals, aggregateInput, note = '') {
    return {
        category,
        attemptId: attempt?.attemptId ?? null,
        resolvedAtMs: nowMs,
        note,
        boundary,
        actuals,
        aggregate: makeAggregate(protocol, aggregateInput, boundary?.elapsedSec ?? 0),
        prescribedUnitCount: (0, protocols_1.protocolUnitCount)(protocol, exerciseCount),
        unitResults: completeUnitResults(protocol, exerciseCount, attempt?.unitResults ?? [], category, nowMs),
    };
}
function allUnitsRecorded(protocol, exerciseCount, results) {
    const count = (0, protocols_1.protocolUnitCount)(protocol, exerciseCount);
    return count !== null && count > 0 && Array.from({ length: count }, (_, index) => results.find(item => item.position === index + 1)?.status).every(status => status === 'Recorded');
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
        validateInputShape(input);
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
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Protocol results are immutable after workout close.');
            const protocol = owner.protocol;
            if (!protocol)
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'The selected owner has no protocol prescription.');
            const blockRef = workoutRef.collection('blocks').doc(input.owner.blockId);
            const exerciseSnapshots = input.owner.scope === 'Block'
                ? await transaction.get(blockRef.collection('exercises'))
                : null;
            const setExerciseSnapshot = input.owner.scope === 'Set'
                ? await transaction.get(blockRef.collection('exercises').doc(input.owner.exerciseId))
                : null;
            if (input.owner.scope === 'Set' && !setExerciseSnapshot?.exists)
                throw new apiErrors_1.ApiError(404, 'WORKOUT_NOT_FOUND', 'The set protocol exercise does not belong to this owner.');
            const exercises = input.owner.scope === 'Block'
                ? exerciseSnapshots.docs.map(document => ({ order: Number(document.data().exerciseOrderInBlock), targetLoadUnit: document.data().targetLoadUnit ?? null })).sort((a, b) => a.order - b.order)
                : [{ order: 1, targetLoadUnit: setExerciseSnapshot.data()?.targetLoadUnit ?? null }];
            if (!exercises.length || exercises.some((exercise, index) => exercise.order !== index + 1))
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'The protocol owner exercise hierarchy is invalid.');
            const exerciseCount = exercises.length;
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
                const newAttempt = { attemptId: newAttemptRef.id, scope: input.owner.scope, ownerId, state: 'Running', startedAtMs: nowMs, pausedAtMs: null, accumulatedPauseMs: 0, boundaryAtMs: null, resolvedAtMs: null, cancelledAtMs: null, manualPosition: (0, protocols_1.supportsManualProgression)(protocol) ? 1 : null, confirmedThroughPosition: 0, phaseStartedAtMs: nowMs, unitResults: [] };
                transaction.set(newAttemptRef, { ...newAttempt, createdAt: new Date(nowMs), updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'Running', currentAttemptId: newAttemptRef.id, result: null, updatedAt: new Date(nowMs) });
                if (clockOwning)
                    transaction.update(workoutRef, { activeProtocolClaim: { scope: input.owner.scope, ownerId, attemptId: newAttemptRef.id, acquiredAtMs: nowMs, generation: nextGeneration }, protocolClaimGeneration: nextGeneration, updatedAt: new Date(nowMs) });
                return { attempt: newAttempt, result: null, activeProtocolClaim: clockOwning ? { scope: input.owner.scope, ownerId, attemptId: newAttemptRef.id, acquiredAtMs: nowMs, generation: nextGeneration } : claim };
            }
            if (!attempt || !attemptRef)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol has no current attempt.');
            if (input.expectedAttemptId !== attempt.attemptId)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'The protocol command is stale for the current attempt.');
            if (clockOwning && (!claim || claim.ownerId !== ownerId || claim.attemptId !== attempt.attemptId) && attempt.state !== 'Resolved')
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol does not own the workout clock.');
            const view = (0, protocols_1.deriveProtocolView)(protocol, attempt, exerciseCount, nowMs);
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
                const pauseDuration = nowMs - (attempt.pausedAtMs ?? nowMs);
                const updated = { ...attempt, state: 'Running', accumulatedPauseMs: attempt.accumulatedPauseMs + pauseDuration, pausedAtMs: null, phaseStartedAtMs: attempt.phaseStartedAtMs + pauseDuration };
                transaction.update(attemptRef, { state: updated.state, accumulatedPauseMs: updated.accumulatedPauseMs, pausedAtMs: null, phaseStartedAtMs: updated.phaseStartedAtMs, updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'Running', updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: claim };
            }
            if (input.command === 'advance' || input.command === 'record_unit') {
                if (!(0, protocols_1.supportsManualProgression)(protocol))
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${input.command} is not compatible with ${protocol.kind}.`);
                const count = (0, protocols_1.protocolUnitCount)(protocol, exerciseCount);
                if (!Number.isInteger(input.manualPosition) || input.manualPosition < 1 || input.manualPosition > count || !UNIT_STATUSES.includes(input.unitStatus))
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${input.command} requires a prescribed manualPosition and subordinate outcome.`);
                if (input.command === 'advance' && (attempt.state !== 'Running' || view.state !== 'Running' || input.manualPosition !== attempt.manualPosition || view.phase === 'Rest' || view.phase === 'Finished'))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'advance requires the current running manual position after any prescribed recovery and before a cap expires.');
                if (input.command === 'record_unit' && !['Running', 'Paused', 'AwaitingResolution', 'Resolved'].includes(attempt.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Manual results can be corrected only on the current attempt while the workout is in progress.');
                const allowedOrders = (0, protocols_1.expectedExerciseOrders)(protocol, input.manualPosition, exerciseCount);
                const actuals = validateActuals(input.actuals, exercises, protocol, allowedOrders);
                if (['Skipped', 'Unrecorded'].includes(input.unitStatus) && actuals.length)
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', `${input.unitStatus} units cannot contain numeric actuals.`);
                const unitResult = { position: input.manualPosition, kind: (0, protocols_1.protocolUnitKind)(protocol), status: input.unitStatus, exerciseOrderInBlock: allowedOrders.length === 1 ? allowedOrders[0] : null, actuals, recordedAtMs: nowMs };
                const unitResults = upsertUnitResult(attempt.unitResults, unitResult);
                const nextPosition = input.command === 'advance' ? Math.min(count, input.manualPosition + 1) : attempt.manualPosition;
                const reachedEnd = input.command === 'advance' && input.manualPosition === count;
                const nextState = reachedEnd ? 'AwaitingResolution' : attempt.state;
                const confirmedThroughPosition = Math.max(attempt.confirmedThroughPosition, input.manualPosition);
                const updated = { ...attempt, state: nextState, manualPosition: nextPosition, confirmedThroughPosition, phaseStartedAtMs: input.command === 'advance' ? nowMs : attempt.phaseStartedAtMs, unitResults };
                transaction.update(attemptRef, { state: nextState, manualPosition: nextPosition, confirmedThroughPosition, phaseStartedAtMs: updated.phaseStartedAtMs, unitResults, updatedAt: new Date(nowMs) });
                let correctedResult = null;
                if (attempt.state === 'Resolved') {
                    const currentResult = owner.result;
                    const complete = completeUnitResults(protocol, exerciseCount, unitResults, currentResult.category, nowMs);
                    const category = correctedCategory(currentResult.category, complete);
                    correctedResult = { ...currentResult, category, unitResults: complete };
                    transaction.update(attemptRef, { resultCategory: category, updatedAt: new Date(nowMs) });
                    transaction.update(ownerRef, { lifecycleState: 'Resolved', result: correctedResult, ...(input.owner.scope === 'Set' ? { unitStatus: setUnitStatusFromResults(category, complete) } : {}), updatedAt: new Date(nowMs) });
                }
                else if (reachedEnd) {
                    transaction.update(ownerRef, { lifecycleState: 'AwaitingResolution', updatedAt: new Date(nowMs) });
                }
                return { attempt: updated, result: correctedResult, activeProtocolClaim: claim };
            }
            if (input.command === 'cancel') {
                if (!['Running', 'Paused', 'AwaitingResolution'].includes(view.state))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'This protocol cannot be cancelled from its current state.');
                const updated = { ...attempt, state: 'CancelledReset', cancelledAtMs: nowMs, boundaryAtMs: attempt.pausedAtMs ?? nowMs, pausedAtMs: null };
                transaction.update(attemptRef, { state: updated.state, cancelledAtMs: nowMs, boundaryAtMs: updated.boundaryAtMs, pausedAtMs: null, updatedAt: new Date(nowMs) });
                transaction.update(ownerRef, { lifecycleState: 'CancelledReset', currentAttemptId: null, result: null, updatedAt: new Date(nowMs) });
                if (clockOwning)
                    transaction.update(workoutRef, { activeProtocolClaim: null, updatedAt: new Date(nowMs) });
                return { attempt: updated, result: null, activeProtocolClaim: clockOwning ? null : claim };
            }
            if (input.command === 'record_note') {
                if (attempt.state !== 'Resolved' || !isRecord(owner.result))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'A protocol note can be saved only after this protocol has a result.');
                const correctedResult = { ...owner.result, note: input.note ?? '' };
                transaction.update(ownerRef, { result: correctedResult, updatedAt: new Date(nowMs) });
                return { attempt, result: correctedResult, activeProtocolClaim: claim };
            }
            const aggregate = validateAggregate(input.aggregate, protocol, exercises);
            const actuals = validateActuals(input.actuals, exercises, protocol);
            let category;
            if (input.command === 'resolve_as_prescribed') {
                if (protocol.kind === 'AMRAP' && aggregate === null)
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'An AMRAP result saved as planned requires a round-count aggregate.');
                const automaticTerminal = ['RepeatingInterval', 'WorkRecovery'].includes(protocol.kind) && view.state === 'AwaitingResolution';
                const amrapTerminal = protocol.kind === 'AMRAP' && view.state === 'AwaitingResolution' && aggregate !== null;
                const manualTerminal = (0, protocols_1.supportsManualProgression)(protocol) && attempt.state === 'AwaitingResolution' && allUnitsRecorded(protocol, exerciseCount, attempt.unitResults);
                if (!automaticTerminal && !amrapTerminal && !manualTerminal)
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'As-prescribed completion requires the legitimate terminal condition and complete recorded result.');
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
                if (protocol.kind === 'AMRAP' && aggregate === null)
                    throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'An adjusted AMRAP result requires a round-count aggregate.');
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
            // Freeze the live/paused boundary before mutating the attempt to Resolved.
            const frozenBoundary = (0, protocols_1.resolutionBoundaryFromView)(protocol, view, exerciseCount);
            const boundaryAtMs = attempt.pausedAtMs ?? nowMs;
            const resolvedAttempt = { ...attempt, state: 'Resolved', boundaryAtMs, resolvedAtMs: nowMs, pausedAtMs: null };
            const result = resultPayload(category, attempt, protocol, exerciseCount, nowMs, frozenBoundary, actuals, aggregate, input.note ?? '');
            transaction.update(attemptRef, { state: 'Resolved', boundaryAtMs, resolvedAtMs: nowMs, pausedAtMs: null, resultCategory: category, updatedAt: new Date(nowMs) });
            transaction.update(ownerRef, { lifecycleState: 'Resolved', currentAttemptId: attempt.attemptId, result, ...(input.owner.scope === 'Set' ? { unitStatus: setUnitStatusFromResults(category, result.unitResults) } : {}), updatedAt: new Date(nowMs) });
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
            const workout = workoutSnapshot.data() ?? {};
            if (workout.schemaVersion !== '4.0')
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Schema-4 exercise notes require a schema-4 workout.');
            if (workout.workoutStatus !== 'In Progress')
                throw new apiErrors_1.ApiError(409, 'WORKOUT_NOT_PLANNED', 'Exercise notes are immutable unless the workout is In Progress.');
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
            const unresolved = blocksSnapshot.docs.filter(block => block.data().protocol && !['Resolved', 'Skipped'].includes(block.data().lifecycleState));
            const unresolvedSets = [];
            const blockExerciseCounts = new Map();
            for (const block of blocksSnapshot.docs) {
                const exercisesSnapshot = await transaction.get(block.ref.collection('exercises'));
                blockExerciseCounts.set(block.id, exercisesSnapshot.size);
                for (const exercise of exercisesSnapshot.docs) {
                    const setsSnapshot = await transaction.get(exercise.ref.collection('sets'));
                    unresolvedSets.push(...setsSnapshot.docs.filter(setDocument => setDocument.data().protocol && !['Resolved', 'Skipped'].includes(setDocument.data().lifecycleState)));
                }
            }
            const unresolvedAttemptIds = [...new Set([...unresolved, ...unresolvedSets].map(document => document.data().currentAttemptId).filter((attemptId) => typeof attemptId === 'string'))];
            const unresolvedAttemptSnapshots = [];
            for (const attemptId of unresolvedAttemptIds)
                unresolvedAttemptSnapshots.push(await transaction.get(workoutRef.collection('protocolAttempts').doc(attemptId)));
            if ((unresolved.length || unresolvedSets.length) && !skipUnresolved)
                throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', 'Unresolved protocol work must be reviewed before finishing.', [
                    ...unresolved.map(block => ({ path: `blocks/${block.id}`, message: 'Resolve this protocol or explicitly mark it skipped.' })),
                    ...unresolvedSets.map(setDocument => ({ path: setDocument.ref.path, message: 'Resolve this set protocol or explicitly mark it skipped.' })),
                ]);
            const nowMs = Date.now();
            let skippedProtocolCount = 0;
            const attempts = new Map(unresolvedAttemptSnapshots.filter(snapshot => snapshot.exists).map(snapshot => [snapshot.id, { ref: snapshot.ref, attempt: toAttempt(snapshot.data()) }]));
            const finishOwner = (document, protocol, exerciseCount, isSet) => {
                const data = document.data();
                const currentAttemptId = typeof data.currentAttemptId === 'string' ? data.currentAttemptId : null;
                if (currentAttemptId && !attempts.has(currentAttemptId))
                    throw new apiErrors_1.ApiError(409, 'PLAN_VERSION_CONFLICT', `Current protocol attempt ${currentAttemptId} is missing.`);
                const saved = currentAttemptId ? attempts.get(currentAttemptId) : null;
                if (!saved) {
                    const result = resultPayload('Skipped', null, protocol, exerciseCount, nowMs, null, data.result?.actuals ?? [], data.result?.aggregate ?? null);
                    transaction.update(document.ref, { lifecycleState: 'Resolved', currentAttemptId: null, result, ...(isSet ? { unitStatus: 'Skipped' } : {}), updatedAt: new Date(nowMs) });
                    skippedProtocolCount++;
                    return;
                }
                const view = (0, protocols_1.deriveProtocolView)(protocol, saved.attempt, exerciseCount, nowMs);
                const boundary = (0, protocols_1.resolutionBoundaryFromView)(protocol, view, exerciseCount);
                const prescribedUnitCount = (0, protocols_1.protocolUnitCount)(protocol, exerciseCount);
                const recordedPositions = new Set(saved.attempt.unitResults.map(result => result.position));
                const hadUnresolvedRemainder = (0, protocols_1.supportsManualProgression)(protocol) && prescribedUnitCount !== null
                    && Array.from({ length: prescribedUnitCount }, (_, index) => index + 1).some(position => !recordedPositions.has(position));
                const completedUnits = (0, protocols_1.supportsManualProgression)(protocol)
                    ? completeUnitResults(protocol, exerciseCount, saved.attempt.unitResults, 'Skipped', nowMs)
                    : [];
                const category = unresolvedFinishCategory(protocol, completedUnits, hadUnresolvedRemainder, boundary);
                const resultAttempt = { ...saved.attempt, unitResults: completedUnits };
                const priorResult = data.result;
                const aggregateInput = protocol.kind === 'AMRAP' && priorResult?.aggregate?.completedRounds !== null && priorResult?.aggregate?.completedRounds !== undefined
                    ? { completedRounds: priorResult.aggregate.completedRounds, partialRoundActuals: priorResult.aggregate.partialRoundActuals }
                    : null;
                const result = resultPayload(category, resultAttempt, protocol, exerciseCount, nowMs, boundary, priorResult?.actuals ?? [], aggregateInput, priorResult?.note ?? '');
                transaction.update(saved.ref, { state: 'Resolved', boundaryAtMs: saved.attempt.pausedAtMs ?? nowMs, resolvedAtMs: nowMs, pausedAtMs: null, resultCategory: category, unitResults: completedUnits, updatedAt: new Date(nowMs) });
                transaction.update(document.ref, { lifecycleState: 'Resolved', currentAttemptId, result, ...(isSet ? { unitStatus: setUnitStatusFromResults(category, completedUnits) } : {}), updatedAt: new Date(nowMs) });
                if (category === 'Skipped')
                    skippedProtocolCount++;
            };
            for (const block of unresolved) {
                const data = block.data();
                const protocol = data.protocol;
                const exerciseCount = blockExerciseCounts.get(block.id) ?? 1;
                finishOwner(block, protocol, Math.max(1, exerciseCount), false);
            }
            for (const setDocument of unresolvedSets) {
                const data = setDocument.data();
                finishOwner(setDocument, data.protocol, 1, true);
            }
            const sessionRPE = feedback.sessionRPE ?? null;
            if (sessionRPE !== null && (typeof sessionRPE !== 'number' || !Number.isFinite(sessionRPE) || sessionRPE < 1 || sessionRPE > 10))
                throw new apiErrors_1.ApiError(400, 'VALIDATION_ERROR', 'sessionRPE must be from 1 through 10.');
            transaction.update(workoutRef, { workoutStatus: 'Completed', completedAt: new Date(nowMs), completedAtMs: nowMs, activeProtocolClaim: null, sessionRPE, howFeltPainIssues: String(feedback.howFeltPainIssues ?? '').slice(0, 4096), workoutNotes: String(feedback.workoutNotes ?? '').slice(0, 4096), updatedAt: new Date(nowMs) });
            return { workoutStatus: 'Completed', completedAtMs: nowMs, skippedProtocolCount };
        });
    }
}
exports.ProtocolRuntimeService = ProtocolRuntimeService;
//# sourceMappingURL=protocolRuntimeService.js.map