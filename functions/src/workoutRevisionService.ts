import {
  FieldValue,
  type Firestore,
  type Transaction
} from 'firebase-admin/firestore';

import {
  computeSha256,
  sanitizeAndSerializePayload,
  stableSerialize,
  type ImportWorkoutPayload
} from './shared/workoutImportCore';
import {
  serializeSchema4Plan,
  type Schema4MappedPlan
} from './shared/schema4Workout';

import {
  ApiError
} from './apiErrors';

export interface WorkoutRevisionResult {
  success: true;
  status: 'revised' | 'already_revised';
  schemaVersion: '1.0';
  revisionRequestId: string;
  workoutId: string;
  payloadHash: string;
  workoutStatus: 'Planned';
  previousPlanVersion: number;
  planVersion: number;
  operations: {
    blocksDeleted?: number;
    blocksCreated?: number;
    exercisesDeleted: number;
    setsDeleted: number;
    exercisesCreated: number;
    setsCreated: number;
    revisionReceiptsCreated: number;
    total: number;
  };
  revisedAt: string;
}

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

function toIsoString(
  value: unknown,
  fallback: string
): string {
  if (
    value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (
      value as { toDate: () => Date }
    ).toDate().toISOString();
  }

  return fallback;
}

function isSchema4Plan(payload: ImportWorkoutPayload | Schema4MappedPlan): payload is Schema4MappedPlan {
  return 'kind' in payload && payload.kind === 'schema4';
}

export class WorkoutRevisionService {
  constructor(private readonly db: Firestore) {}

  async revise(
    userId: string,
    workoutId: string,
    revisionRequestId: string,
    expectedPlanVersion: number,
    payload: ImportWorkoutPayload | Schema4MappedPlan
  ): Promise<WorkoutRevisionResult> {
    if (!userId || userId.trim() === '') {
      throw new ApiError(
        403,
        'UNAUTHORIZED',
        'Not authorized for this operation.'
      );
    }

    const normalizedWorkoutId = normalizeString(workoutId);
    const normalizedRevisionRequestId =
      normalizeString(revisionRequestId);

    if (!normalizedWorkoutId) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Missing or invalid workoutId.'
      );
    }

    if (!normalizedRevisionRequestId) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Missing or invalid revisionRequestId.'
      );
    }

    if (
      !Number.isInteger(expectedPlanVersion) ||
      expectedPlanVersion < 1
    ) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'expectedPlanVersion must be a positive integer.'
      );
    }

    const canonicalPayload = isSchema4Plan(payload)
      ? serializeSchema4Plan(payload)
      : sanitizeAndSerializePayload(payload);

    const payloadHash = await computeSha256(
      stableSerialize({
        workoutId: normalizedWorkoutId,
        expectedPlanVersion,
        workout: canonicalPayload
      })
    );

    const revisedAtIso = new Date().toISOString();

    return this.db.runTransaction(async transaction => {
      const userRef = this.db.collection('users').doc(userId);

      const receiptRef = userRef
        .collection('workoutRevisions')
        .doc(normalizedRevisionRequestId);

      const receiptSnapshot =
        await transaction.get(receiptRef);

      if (receiptSnapshot.exists) {
        const receipt = receiptSnapshot.data() ?? {};

        if (receipt.payloadHash === payloadHash) {
          return {
            success: true,
            status: 'already_revised',
            schemaVersion: '1.0',
            revisionRequestId:
              normalizedRevisionRequestId,
            workoutId: String(receipt.workoutId),
            payloadHash,
            workoutStatus: 'Planned',
            previousPlanVersion: Number(
              receipt.previousPlanVersion
            ),
            planVersion: Number(receipt.planVersion),
            operations: {
              exercisesDeleted: 0,
              setsDeleted: 0,
              exercisesCreated: 0,
              setsCreated: 0,
              revisionReceiptsCreated: 0,
              total: 0
            },
            revisedAt: toIsoString(
              receipt.revisedAt,
              revisedAtIso
            )
          };
        }

        throw new ApiError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This revisionRequestId has already been used with a different workout revision payload.'
        );
      }

      const workoutRef = userRef
        .collection('workouts')
        .doc(normalizedWorkoutId);

      const workoutSnapshot =
        await transaction.get(workoutRef);

      if (!workoutSnapshot.exists) {
        throw new ApiError(
          404,
          'WORKOUT_NOT_FOUND',
          'The workout to revise was not found.',
          [
            {
              path: 'workoutId',
              message: 'Workout does not exist.',
              value: normalizedWorkoutId
            }
          ]
        );
      }

      const currentWorkout =
        workoutSnapshot.data() ?? {};

      if (currentWorkout.workoutStatus !== 'Planned') {
        throw new ApiError(
          409,
          'WORKOUT_NOT_PLANNED',
          'Only Planned workouts may be revised.',
          [
            {
              path: 'workoutStatus',
              message:
                'Workout status must be Planned before revision.',
              value: currentWorkout.workoutStatus
            }
          ]
        );
      }

      const currentIsSchema4 = currentWorkout.schemaVersion === '4.0';
      if (currentIsSchema4 !== isSchema4Plan(payload)) {
        throw new ApiError(
          409,
          'PLAN_VERSION_CONFLICT',
          'Workout revisions must preserve the existing schema generation. Schema-3 and schema-4 plans are revised independently.'
        );
      }

      const currentPlanVersion = Number(
        currentWorkout.planVersion
      );

      if (
        !Number.isInteger(currentPlanVersion) ||
        currentPlanVersion !== expectedPlanVersion
      ) {
        throw new ApiError(
          409,
          'PLAN_VERSION_CONFLICT',
          'The workout plan has changed since this revision was prepared.',
          [
            {
              path: 'expectedPlanVersion',
              message:
                'Expected plan version does not match the current workout plan version.',
              value: expectedPlanVersion,
              candidates: [
                String(currentWorkout.planVersion)
              ]
            }
          ]
        );
      }

      const plannedSameDayQuery = userRef
        .collection('workouts')
        .where('workoutStatus', '==', 'Planned')
        .where('workoutDate', '==', payload.workoutDate)
        .limit(10);

      const plannedSameDaySnapshot =
        await transaction.get(plannedSameDayQuery);

      const conflictingWorkoutIds =
        plannedSameDaySnapshot.docs
          .map(snapshot => snapshot.id)
          .filter(id => id !== normalizedWorkoutId);

      if (conflictingWorkoutIds.length > 0) {
        throw new ApiError(
          409,
          'DUPLICATE_RISK',
          'Another Planned workout already exists for this date.',
          [
            {
              path: 'workoutDate',
              message:
                'Existing same-day Planned workout detected.',
              value: payload.workoutDate,
              candidates: conflictingWorkoutIds
            }
          ]
        );
      }

      if (isSchema4Plan(payload)) {
        const blocksSnapshot = await transaction.get(workoutRef.collection('blocks'));
        const existingBlockDocuments = blocksSnapshot.docs;
        const existingExerciseDocuments: FirebaseFirestore.QueryDocumentSnapshot[] = [];
        const existingSetDocuments: FirebaseFirestore.QueryDocumentSnapshot[] = [];
        for (const blockDocument of existingBlockDocuments) {
          const exercisesSnapshot = await transaction.get(blockDocument.ref.collection('exercises'));
          for (const exerciseDocument of exercisesSnapshot.docs) {
            existingExerciseDocuments.push(exerciseDocument);
            const setsSnapshot = await transaction.get(exerciseDocument.ref.collection('sets'));
            existingSetDocuments.push(...setsSnapshot.docs);
          }
        }
        const readinessId = normalizeString(payload.readinessId);
        const locationSnapshot = await this.resolveLocationSnapshot(transaction, userId, readinessId);
        const blocksCreated = payload.blocks.length;
        const exercisesCreated = payload.blocks.reduce((sum, block) => sum + block.exercises.length, 0);
        const setsCreated = payload.blocks.reduce((sum, block) => sum + block.exercises.reduce((exerciseSum, exercise) => exerciseSum + exercise.targetSets, 0), 0);
        const totalOperations = existingSetDocuments.length + existingExerciseDocuments.length + existingBlockDocuments.length + 1 + blocksCreated + exercisesCreated + setsCreated + 1;
        if (totalOperations > 500) throw new ApiError(400, 'VALIDATION_ERROR', `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`);
        for (const setDocument of existingSetDocuments) transaction.delete(setDocument.ref);
        for (const exerciseDocument of existingExerciseDocuments) transaction.delete(exerciseDocument.ref);
        for (const blockDocument of existingBlockDocuments) transaction.delete(blockDocument.ref);
        const nextPlanVersion = currentPlanVersion + 1;
        transaction.set(workoutRef, {
          ...currentWorkout,
          workoutName: payload.workoutName,
          workoutDate: payload.workoutDate,
          workoutType: payload.workoutType,
          planVersion: nextPlanVersion,
          readinessId,
          trainingLocationId: locationSnapshot.trainingLocationId,
          trainingLocationNameSnapshot: locationSnapshot.trainingLocationNameSnapshot,
          equipmentIdsSnapshot: locationSnapshot.equipmentIdsSnapshot,
          loadCapabilitiesSnapshot: locationSnapshot.loadCapabilitiesSnapshot,
          coachSummary: payload.coachSummary,
          warmupPlan: payload.warmupPlan,
          cooldownPlan: payload.cooldownPlan,
          source: normalizeSource(payload.source),
          schemaVersion: '4.0',
          activeProtocolClaim: null,
          updatedAt: FieldValue.serverTimestamp()
        });
        for (const block of payload.blocks) {
          const blockId = `block_${block.blockOrder}`;
          const blockRef = workoutRef.collection('blocks').doc(blockId);
          transaction.set(blockRef, { blockId, blockOrder: block.blockOrder, blockLabel: block.blockLabel, blockTitle: block.blockTitle, blockDescription: block.blockDescription, blockType: block.blockType, restBetweenExercisesSec: block.restBetweenExercisesSec, restBetweenRoundsSec: block.restBetweenRoundsSec, protocol: block.protocol, lifecycleState: 'NotStarted', currentAttemptId: null, result: null, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
          for (const exercise of block.exercises) {
            const workoutExerciseId = `ex_${exercise.exerciseId}_${exercise.exerciseOrderInBlock}`;
            const exerciseRef = blockRef.collection('exercises').doc(workoutExerciseId);
            transaction.set(exerciseRef, { workoutExerciseId, exerciseId: exercise.exerciseId, exerciseNameSnapshot: exercise.exerciseNameSnapshot, exerciseOrderInBlock: exercise.exerciseOrderInBlock, targetSets: exercise.targetSets, targetReps: exercise.targetReps, targetDurationSec: exercise.targetDurationSec, targetLoadValue: exercise.targetLoadValue, targetLoadUnit: exercise.targetLoadUnit, targetLoadType: exercise.targetLoadType, targetRPE: exercise.targetRPE, recommendedRestSec: exercise.recommendedRestSec, restAfterExerciseSec: exercise.restAfterExerciseSec, coachingCues: exercise.coachingCues, exerciseNotes: '', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
            for (let setNumber = 1; setNumber <= exercise.targetSets; setNumber += 1) {
              const setId = `set_${setNumber}`;
              const setProtocol = exercise.setPrescriptions.find(item => item.setNumber === setNumber)?.protocol ?? null;
              transaction.set(exerciseRef.collection('sets').doc(setId), { setId, setNumber, protocol: setProtocol, unitStatus: 'Unrecorded', actualLoadValue: null, actualLoadUnit: null, actualReps: null, actualDurationSec: null, actualRPE: null, completedAt: null, updatedAt: FieldValue.serverTimestamp() });
            }
          }
        }
        transaction.set(receiptRef, { revisionRequestId: normalizedRevisionRequestId, workoutId: normalizedWorkoutId, payloadHash, previousPlanVersion: currentPlanVersion, planVersion: nextPlanVersion, status: 'Completed', schemaVersion: '1.0', workoutSchemaVersion: '4.0', revisedAt: FieldValue.serverTimestamp() });
        return {
          success: true, status: 'revised', schemaVersion: '1.0', revisionRequestId: normalizedRevisionRequestId,
          workoutId: normalizedWorkoutId, payloadHash, workoutStatus: 'Planned', previousPlanVersion: currentPlanVersion,
          planVersion: nextPlanVersion,
          operations: { blocksDeleted: existingBlockDocuments.length, blocksCreated, exercisesDeleted: existingExerciseDocuments.length, setsDeleted: existingSetDocuments.length, exercisesCreated, setsCreated, revisionReceiptsCreated: 1, total: totalOperations },
          revisedAt: revisedAtIso
        };
      }

      const legacyPayload = payload as ImportWorkoutPayload;

      const exercisesRef =
        workoutRef.collection('exercises');

      const existingExercisesSnapshot =
        await transaction.get(exercisesRef);

      const existingExerciseDocuments =
        existingExercisesSnapshot.docs;

      const existingSetDocuments: Array<{
        ref: FirebaseFirestore.DocumentReference;
      }> = [];

      for (const exerciseDocument of
        existingExerciseDocuments) {
        const setsSnapshot = await transaction.get(
          exerciseDocument.ref.collection('sets')
        );

        for (const setDocument of setsSnapshot.docs) {
          existingSetDocuments.push({
            ref: setDocument.ref
          });
        }
      }

      const readinessId =
        normalizeString(payload.readinessId);

      const locationSnapshot =
        await this.resolveLocationSnapshot(
          transaction,
          userId,
          readinessId
        );

      const exercisesDeleted =
        existingExerciseDocuments.length;

      const setsDeleted =
        existingSetDocuments.length;

      const exercisesCreated =
        legacyPayload.exercises.length;

      const setsCreated =
        legacyPayload.exercises.reduce(
          (sum, exercise) =>
            sum + (exercise.sets?.length ?? 0),
          0
        );

      const totalOperations =
        setsDeleted +
        exercisesDeleted +
        1 +
        exercisesCreated +
        setsCreated +
        1;

      if (totalOperations > 500) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Transaction operation count (${totalOperations}) exceeds the Firestore limit of 500.`
        );
      }

      for (const setDocument of existingSetDocuments) {
        transaction.delete(setDocument.ref);
      }

      for (const exerciseDocument of
        existingExerciseDocuments) {
        transaction.delete(exerciseDocument.ref);
      }

      const nextPlanVersion =
        currentPlanVersion + 1;

      transaction.set(workoutRef, {
        ...currentWorkout,
        workoutId: normalizedWorkoutId,
        workoutName: payload.workoutName,
        workoutDate: payload.workoutDate,
        workoutType: payload.workoutType,
        workoutStatus: 'Planned',
        planVersion: nextPlanVersion,
        readinessId,
        trainingLocationId:
          locationSnapshot.trainingLocationId,
        trainingLocationNameSnapshot:
          locationSnapshot.trainingLocationNameSnapshot,
        equipmentIdsSnapshot:
          locationSnapshot.equipmentIdsSnapshot,
        loadCapabilitiesSnapshot:
          locationSnapshot.loadCapabilitiesSnapshot,
        coachSummary: payload.coachSummary || '',
        warmupPlan: normalizeString(payload.warmupPlan),
        cooldownPlan:
          normalizeString(payload.cooldownPlan),
        source: normalizeSource(payload.source),
        schemaVersion: '3.0',
        updatedAt: FieldValue.serverTimestamp()
      });

      legacyPayload.exercises.forEach(
        (exercise, exerciseIndex) => {
          const workoutExerciseId =
            `ex_${exercise.exerciseId}_${exerciseIndex}`;

          const exerciseRef = exercisesRef.doc(
            workoutExerciseId
          );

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
        revisionRequestId:
          normalizedRevisionRequestId,
        workoutId: normalizedWorkoutId,
        payloadHash,
        previousPlanVersion: currentPlanVersion,
        planVersion: nextPlanVersion,
        status: 'Completed',
        schemaVersion: '1.0',
        revisedAt: FieldValue.serverTimestamp()
      });

      return {
        success: true,
        status: 'revised',
        schemaVersion: '1.0',
        revisionRequestId:
          normalizedRevisionRequestId,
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
