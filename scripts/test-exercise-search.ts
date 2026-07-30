import assert from 'node:assert/strict';
import {
  buildExerciseSearchQuery,
  buildGoogleImagesUrl,
  splitSearchablePlanText,
} from '../src/utils/exerciseSearch';

assert.equal(
  buildGoogleImagesUrl('Kettlebell Swing', 'exercise'),
  'https://www.google.com/search?tbm=isch&q=Kettlebell%20Swing%20exercise',
);
assert.equal(
  buildGoogleImagesUrl('90/90 Breathing', 'exercise'),
  'https://www.google.com/search?tbm=isch&q=90%2F90%20Breathing%20exercise',
);
assert.equal(buildExerciseSearchQuery('couch stretch', 'stretch'), 'couch stretch');
assert.equal(buildExerciseSearchQuery('child’s pose', 'stretch'), 'child’s pose stretch');

assert.deepEqual(
  splitSearchablePlanText('Easy elliptical, then 90/90 Breathing and gentle hip mobility.'),
  [
    {text: 'Easy elliptical, then '},
    {text: '90/90 Breathing', suffix: 'exercise'},
    {text: ' and '},
    {text: 'gentle hip mobility', suffix: 'movement'},
    {text: '.'},
  ],
);
assert.deepEqual(
  splitSearchablePlanText('Finish with child’s pose and couch stretch.'),
  [
    {text: 'Finish with '},
    {text: 'child’s pose', suffix: 'stretch'},
    {text: ' and '},
    {text: 'couch stretch', suffix: 'stretch'},
    {text: '.'},
  ],
);
assert.deepEqual(
  splitSearchablePlanText(
    'Band Pull-Aparts, Band External Rotations, Scapular Push-Ups, thoracic rotations, Dumbbell Incline Bench Press, and Chest-Supported Dumbbell Row.',
    ['Dumbbell Incline Bench Press', 'Chest-Supported Dumbbell Row'],
  ),
  [
    {text: 'Band Pull-Aparts', suffix: 'exercise'},
    {text: ', '},
    {text: 'Band External Rotations', suffix: 'exercise'},
    {text: ', '},
    {text: 'Scapular Push-Ups', suffix: 'exercise'},
    {text: ', '},
    {text: 'thoracic rotations', suffix: 'stretch'},
    {text: ', '},
    {text: 'Dumbbell Incline Bench Press', suffix: 'exercise'},
    {text: ', and '},
    {text: 'Chest-Supported Dumbbell Row', suffix: 'exercise'},
    {text: '.'},
  ],
);
assert.deepEqual(
  splitSearchablePlanText(
    'Use one thoracic rotation, then perform dumbbell incline bench press.',
    ['Dumbbell Incline Bench Press'],
  ),
  [
    {text: 'Use one '},
    {text: 'thoracic rotation', suffix: 'stretch'},
    {text: ', then perform '},
    {text: 'dumbbell incline bench press', suffix: 'exercise'},
    {text: '.'},
  ],
);
assert.deepEqual(
  splitSearchablePlanText('Use the elliptical for five minutes.'),
  [{text: 'Use the elliptical for five minutes.'}],
);
assert.deepEqual(
  splitSearchablePlanText(
    'Prepare to press, rotate the shoulders externally, and keep each row controlled.',
    ['Dumbbell Incline Bench Press', 'Chest-Supported Dumbbell Row'],
  ),
  [{text: 'Prepare to press, rotate the shoulders externally, and keep each row controlled.'}],
);
assert.deepEqual(
  splitSearchablePlanText(
    'Avoid turning Dumbbell Incline Bench Pressing into an exercise-name match.',
    ['Dumbbell Incline Bench Press'],
  ),
  [{text: 'Avoid turning Dumbbell Incline Bench Pressing into an exercise-name match.'}],
);
assert.deepEqual(
  splitSearchablePlanText('This childishly worded pose is not a movement name.'),
  [{text: 'This childishly worded pose is not a movement name.'}],
);

console.log('Exercise search query and movement-link tests passed.');
