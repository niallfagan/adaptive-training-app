import {
  detectMappedPlanKind,
  validateSchema4WorkoutImportPayloadCore,
  validateWorkoutImportPayloadCore,
  type CanonicalExercise,
  type ValidationError,
  type ValidationStats
} from './shared/workoutImportValidation';
import type { MappedWorkoutPlan } from './shared/workoutImportCore';

export type ServerWorkoutImportValidationResult =
  | {
      valid: true;
      errors: [];
      stats: ValidationStats;
      mappedPlan: MappedWorkoutPlan;
    }
  | {
      valid: false;
      errors: ValidationError[];
      stats?: ValidationStats;
      mappedPlan?: never;
    };

export interface FirestoreLike {
  collection(name: string): {
    doc(id: string): {
      collection(name: string): {
        where(
          field: string,
          operator: string,
          value: unknown
        ): {
          get(): Promise<{
            empty: boolean;
            docs: Array<{
              id: string;
              data(): Record<string, unknown>;
            }>;
          }>;
        };
      };
    };
  };
}

/**
 * Server adapter around the shared authoritative workout-import validator.
 *
 * This service performs no writes. It loads the authorized user's active
 * canonical exercise catalogue, then delegates all structural validation,
 * canonical pair resolution, mapping, set generation, and operation counting
 * to the same pure validator used by the frontend manual importer.
 */
export class WorkoutImportValidationService {
  constructor(private readonly db: FirestoreLike) {}

  async validate(
    userId: string,
    payload: unknown
  ): Promise<ServerWorkoutImportValidationResult> {
    if (!userId || userId.trim() === '') {
      throw new Error('Authorized user ID is required.');
    }

    const exerciseSnapshot = await this.db
      .collection('users')
      .doc(userId)
      .collection('exercises')
      .where('active', '==', true)
      .get();

    const canonicalExercises: CanonicalExercise[] =
      exerciseSnapshot.docs.map(snapshot => {
        const data = snapshot.data();

        return {
          exerciseId:
            typeof data.exerciseId === 'string'
              ? data.exerciseId
              : snapshot.id,
          exerciseName:
            typeof data.exerciseName === 'string'
              ? data.exerciseName
              : '',
          active:
            typeof data.active === 'boolean'
              ? data.active
              : undefined
        };
      });

    if (detectMappedPlanKind(payload) === 'schema4') {
      const result = validateSchema4WorkoutImportPayloadCore(
        payload,
        canonicalExercises
      );

      return result.valid
        ? {
            valid: true,
            errors: [],
            stats: result.stats!,
            mappedPlan: result.mappedPlan!
          }
        : { valid: false, errors: result.errors, stats: result.stats };
    }

    const result = validateWorkoutImportPayloadCore(
      payload,
      canonicalExercises
    );

    return result.valid
      ? {
          valid: true,
          errors: [],
          stats: result.stats!,
          mappedPlan: { kind: 'schema3', payload: result.mappedPayload! }
        }
      : { valid: false, errors: result.errors, stats: result.stats };
  }
}
