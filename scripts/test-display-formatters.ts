import {
  formatLoad,
  formatRestAfterExercise,
  formatRestBetweenRounds,
  formatRestBetweenSets,
  formatTransitionBetweenExercises
} from '../src/utils/formatters';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

console.log('=== DISPLAY FORMATTER TESTS ===');

assert(
  formatLoad({ value: 30, unit: 'lb', type: 'Per Hand' }) === '30 lb/hand',
  'Per Hand lb load should render as 30 lb/hand.'
);

assert(
  formatLoad({ value: 20, unit: 'kg', type: 'Per Hand' }) === '20 kg/hand',
  'Per Hand kg load should render as 20 kg/hand.'
);

assert(
  formatLoad({ value: 135, unit: 'lb', type: 'Total Load' }) === '135 lb',
  'Total Load should keep standard numeric-unit display.'
);

assert(
  formatLoad({ value: 80, unit: 'lb', type: 'Cable Stack' }) === '80 lb',
  'Cable Stack numeric load should keep standard numeric-unit display.'
);

assert(
  formatLoad({ value: null, unit: null, type: 'Bodyweight' }) === 'Bodyweight',
  'Bodyweight with no numeric load should display type.'
);

assert(
  formatRestBetweenSets(90) === 'Rest between sets: 1 min 30 sec',
  'Rest between sets label should be explicit.'
);

assert(
  formatTransitionBetweenExercises(15) === 'Transition between exercises: 15 sec',
  'Transition between exercises label should be explicit.'
);

assert(
  formatRestBetweenRounds(75) === 'Rest between rounds: 1 min 15 sec',
  'Rest between rounds label should be explicit.'
);

assert(
  formatRestAfterExercise(120, 'straight') ===
    'After final set: rest 2 min before the next exercise',
  'Straight post-exercise rest label should mention final set and next exercise.'
);

assert(
  formatRestAfterExercise(120, 'block') ===
    'After final round: rest 2 min before the next block',
  'Block post-rest label should mention final round and next block.'
);

console.log('[PASS] Display formatter tests passed.');
