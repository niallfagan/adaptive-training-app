/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Transitional compatibility adapter.
 * Catalog v1.1 is now the canonical exercise source.
 */

import { Exercise, ExerciseAlternative } from '../types';
import exercisesCatalog from '../../catalog/generated/v1.1/exerciseCatalog.json';
import alternativesSeed from './exercise_alternatives_seed.json';

export function getExercisesSeed(): Exercise[] {
  return exercisesCatalog as unknown as Exercise[];
}

export function getExerciseAlternativesSeed(): ExerciseAlternative[] {
  return alternativesSeed as ExerciseAlternative[];
}
