import {
  FieldValue,
  type Firestore,
  type Transaction
} from 'firebase-admin/firestore';

import {
  computeSha256,
  sanitizeAndSerializePayload,
  sanitizeAndSerializeSchema4MappedPlan,
  type Schema4MappedPlan,
  type ImportWorkoutPayload
} from './shared/workoutImportCore';

import {
  ApiError
} from './apiErrors';
import type { BlockProtocol, IntraSetProtocol } from './shared/protocols';

export interface WorkoutCreateResult {
  success: true;
  status: 'created' | 'already_created';
  schemaVersion: '1.0';
  importRequestId: string;
  workoutId: string;
  payloadHash: string;
  workoutStatus: 'Planned';
  operations: {
    workoutsCreated: number;
    exercisesCreated: number;
    setsCreated: number;
    receiptsCreated: number;
    total: number;
  };
  createdAt: string;
}

export interface Schema4WorkoutCreateResult extends Omit<WorkoutCreateResult, 'operations'> {
  workoutSchemaVersion: '4.0';
  operations: { workoutsCreated:number; blocksCreated:number; exercisesCreated:number; setsCreated:number; receiptsCreated:number; total:number; };
}

type BlockExecutionStatus = 'NotStarted'|'Active'|'Paused'|'ReviewRequired'|'Completed'|'Stopped'|'Skipped';
type ExerciseLifecycleStatus = 'NotStarted'|'InProgress'|'Completed'|'Stopped'|'Skipped';
type FixedIntraSetStatus = 'NotStarted'|'Active'|'Paused'|'ReviewRequired'|'Resolved'|'Stopped';
type StoredBlockExecution = { status:BlockExecutionStatus; startedAt:null; pausedAt:null; accumulatedPausedMs:number; reviewRequiredAt:null; endedAt:null; stopReason:null; };
type StoredFixedIntraSetExecution = { status:FixedIntraSetStatus; startedAt:null; pausedAt:null; accumulatedPausedMs:number; reviewRequiredAt:null; endedAt:null; stopReason:null; };
type Schema4WorkoutDocument = { workoutId:string; workoutName:string; workoutDate:string; workoutType:string; workoutStatus:'Planned'; planVersion:1; startedAt:null; completedAt:null; readinessId:string|null; trainingLocationId:string; trainingLocationNameSnapshot:string; equipmentIdsSnapshot:string[]; loadCapabilitiesSnapshot:WorkoutLocationSnapshot['loadCapabilitiesSnapshot']; sessionRPE:null; howFeltPainIssues:string; workoutNotes:string; coachSummary:string; warmupPlan:string|null; cooldownPlan:string|null; source:string; schemaVersion:'4.0'; activeProtocolOwner:null; createdAt:unknown; updatedAt:unknown; };
type Schema4BlockDocument = { blockId:string; blockOrder:number; blockLabel:string|null; blockType:string; restBetweenExercisesSec:number|null; restBetweenRoundsSec:number|null; protocol:BlockProtocol|null; execution?:StoredBlockExecution; createdAt:unknown; updatedAt:unknown; };
type Schema4ExerciseDocument = { workoutExerciseId:string; blockId:string; exerciseId:string; exerciseNameSnapshot:string; exerciseOrder:number; exerciseOrderInBlock:number; targetSets:number; targetReps:string; targetDurationSec:number; targetLoadValue:number|null; targetLoadUnit:string|null; targetLoadType:string|null; targetRPE:number; recommendedRestSec:number|null; restAfterExerciseSec:number|null; coachingCues:string; exerciseNotes:string; lifecycle:{status:ExerciseLifecycleStatus}; substitutedFromExerciseId:null; substitutionReason:null; };
type Schema4SetDocument = { setId:string; setNumber:number; intraSetProtocol:IntraSetProtocol|null; intraSetExecution?:StoredFixedIntraSetExecution; actualLoadValue:null; actualLoadUnit:null; actualLoadType:null; actualReps:null; actualDurationSec:null; actualRPE:null; updatedAt:unknown; };
const initialBlockExecution = (): StoredBlockExecution => ({ status:'NotStarted', startedAt:null, pausedAt:null, accumulatedPausedMs:0, reviewRequiredAt:null, endedAt:null, stopReason:null });
const initialFixedIntraSetExecution = (): StoredFixedIntraSetExecution => ({ status:'NotStarted', startedAt:null, pausedAt:null, accumulatedPausedMs:0, reviewRequiredAt:null, endedAt:null, stopReason:null });

interface WorkoutLocationSnapshot {
  trainingLocationId: string;
  trainingLocationNameSnapshot: string;
  equipmentIdsSnapshot: string[];
  loadCapabilitiesSnapshot: {
    dumbbells: {
      minLb: number | null;
      maxLb: number | null;
      incrementLb: number | null;
    };
    kettlebells: {
      weightsKg: number[];
    };
    weightPlates: {
      maxTotalLoadLb: number | null;
    };
  };
}

function normalizeString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = String(value).trim();
  return normalized === '' ? null : normalized;
}

function normalizeSource(
  source: unknown
): 'Custom GPT' | 'Manual' | 'Imported' | 'Other' {
  const normalized = normalizeString(source);

  if (
    normalized === 'Custom GPT' ||
    normalized === 'Manual' ||
    normalized === 'Imported' ||
    normalized === 'Other'
  ) {
    return normalized;
  }

  return 'Imported';
}

function createWorkoutId(): string {
  const randomSuffix = Math.random()
    .toString(36)
    .substring(2, 8);

  return `imported_workout_${Date.now()}_${randomSuffix}`;
}

export class WorkoutCreateService {
  constructor(private readonly db: Firestore) {}

  async create(
    userId: string,
    payload: ImportWorkoutPayload
  ): Promise<WorkoutCreateResult> {
    if (!userId || userId.trim() === '') {
      throw new ApiError(
        403,
        'UNAUTHORIZED',
        'Not authorized for this operation.'
      );
    }

    const importRequestId = normalizeString(
      payload.importRequestId
    );

    if (!importRequestId) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Missing or invalid importRequestId.'
      );
    }

    const serialized = sanitizeAndSerializePayload(payload);
    const payloadHash = await computeSha256(serialized);
    const proposedWorkoutId = createWorkoutId();
    const createdAtIso = new Date().toISOString();

    return this.db.runTransaction(async transaction => {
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
            createdAt:
              typeof receipt.createdAt?.toDate === 'function'
                ? receipt.createdAt.toDate().toISOString()
                : createdAtIso
          };
        }

        throw new ApiError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This importRequestId has already been used with a different workout payload.'
        );
      }

      const plannedSameDayQuery = userRef
        .collection('workouts')
        .where('workoutStatus', '==', 'Planned')
        .where('workoutDate', '==', payload.workoutDate)
        .limit(10);

      const plannedSameDaySnapshot =
        await transaction.get(plannedSameDayQuery);

      if (!plannedSameDaySnapshot.empty) {
        const existingWorkoutIds =
          plannedSameDaySnapshot.docs.map(
            snapshot => snapshot.id
          );

        throw new ApiError(
          409,
          'DUPLICATE_RISK',
          'A Planned workout already exists for this date. Revise the existing Planned workout instead of creating another one.',
          [
            {
              path: 'workoutDate',
              message:
                'Existing same-day Planned workout detected.',
              value: payload.workoutDate,
              candidates: existingWorkoutIds
            }
          ]
        );
      }

      const readinessId = normalizeString(payload.readinessId);
      const locationSnapshot =
        await this.resolveLocationSnapshot(
          transaction,
          userId,
          readinessId
        );

      const exerciseCount = payload.exercises.length;
      const setCount = payload.exercises.reduce(
        (sum, exercise) =>
          sum + (exercise.sets?.length ?? 0),
        0
      );
      const totalOperations =
        1 + exerciseCount + setCount + 1;

      if (totalOperations > 500) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`
        );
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
        trainingLocationId:
          locationSnapshot.trainingLocationId,
        trainingLocationNameSnapshot:
          locationSnapshot.trainingLocationNameSnapshot,
        equipmentIdsSnapshot:
          locationSnapshot.equipmentIdsSnapshot,
        loadCapabilitiesSnapshot:
          locationSnapshot.loadCapabilitiesSnapshot,
        sessionRPE: null,
        howFeltPainIssues: '',
        workoutNotes: '',
        coachSummary: payload.coachSummary || '',
        warmupPlan: normalizeString(payload.warmupPlan),
        cooldownPlan: normalizeString(payload.cooldownPlan),
        source: normalizeSource(payload.source),
        schemaVersion: '3.0',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });

      payload.exercises.forEach(
        (exercise, exerciseIndex) => {
          const workoutExerciseId =
            `ex_${exercise.exerciseId}_${exerciseIndex}`;
          const exerciseRef = workoutRef
            .collection('exercises')
            .doc(workoutExerciseId);

          transaction.set(exerciseRef, {
            workoutExerciseId,
            exerciseId: exercise.exerciseId,
            exerciseNameSnapshot:
              exercise.exerciseNameSnapshot,
            exerciseOrder: exercise.exerciseOrder,
            targetSets: exercise.targetSets ?? null,
            targetReps: exercise.targetReps
              ? String(exercise.targetReps)
              : null,
            targetDurationSec:
              exercise.targetDurationSec ?? null,
            recommendedRestSec:
              exercise.recommendedRestSec ?? null,
            restBetweenExercisesSec:
              exercise.restBetweenExercisesSec ?? null,
            restBetweenRoundsSec:
              exercise.restBetweenRoundsSec ?? null,
            restAfterExerciseSec:
              exercise.restAfterExerciseSec ?? null,
            targetLoadValue:
              exercise.targetLoadValue ?? null,
            targetLoadUnit:
              exercise.targetLoadUnit ?? null,
            targetLoadType:
              exercise.targetLoadType ?? null,
            targetRPE: exercise.targetRPE ?? null,
            displayedTechniqueCue:
              exercise.displayedTechniqueCue ?? null,
            sessionCoaching:
              exercise.sessionCoaching ?? null,
            blockLabel: exercise.blockLabel ?? null,
            blockType: exercise.blockType ?? null,
            blockOrder: exercise.blockOrder ?? null,
            exerciseOrderInBlock:
              exercise.exerciseOrderInBlock ?? null,
            nextSessionAdjustment:
              exercise.nextSessionAdjustment ?? null,
            substitutedFromExerciseId:
              exercise.substitutedFromExerciseId ?? null,
            substitutionReason:
              exercise.substitutionReason ?? null,
            legacyCoachNotes:
              exercise.legacyCoachNotes ?? null
          });

          for (const set of exercise.sets ?? []) {
            const setId = `set_${set.setNumber}`;
            const setRef = exerciseRef
              .collection('sets')
              .doc(setId);

            transaction.set(setRef, {
              setId,
              setNumber: set.setNumber,
              actualLoadValue:
                set.actualLoadValue ?? null,
              actualLoadUnit:
                set.actualLoadUnit ?? null,
              actualLoadType:
                set.actualLoadType ?? null,
              actualReps: set.actualReps ?? null,
              actualDurationSec:
                set.actualDurationSec ?? null,
              actualRPE: set.actualRPE ?? null,
              completionStatus:
                set.completionStatus || 'Pending',
              substitutionNotes:
                set.substitutionNotes ?? '',
              notes: set.notes ?? '',
              completedAt: null,
              updatedAt: FieldValue.serverTimestamp()
            });
          }
        }
      );

      transaction.set(receiptRef, {
        importRequestId,
        workoutId,
        payloadHash,
        status: 'Completed',
        schemaVersion: '1.0',
        createdAt: FieldValue.serverTimestamp()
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
  async createSchema4(userId: string, plan: Schema4MappedPlan): Promise<Schema4WorkoutCreateResult> {
    if (!userId || userId.trim() === '') throw new ApiError(403, 'UNAUTHORIZED', 'Not authorized for this operation.');
    const importRequestId = normalizeString(plan.importRequestId);
    if (!importRequestId) throw new ApiError(400, 'VALIDATION_ERROR', 'Missing or invalid importRequestId.');
    const payloadHash = await computeSha256(sanitizeAndSerializeSchema4MappedPlan(plan));
    const proposedWorkoutId = createWorkoutId();
    const createdAtIso = new Date().toISOString();
    return this.db.runTransaction(async transaction => {
      const userRef = this.db.collection('users').doc(userId);
      const receiptRef = userRef.collection('workoutImports').doc(importRequestId);
      const receiptSnapshot = await transaction.get(receiptRef);
      if (receiptSnapshot.exists) {
        const receipt = receiptSnapshot.data() ?? {};
        if (receipt.payloadHash === payloadHash && receipt.schemaVersion === '4.0') return { success:true, status:'already_created', schemaVersion:'1.0', workoutSchemaVersion:'4.0', importRequestId, workoutId:String(receipt.workoutId), payloadHash, workoutStatus:'Planned', operations:{workoutsCreated:0,blocksCreated:0,exercisesCreated:0,setsCreated:0,receiptsCreated:0,total:0}, createdAt: typeof receipt.createdAt?.toDate === 'function' ? receipt.createdAt.toDate().toISOString() : createdAtIso };
        throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'This importRequestId has already been used with a different workout payload.');
      }
      const sameDay = await transaction.get(userRef.collection('workouts').where('workoutStatus', '==', 'Planned').where('workoutDate', '==', plan.workoutDate).limit(10));
      if (!sameDay.empty) throw new ApiError(409, 'DUPLICATE_RISK', 'A Planned workout already exists for this date. Revise the existing Planned workout instead of creating another one.', [{ path:'workoutDate', message:'Existing same-day Planned workout detected.', value:plan.workoutDate, candidates:sameDay.docs.map(snapshot => snapshot.id) }]);
      const locationSnapshot = await this.resolveLocationSnapshot(transaction, userId, plan.readinessId);
      const exerciseCount = plan.blocks.reduce((sum, block) => sum + block.exercises.length, 0);
      const setCount = plan.blocks.reduce((sum, block) => sum + block.exercises.reduce((inner, exercise) => inner + exercise.targetSets, 0), 0);
      const totalOperations = 1 + plan.blocks.length + exerciseCount + setCount + 1;
      if (totalOperations > 500) throw new ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`);
      const workoutId = proposedWorkoutId;
      const workoutRef = userRef.collection('workouts').doc(workoutId);
      const workoutDocument: Schema4WorkoutDocument = { workoutId, workoutName:plan.workoutName, workoutDate:plan.workoutDate, workoutType:plan.workoutType, workoutStatus:'Planned', planVersion:1, startedAt:null, completedAt:null, readinessId:plan.readinessId, trainingLocationId:locationSnapshot.trainingLocationId, trainingLocationNameSnapshot:locationSnapshot.trainingLocationNameSnapshot, equipmentIdsSnapshot:locationSnapshot.equipmentIdsSnapshot, loadCapabilitiesSnapshot:locationSnapshot.loadCapabilitiesSnapshot, sessionRPE:null, howFeltPainIssues:'', workoutNotes:'', coachSummary:plan.coachSummary, warmupPlan:plan.warmupPlan, cooldownPlan:plan.cooldownPlan, source:normalizeSource(plan.source), schemaVersion:'4.0', activeProtocolOwner:null, createdAt:FieldValue.serverTimestamp(), updatedAt:FieldValue.serverTimestamp() };
      transaction.set(workoutRef, workoutDocument);
      let globalExerciseOrder = 1;
      for (const block of plan.blocks) {
        const blockId = `block_${block.blockOrder}`;
        const blockDocument: Schema4BlockDocument = { blockId, blockOrder:block.blockOrder, blockLabel:block.blockLabel, blockType:block.blockType, restBetweenExercisesSec:block.restBetweenExercisesSec, restBetweenRoundsSec:block.restBetweenRoundsSec, protocol:block.protocol, ...(block.protocol ? { execution: initialBlockExecution() } : {}), createdAt:FieldValue.serverTimestamp(), updatedAt:FieldValue.serverTimestamp() };
        transaction.set(workoutRef.collection('blocks').doc(blockId), blockDocument);
        for (const exercise of block.exercises) {
          const workoutExerciseId = `ex_${block.blockOrder}_${exercise.exerciseOrderInBlock}_${exercise.exerciseId}`;
          const exerciseRef = workoutRef.collection('exercises').doc(workoutExerciseId);
          const exerciseDocument: Schema4ExerciseDocument = { workoutExerciseId, blockId, exerciseId:exercise.exerciseId, exerciseNameSnapshot:exercise.exerciseNameSnapshot, exerciseOrder:globalExerciseOrder++, exerciseOrderInBlock:exercise.exerciseOrderInBlock, targetSets:exercise.targetSets, targetReps:exercise.targetReps, targetDurationSec:exercise.targetDurationSec, targetLoadValue:exercise.targetLoadValue, targetLoadUnit:exercise.targetLoadUnit, targetLoadType:exercise.targetLoadType, targetRPE:exercise.targetRPE, recommendedRestSec:exercise.recommendedRestSec, restAfterExerciseSec:exercise.restAfterExerciseSec, coachingCues:exercise.coachingCues, exerciseNotes:'', lifecycle:{status:'NotStarted'}, substitutedFromExerciseId:null, substitutionReason:null };
          transaction.set(exerciseRef, exerciseDocument);
          for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber++) {
            const prescription = exercise.setPrescriptions.find(item => item.setNumber === setNumber) ?? null;
            const setDocument: Schema4SetDocument = { setId:`set_${setNumber}`, setNumber, intraSetProtocol:prescription?.protocol ?? null, ...(prescription ? { intraSetExecution: initialFixedIntraSetExecution() } : {}), actualLoadValue:null, actualLoadUnit:null, actualLoadType:null, actualReps:null, actualDurationSec:null, actualRPE:null, updatedAt:FieldValue.serverTimestamp() };
            transaction.set(exerciseRef.collection('sets').doc(`set_${setNumber}`), setDocument);
          }
        }
      }
      transaction.set(receiptRef, { importRequestId, workoutId, payloadHash, status:'Completed', schemaVersion:'4.0', createdAt:FieldValue.serverTimestamp() });
      return { success:true, status:'created', schemaVersion:'1.0', workoutSchemaVersion:'4.0', importRequestId, workoutId, payloadHash, workoutStatus:'Planned', operations:{workoutsCreated:1,blocksCreated:plan.blocks.length,exercisesCreated:exerciseCount,setsCreated:setCount,receiptsCreated:1,total:totalOperations}, createdAt:createdAtIso };
    });
  }

  private async resolveLocationSnapshot(
    transaction: Transaction,
    userId: string,
    readinessId: string | null
  ): Promise<WorkoutLocationSnapshot> {
    const userRef = this.db.collection('users').doc(userId);
    let locationId: string | null = null;

    if (readinessId) {
      const readinessRef = userRef
        .collection('readiness')
        .doc(readinessId);
      const readinessSnapshot =
        await transaction.get(readinessRef);

      if (readinessSnapshot.exists) {
        locationId = normalizeString(
          readinessSnapshot.data()?.trainingLocationId
        );
      }
    }

    if (!locationId) {
      const settingsRef = userRef
        .collection('settings')
        .doc('training');
      const settingsSnapshot =
        await transaction.get(settingsRef);

      if (settingsSnapshot.exists) {
        locationId = normalizeString(
          settingsSnapshot.data()
            ?.defaultTrainingLocationId
        );
      }
    }

    if (!locationId) {
      throw new ApiError(
        400,
        'LOCATION_REQUIRED',
        'No training location is available. Select a location in Readiness or configure a default location in Settings.'
      );
    }

    const locationRef = userRef
      .collection('trainingLocations')
      .doc(locationId);
    const locationSnapshot =
      await transaction.get(locationRef);

    if (!locationSnapshot.exists) {
      throw new ApiError(
        400,
        'LOCATION_INVALID',
        'The selected training location no longer exists.'
      );
    }

    const location = locationSnapshot.data() ?? {};

    if (location.isActive === false) {
      throw new ApiError(
        400,
        'LOCATION_INVALID',
        'The selected training location is inactive.'
      );
    }

    return {
      trainingLocationId:
        normalizeString(location.locationId) ??
        locationRef.id,
      trainingLocationNameSnapshot:
        normalizeString(location.name) ??
        'Unnamed Location',
      equipmentIdsSnapshot:
        Array.isArray(location.equipmentIds)
          ? [...location.equipmentIds]
          : [],
      loadCapabilitiesSnapshot: {
        dumbbells: {
          minLb:
            location.loadCapabilities?.dumbbells
              ?.minLb ?? null,
          maxLb:
            location.loadCapabilities?.dumbbells
              ?.maxLb ?? null,
          incrementLb:
            location.loadCapabilities?.dumbbells
              ?.incrementLb ?? null
        },
        kettlebells: {
          weightsKg:
            Array.isArray(
              location.loadCapabilities?.kettlebells
                ?.weightsKg
            )
              ? [
                  ...location.loadCapabilities
                    .kettlebells.weightsKg
                ]
              : []
        },
        weightPlates: {
          maxTotalLoadLb:
            location.loadCapabilities?.weightPlates
              ?.maxTotalLoadLb ?? null
        }
      }
    };
  }
}
