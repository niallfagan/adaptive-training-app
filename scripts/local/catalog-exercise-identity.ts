import {readFileSync} from 'node:fs';

export interface CatalogExerciseIdentity {
  exerciseId: string;
  exerciseNameSnapshot: string;
}

interface GeneratedCatalogEntry {
  active?: unknown;
  exerciseId?: unknown;
  exerciseName?: unknown;
}

const generatedCatalog = JSON.parse(
  readFileSync(
    new URL('../../catalog/generated/v1.2/exerciseCatalog.json', import.meta.url),
    'utf8',
  ),
) as GeneratedCatalogEntry[];

const currentExerciseNames = new Map<string, string>(
  generatedCatalog.flatMap((entry) => (
    entry.active === true
    && typeof entry.exerciseId === 'string'
    && typeof entry.exerciseName === 'string'
      ? [[entry.exerciseId, entry.exerciseName]]
      : []
  )),
);

export function resolveCatalogExerciseIdentity(exerciseId: string): CatalogExerciseIdentity {
  const exerciseName = currentExerciseNames.get(exerciseId);
  if (!exerciseName) {
    throw new Error(`Unknown active canonical exercise ID "${exerciseId}".`);
  }

  return {
    exerciseId,
    exerciseNameSnapshot: exerciseName,
  };
}

export function assertCatalogExerciseIdentity(
  identity: CatalogExerciseIdentity,
): CatalogExerciseIdentity {
  const canonical = resolveCatalogExerciseIdentity(identity.exerciseId);
  if (identity.exerciseNameSnapshot !== canonical.exerciseNameSnapshot) {
    throw new Error(
      `Exercise name mismatch for "${identity.exerciseId}": expected `
      + `"${canonical.exerciseNameSnapshot}", received "${identity.exerciseNameSnapshot}".`,
    );
  }

  return canonical;
}
