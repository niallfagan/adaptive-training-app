/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Exercise, ExerciseAlternative } from '../types';
import exercisesSeed from './exercises_seed.json';
import alternativesSeed from './exercise_alternatives_seed.json';

export function getExercisesSeed(): Exercise[] {
  return exercisesSeed as Exercise[];
}

export function getExerciseAlternativesSeed(): ExerciseAlternative[] {
  return alternativesSeed as ExerciseAlternative[];
}
